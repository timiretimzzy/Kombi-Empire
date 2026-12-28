import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import type { ServerConfig } from './config.js';
import {
  generateOpaqueToken,
  generateUuid,
  hashPassword,
  hashToken,
  timingSafeStringEqual,
  verifyPassword,
} from './crypto.js';
import type { CloudSaveRecord, CloudSaveSummary, DatabaseStore, SessionRecord, UserRecord } from './db/types.js';
import { EmailService } from './email.js';
import { SlidingWindowRateLimiter } from './rateLimiter.js';
import { MultiplayerHub } from './multiplayer/mpHub.js';
import { acceptWebSocketUpgrade } from './multiplayer/wsTransport.js';
import {
  deriveDeviceLabel,
  normalizeDisplayName,
  normalizeEmail,
  validatePassword,
  validateSavePayload,
  validateSlotId,
} from './validation.js';

const AUTH_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxAttempts: 25 };
const REGISTER_RATE_LIMIT = { windowMs: 60 * 60 * 1000, maxAttempts: 12 };
const RESET_RATE_LIMIT = { windowMs: 60 * 60 * 1000, maxAttempts: 8 };
const FEEDBACK_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxAttempts: 10 };

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.ico': 'image/x-icon',
};

export interface KombiServerApp {
  server: http.Server;
  store: DatabaseStore;
  email: EmailService;
  rateLimiter: SlidingWindowRateLimiter;
  multiplayer: MultiplayerHub;
  config: ServerConfig;
  start(): Promise<{ port: number; baseUrl: string }>;
  stop(): Promise<void>;
}

function summarizeSave(rec: CloudSaveRecord): CloudSaveSummary {
  return {
    id: rec.id,
    slotId: rec.slotId,
    saveName: rec.saveName,
    schemaVersion: rec.schemaVersion,
    revision: rec.revision,
    activeWriterSessionId: rec.activeWriterSessionId,
    gameDay: rec.gameDay,
    companyName: rec.companyName,
    cash: rec.cash,
    fleetCount: rec.fleetCount,
    payloadBytes: rec.payloadBytes,
    createdAt: rec.createdAt.toISOString(),
    updatedAt: rec.updatedAt.toISOString(),
    lastPlayedAt: rec.lastPlayedAt.toISOString(),
  };
}

function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function buildSessionCookie(
  config: ServerConfig,
  rawToken: string,
  maxAgeSeconds: number
): string {
  const attrs = [
    `${config.cookieName}=${encodeURIComponent(rawToken)}`,
    `Path=${config.cookiePath}`,
    'HttpOnly',
    `SameSite=${config.cookieSameSite}`,
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (config.cookieSecure) attrs.push('Secure');
  return attrs.join('; ');
}

function buildClearSessionCookie(config: ServerConfig): string {
  const attrs = [
    `${config.cookieName}=`,
    `Path=${config.cookiePath}`,
    'HttpOnly',
    `SameSite=${config.cookieSameSite}`,
    'Max-Age=0',
  ];
  if (config.cookieSecure) attrs.push('Secure');
  return attrs.join('; ');
}

function getClientIp(req: http.IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
      return forwarded.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress ?? '127.0.0.1';
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string | string[]>,
  hsts = false
): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    ...(hsts ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
    ...(extraHeaders ?? {}),
  });
  res.end(payload);
}

async function readJsonBody(
  req: http.IncomingMessage,
  maxBytes: number
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let failed = false;

    req.on('data', (chunk: Buffer) => {
      if (failed) return;
      total += chunk.length;
      if (total > maxBytes) {
        failed = true;
        resolve({
          ok: false,
          status: 413,
          error: `Request body exceeds maximum allowed limit (${Math.round(maxBytes / 1024)} KB).`,
        });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (failed) return;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: true, data: {} });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          resolve({ ok: false, status: 400, error: 'JSON body must be an object.' });
          return;
        }
        resolve({ ok: true, data: parsed as Record<string, unknown> });
      } catch {
        resolve({ ok: false, status: 400, error: 'Malformed JSON body.' });
      }
    });

    req.on('error', () => {
      if (!failed) {
        failed = true;
        resolve({ ok: false, status: 400, error: 'Unable to read request body.' });
      }
    });
  });
}

export function createKombiServerApp(params: {
  config: ServerConfig;
  store: DatabaseStore;
  email?: EmailService;
  rateLimiter?: SlidingWindowRateLimiter;
  now?: () => Date;
}): KombiServerApp {
  const { config, store } = params;
  const email = params.email ?? new EmailService(config.smtp);
  const rateLimiter = params.rateLimiter ?? new SlidingWindowRateLimiter();
  const getNow = params.now ?? (() => new Date());
  const multiplayer = new MultiplayerHub({
    rateLimiter,
    now: () => getNow().getTime(),
  });

  const sessionTtlMs = config.sessionTtlDays * 24 * 60 * 60 * 1000;
  const sessionRotateMs = config.sessionRotateAfterHours * 60 * 60 * 1000;

  async function resolveAuth(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<{ user: UserRecord; session: SessionRecord; rotatedCookie?: string } | null> {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[config.cookieName];
    if (!rawToken) return null;

    const now = getNow();
    const session = await store.findSessionByTokenHash(hashToken(rawToken));
    if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= now.getTime()) {
      return null;
    }

    const user = await store.findUserById(session.userId);
    if (!user || user.accountStatus !== 'active') {
      return null;
    }

    // Automatic session token rotation after configured interval
    // Keep session.csrfToken stable across transparent background cookie rotation
    // so an in-flight POST/PUT/DELETE after 24h never fails CSRF before receiving a new token.
    let rotatedCookie: string | undefined;
    const ageSinceLastActiveMs = now.getTime() - session.lastActiveAt.getTime();
    if (ageSinceLastActiveMs >= sessionRotateMs) {
      const nextRawToken = generateOpaqueToken(32);
      const nextExpires = new Date(now.getTime() + sessionTtlMs);
      const rotated = await store.rotateSessionToken(
        session.id,
        hashToken(nextRawToken),
        session.csrfToken,
        nextExpires,
        now
      );
      if (rotated) {
        rotatedCookie = buildSessionCookie(
          config,
          nextRawToken,
          Math.floor(sessionTtlMs / 1000)
        );
        res.setHeader('Set-Cookie', rotatedCookie);
        return { user, session: rotated, rotatedCookie };
      }
    } else {
      await store.touchSession(session.id, now);
    }

    return { user, session };
  }

  function verifyCsrf(req: http.IncomingMessage, session: SessionRecord): boolean {
    const headerToken = req.headers['x-csrf-token'];
    if (typeof headerToken !== 'string' || !headerToken) return false;
    return timingSafeStringEqual(headerToken, session.csrfToken);
  }

  async function issueSession(
    req: http.IncomingMessage,
    user: UserRecord
  ): Promise<{ session: SessionRecord; cookieHeader: string }> {
    const now = getNow();
    const rawToken = generateOpaqueToken(32);
    const csrfToken = generateOpaqueToken(24);
    const userAgent = String(req.headers['user-agent'] ?? '').slice(0, 220);
    const session = await store.createSession({
      id: generateUuid(),
      userId: user.id,
      tokenHash: hashToken(rawToken),
      csrfToken,
      deviceLabel: deriveDeviceLabel(userAgent),
      userAgent,
      ipAddress: getClientIp(req, config.trustProxy),
      expiresAt: new Date(now.getTime() + sessionTtlMs),
    });
    const cookieHeader = buildSessionCookie(
      config,
      rawToken,
      Math.floor(sessionTtlMs / 1000)
    );
    return { session, cookieHeader };
  }

  async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const method = (req.method ?? 'GET').toUpperCase();
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    let pathname = url.pathname;
    if (config.apiBasePath && pathname.startsWith(`${config.apiBasePath}/`)) {
      pathname = pathname.slice(config.apiBasePath.length);
    }
    const ip = getClientIp(req, config.trustProxy);

    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      const dbOk = await store.ping();
      const mp = multiplayer.getMetrics();
      return sendJson(res, dbOk ? 200 : 503, {
        ok: dbOk,
        service: 'kombi-empire-api',
        database: config.databaseUrl ? 'postgres' : 'memory_dev',
        smtpConfigured: email.isSmtpConfigured(),
        multiplayer: {
          enabled: true,
          onlinePlayers: mp.onlinePlayers,
          activeConvoys: mp.activeConvoys,
          activeChallenges: mp.activeChallenges,
        },
        timestamp: getNow().toISOString(),
      });
    }

    // ─── AUTH: REGISTER ────────────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/register') {
      const rl = rateLimiter.check(`register:${ip}`, REGISTER_RATE_LIMIT, getNow().getTime());
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many registration attempts. Please try again in ${rl.retryAfterSeconds}s.`,
        });
      }

      const body = await readJsonBody(req, 16_384);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const emailNorm = normalizeEmail(body.data.email);
      if (!emailNorm) {
        return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
      }
      const pw = validatePassword(body.data.password);
      if (!pw.ok) {
        return sendJson(res, 400, { ok: false, error: pw.error });
      }

      const existing = await store.findUserByEmail(emailNorm);
      if (existing) {
        return sendJson(res, 409, {
          ok: false,
          error: 'An account with this email address already exists. Try signing in instead.',
        });
      }

      const displayName = normalizeDisplayName(body.data.displayName, emailNorm);
      const passwordHash = await hashPassword(pw.value);
      const user = await store.createUser({
        id: generateUuid(),
        email: emailNorm,
        displayName,
        passwordHash,
      });

      const now = getNow();
      await store.updateUserLastLogin(user.id, now);
      const { session, cookieHeader } = await issueSession(req, user);

      // Issue email verification token
      const rawVerifyToken = generateOpaqueToken(24);
      await store.createEmailVerificationToken({
        id: generateUuid(),
        userId: user.id,
        tokenHash: hashToken(rawVerifyToken),
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      });
      await email.sendVerificationEmail({
        to: user.email,
        displayName: user.displayName,
        token: rawVerifyToken,
        publicBaseUrl: config.publicBaseUrl,
      });

      return sendJson(
        res,
        201,
        {
          ok: true,
          user: sanitizeUser({ ...user, lastLoginAt: now }),
          csrfToken: session.csrfToken,
          sessionId: session.id,
          smtpConfigured: email.isSmtpConfigured(),
          ...(config.exposeDevTokens ? { devVerificationToken: rawVerifyToken } : {}),
        },
        { 'Set-Cookie': cookieHeader }
      );
    }

    // ─── AUTH: LOGIN ───────────────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/login') {
      const rl = rateLimiter.check(`login:${ip}`, AUTH_RATE_LIMIT, getNow().getTime());
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many sign-in attempts. Please wait ${rl.retryAfterSeconds}s.`,
        });
      }

      const body = await readJsonBody(req, 16_384);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const emailNorm = normalizeEmail(body.data.email);
      const rawPassword = typeof body.data.password === 'string' ? body.data.password : '';
      if (!emailNorm || !rawPassword) {
        return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
      }

      const user = await store.findUserByEmail(emailNorm);
      if (!user || user.accountStatus !== 'active') {
        return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
      }

      const valid = await verifyPassword(user.passwordHash, rawPassword);
      if (!valid) {
        return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
      }

      const now = getNow();
      await store.updateUserLastLogin(user.id, now);
      const { session, cookieHeader } = await issueSession(req, user);

      return sendJson(
        res,
        200,
        {
          ok: true,
          user: sanitizeUser({ ...user, lastLoginAt: now }),
          csrfToken: session.csrfToken,
          sessionId: session.id,
        },
        { 'Set-Cookie': cookieHeader }
      );
    }

    // ─── AUTH: ME ──────────────────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/auth/me') {
      const auth = await resolveAuth(req, res);
      if (!auth) {
        return sendJson(res, 200, {
          ok: true,
          authenticated: false,
          user: null,
          csrfToken: null,
          sessionId: null,
        });
      }
      return sendJson(res, 200, {
        ok: true,
        authenticated: true,
        user: sanitizeUser(auth.user),
        csrfToken: auth.session.csrfToken,
        sessionId: auth.session.id,
      });
    }

    // ─── AUTH: LOGOUT ──────────────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/logout') {
      const auth = await resolveAuth(req, res);
      if (!auth) {
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': buildClearSessionCookie(config) }
        );
      }
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      await store.revokeSession(auth.session.id, auth.user.id, getNow());
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildClearSessionCookie(config) }
      );
    }

    // ─── AUTH: CHANGE PASSWORD ─────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/change-password') {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }

      const body = await readJsonBody(req, 16_384);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const currentPassword =
        typeof body.data.currentPassword === 'string' ? body.data.currentPassword : '';
      const validCurrent = await verifyPassword(auth.user.passwordHash, currentPassword);
      if (!validCurrent) {
        return sendJson(res, 400, { ok: false, error: 'Current password is incorrect.' });
      }
      const nextPw = validatePassword(body.data.newPassword);
      if (!nextPw.ok) return sendJson(res, 400, { ok: false, error: nextPw.error });

      const nextHash = await hashPassword(nextPw.value);
      await store.updateUserPassword(auth.user.id, nextHash);
      // Revoke other sessions on password change, rotate current session
      const now = getNow();
      await store.revokeOtherSessions(auth.user.id, auth.session.id, now);
      const nextRawToken = generateOpaqueToken(32);
      const nextCsrf = generateOpaqueToken(24);
      await store.rotateSessionToken(
        auth.session.id,
        hashToken(nextRawToken),
        nextCsrf,
        new Date(now.getTime() + sessionTtlMs),
        now
      );

      return sendJson(
        res,
        200,
        {
          ok: true,
          csrfToken: nextCsrf,
          message: 'Password updated and other device sessions signed out.',
        },
        {
          'Set-Cookie': buildSessionCookie(
            config,
            nextRawToken,
            Math.floor(sessionTtlMs / 1000)
          ),
        }
      );
    }

    // ─── AUTH: DELETE ACCOUNT & CLOUD DATA (KE-BETA4 Privacy & Erasure) ────────
    if (method === 'DELETE' && pathname === '/api/auth/account') {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      const body = await readJsonBody(req, 8_192);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });
      const password = typeof body.data.password === 'string' ? body.data.password : '';
      const valid = await verifyPassword(auth.user.passwordHash, password);
      if (!valid) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Current password is required to delete your account.',
        });
      }
      await store.deleteUserAndData(auth.user.id);
      return sendJson(
        res,
        200,
        {
          ok: true,
          message: 'Account, active sessions, and cloud saves permanently deleted.',
        },
        { 'Set-Cookie': buildClearSessionCookie(config) }
      );
    }

    // ─── AUTH: FORGOT PASSWORD (Anti-Enumeration) ──────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/forgot-password') {
      const rl = rateLimiter.check(`reset:${ip}`, RESET_RATE_LIMIT, getNow().getTime());
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many reset requests. Please try again in ${rl.retryAfterSeconds}s.`,
        });
      }

      const body = await readJsonBody(req, 8_192);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const emailNorm = normalizeEmail(body.data.email);
      let devResetToken: string | undefined;
      if (emailNorm) {
        const user = await store.findUserByEmail(emailNorm);
        if (user && user.accountStatus === 'active') {
          const rawToken = generateOpaqueToken(24);
          await store.createPasswordResetToken({
            id: generateUuid(),
            userId: user.id,
            tokenHash: hashToken(rawToken),
            expiresAt: new Date(getNow().getTime() + 60 * 60 * 1000),
          });
          await email.sendPasswordResetEmail({
            to: user.email,
            displayName: user.displayName,
            token: rawToken,
            publicBaseUrl: config.publicBaseUrl,
          });
          if (config.exposeDevTokens) devResetToken = rawToken;
        }
      }

      return sendJson(res, 200, {
        ok: true,
        message:
          'If an account exists for that email address, password reset instructions have been sent.',
        ...(devResetToken ? { devResetToken } : {}),
      });
    }

    // ─── AUTH: RESET PASSWORD ──────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/reset-password') {
      const rl = rateLimiter.check(`reset-submit:${ip}`, RESET_RATE_LIMIT, getNow().getTime());
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many password reset attempts. Please try again in ${rl.retryAfterSeconds}s.`,
        });
      }
      const body = await readJsonBody(req, 8_192);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const rawToken = typeof body.data.token === 'string' ? body.data.token.trim() : '';
      const nextPw = validatePassword(body.data.newPassword);
      if (!rawToken) return sendJson(res, 400, { ok: false, error: 'Reset token is required.' });
      if (!nextPw.ok) return sendJson(res, 400, { ok: false, error: nextPw.error });

      const consumed = await store.consumePasswordResetToken(hashToken(rawToken), getNow());
      if (!consumed) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Reset token is invalid, expired, or has already been used.',
        });
      }

      const nextHash = await hashPassword(nextPw.value);
      await store.updateUserPassword(consumed.userId, nextHash);
      await store.revokeAllSessionsForUser(consumed.userId, getNow());

      return sendJson(res, 200, {
        ok: true,
        message: 'Password reset complete. You can now sign in with your new password.',
      });
    }

    // ─── AUTH: VERIFY EMAIL ────────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/verify-email') {
      const rl = rateLimiter.check(`verify-email:${ip}`, RESET_RATE_LIMIT, getNow().getTime());
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many verification attempts. Please try again in ${rl.retryAfterSeconds}s.`,
        });
      }
      const body = await readJsonBody(req, 8_192);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const rawToken = typeof body.data.token === 'string' ? body.data.token.trim() : '';
      if (!rawToken) {
        return sendJson(res, 400, { ok: false, error: 'Verification token is required.' });
      }
      const consumed = await store.consumeEmailVerificationToken(hashToken(rawToken), getNow());
      if (!consumed) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Verification token is invalid, expired, or already used.',
        });
      }
      await store.markEmailVerified(consumed.userId);
      return sendJson(res, 200, { ok: true, message: 'Email address verified!' });
    }

    // ─── AUTH: RESEND VERIFICATION ─────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/auth/resend-verification') {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      if (auth.user.emailVerified) {
        return sendJson(res, 200, { ok: true, message: 'Email is already verified.' });
      }
      const rawVerifyToken = generateOpaqueToken(24);
      await store.createEmailVerificationToken({
        id: generateUuid(),
        userId: auth.user.id,
        tokenHash: hashToken(rawVerifyToken),
        expiresAt: new Date(getNow().getTime() + 24 * 60 * 60 * 1000),
      });
      await email.sendVerificationEmail({
        to: auth.user.email,
        displayName: auth.user.displayName,
        token: rawVerifyToken,
        publicBaseUrl: config.publicBaseUrl,
      });
      return sendJson(res, 200, {
        ok: true,
        message: 'Verification email sent.',
        ...(config.exposeDevTokens ? { devVerificationToken: rawVerifyToken } : {}),
      });
    }

    // ─── AUTH: SESSIONS LIST & REVOCATION ──────────────────────────────────────
    if (method === 'GET' && pathname === '/api/auth/sessions') {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      const sessions = await store.listActiveSessionsForUser(auth.user.id, getNow());
      return sendJson(res, 200, {
        ok: true,
        sessions: sessions.map((s) => ({
          id: s.id,
          deviceLabel: s.deviceLabel,
          createdAt: s.createdAt.toISOString(),
          lastActiveAt: s.lastActiveAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: s.id === auth.session.id,
        })),
      });
    }

    if (method === 'POST' && pathname === '/api/auth/sessions/revoke-others') {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      const revokedCount = await store.revokeOtherSessions(
        auth.user.id,
        auth.session.id,
        getNow()
      );
      return sendJson(res, 200, { ok: true, revokedCount });
    }

    const sessionDeleteMatch = pathname.match(/^\/api\/auth\/sessions\/([^/]+)$/);
    if (method === 'DELETE' && sessionDeleteMatch) {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      const targetSessionId = decodeURIComponent(sessionDeleteMatch[1]);
      const revoked = await store.revokeSession(targetSessionId, auth.user.id, getNow());
      if (!revoked) return sendJson(res, 404, { ok: false, error: 'Session not found.' });
      return sendJson(res, 200, { ok: true });
    }

    // ─── CLOUD SAVES: LIST ─────────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/saves') {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      const saves = await store.listSavesForOwner(auth.user.id);
      return sendJson(res, 200, {
        ok: true,
        saves: saves.map(summarizeSave),
      });
    }

    // ─── CLOUD SAVES: HISTORY & RESTORE ────────────────────────────────────────
    const historyMatch = pathname.match(/^\/api\/saves\/([^/]+)\/history$/);
    if (method === 'GET' && historyMatch) {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      const slotId = validateSlotId(decodeURIComponent(historyMatch[1]));
      if (!slotId) return sendJson(res, 400, { ok: false, error: 'Invalid save slot.' });
      const history = await store.listSaveHistoryForOwner(auth.user.id, slotId);
      return sendJson(res, 200, {
        ok: true,
        history: history.map((h) => ({
          id: h.id,
          slotId: h.slotId,
          revision: h.revision,
          schemaVersion: h.schemaVersion,
          createdAt: h.createdAt.toISOString(),
        })),
      });
    }

    const restoreMatch = pathname.match(/^\/api\/saves\/([^/]+)\/restore\/(\d+)$/);
    if (method === 'POST' && restoreMatch) {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
      if (!verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      const slotId = validateSlotId(decodeURIComponent(restoreMatch[1]));
      const revision = Number.parseInt(restoreMatch[2], 10);
      if (!slotId || !Number.isInteger(revision)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid slot or revision.' });
      }
      const entry = await store.getSaveHistoryEntryForOwner(auth.user.id, slotId, revision);
      if (!entry) return sendJson(res, 404, { ok: false, error: 'History revision not found.' });
      const validated = validateSavePayload(entry.payload, config.maxSavePayloadBytes);
      if (!validated.ok) return sendJson(res, validated.status, { ok: false, error: validated.error });
      const upserted = await store.upsertSaveForOwner({
        ownerId: auth.user.id,
        slotId,
        saveName: validated.data.companyName,
        schemaVersion: validated.data.schemaVersion,
        payload: validated.data.payload,
        payloadBytes: validated.data.payloadBytes,
        expectedRevision: null,
        forceTakeover: true,
        writerSessionId: auth.session.id,
        gameDay: validated.data.gameDay,
        companyName: validated.data.companyName,
        cash: validated.data.cash,
        fleetCount: validated.data.fleetCount,
        maxHistoryPerSlot: config.maxHistoryPerSlot,
      });
      if (!upserted.ok) return sendJson(res, 409, { ok: false, error: 'Conflict during restore.' });
      return sendJson(res, 200, {
        ok: true,
        save: summarizeSave(upserted.save),
        payload: upserted.save.payload,
      });
    }

    // ─── CLOUD SAVES: GET / PUT / DELETE BY SLOT ───────────────────────────────
    const saveSlotMatch = pathname.match(/^\/api\/saves\/([^/]+)$/);
    if (saveSlotMatch) {
      const auth = await resolveAuth(req, res);
      if (!auth) return sendJson(res, 401, { ok: false, error: 'Authentication required.' });

      const slotId = validateSlotId(decodeURIComponent(saveSlotMatch[1]));
      if (!slotId) return sendJson(res, 400, { ok: false, error: 'Invalid save slot ID.' });

      if (method === 'GET') {
        const save = await store.getSaveForOwner(auth.user.id, slotId);
        if (!save) return sendJson(res, 404, { ok: false, error: 'Cloud save slot is empty.' });
        return sendJson(res, 200, {
          ok: true,
          save: summarizeSave(save),
          payload: save.payload,
        });
      }

      if (method === 'PUT') {
        if (!verifyCsrf(req, auth.session)) {
          return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
        }
        const body = await readJsonBody(req, config.maxSavePayloadBytes + 65_536);
        if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

        const validated = validateSavePayload(body.data.payload, config.maxSavePayloadBytes);
        if (!validated.ok) {
          return sendJson(res, validated.status, { ok: false, error: validated.error });
        }

        const expectedRevision =
          typeof body.data.expectedRevision === 'number' &&
          Number.isInteger(body.data.expectedRevision)
            ? body.data.expectedRevision
            : null;
        const forceTakeover = body.data.forceTakeover === true;
        const saveName =
          typeof body.data.saveName === 'string' && body.data.saveName.trim().length > 0
            ? body.data.saveName.trim().slice(0, 64)
            : validated.data.companyName;

        const result = await store.upsertSaveForOwner({
          ownerId: auth.user.id,
          slotId,
          saveName,
          schemaVersion: validated.data.schemaVersion,
          payload: validated.data.payload,
          payloadBytes: validated.data.payloadBytes,
          expectedRevision,
          forceTakeover,
          writerSessionId: auth.session.id,
          gameDay: validated.data.gameDay,
          companyName: validated.data.companyName,
          cash: validated.data.cash,
          fleetCount: validated.data.fleetCount,
          maxHistoryPerSlot: config.maxHistoryPerSlot,
        });

        if (!result.ok) {
          return sendJson(res, 409, {
            ok: false,
            conflict: true,
            reason: result.reason,
            error:
              result.reason === 'writer_lock'
                ? 'Another active device session is currently writing to this empire.'
                : 'A newer cloud revision already exists for this save slot.',
            serverSave: summarizeSave(result.current),
            serverPayload: result.current.payload,
          });
        }

        return sendJson(res, 200, {
          ok: true,
          save: summarizeSave(result.save),
          takenOver: result.takenOverFromSessionId !== null,
        });
      }

      if (method === 'DELETE') {
        if (!verifyCsrf(req, auth.session)) {
          return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
        }
        const deleted = await store.deleteSaveForOwner(auth.user.id, slotId);
        return sendJson(res, 200, { ok: true, deleted });
      }
    }

    // ─── BETA FEEDBACK (KE-D25) ────────────────────────────────────────────────
    if (method === 'POST' && pathname === '/api/feedback') {
      const rl = rateLimiter.check(`feedback:${ip}`, FEEDBACK_RATE_LIMIT, getNow().getTime());
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Feedback rate limit reached. Try again in ${rl.retryAfterSeconds}s.`,
        });
      }
      const auth = await resolveAuth(req, res);
      if (auth && !verifyCsrf(req, auth.session)) {
        return sendJson(res, 403, { ok: false, error: 'Invalid CSRF token.' });
      }
      const body = await readJsonBody(req, 32_768);
      if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });

      const validCategories = new Set(['bug', 'balance', 'ui_mobile', 'authenticity', 'suggestion']);
      const category =
        typeof body.data.category === 'string' && validCategories.has(body.data.category)
          ? (body.data.category as 'bug' | 'balance' | 'ui_mobile' | 'authenticity' | 'suggestion')
          : 'suggestion';
      const message = typeof body.data.message === 'string' ? body.data.message.trim() : '';
      if (message.length < 5 || message.length > 2000) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Feedback message must be between 5 and 2000 characters.',
        });
      }

      const saved = await store.createFeedback({
        id: generateUuid(),
        userId: auth?.user.id ?? null,
        category,
        message,
        gameVersion:
          typeof body.data.gameVersion === 'string'
            ? body.data.gameVersion.slice(0, 32)
            : 'beta',
        viewport:
          typeof body.data.viewport === 'string' ? body.data.viewport.slice(0, 32) : '',
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 200),
        contextJson:
          body.data.context && typeof body.data.context === 'object' && !Array.isArray(body.data.context)
            ? (body.data.context as Record<string, unknown>)
            : {},
      });

      return sendJson(res, 201, {
        ok: true,
        feedbackId: saved.id,
        message: 'Thank you! Your beta feedback was recorded on the Kombi Empire server.',
      });
    }

    // ─── STATIC DIST SERVING (Optional for single-node or E2E) ─────────────────
    if (config.staticDistDir && !pathname.startsWith('/api/')) {
      const cleanPath = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
      const safeRel = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, '');
      const filePath = path.join(config.staticDistDir, safeRel);
      const resolvedRoot = path.resolve(config.staticDistDir);
      const resolvedTarget = path.resolve(filePath);
      if (
        resolvedTarget === resolvedRoot ||
        resolvedTarget.startsWith(resolvedRoot + path.sep)
      ) {
        try {
          const stat = await fs.stat(resolvedTarget);
          const targetFile = stat.isDirectory()
            ? path.join(resolvedTarget, 'index.html')
            : resolvedTarget;
          const fileStat = await fs.stat(targetFile);
          if (fileStat.isFile()) {
            const ext = path.extname(targetFile).toLowerCase();
            const content = await fs.readFile(targetFile);
            const headers: Record<string, string> = {
              'Content-Type': MIME_BY_EXT[ext] ?? 'application/octet-stream',
              'X-Content-Type-Options': 'nosniff',
              'X-Frame-Options': 'DENY',
              'Referrer-Policy': 'same-origin',
            };
            if (config.cookieSecure) {
              headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
            }
            if (ext === '.html') {
              headers['Content-Security-Policy'] =
                "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; font-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'";
            }
            res.writeHead(200, headers);
            res.end(content);
            return;
          }
        } catch {
          // Fall through to 404
        }
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Endpoint not found.' });
  }

  const server = http.createServer((req, res) => {
    void handleRequest(req, res).catch((err) => {
      console.error('[kombi-empire-api] Unhandled error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, { ok: false, error: 'Internal server error.' });
      }
    });
  });

  // KE-MP1: Authoritative WebSocket upgrade endpoint (`/api/ws` & `/kombi-empire/api/ws`)
  server.on('upgrade', (req, socket, head) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
        let pathname = url.pathname;
        if (config.apiBasePath && pathname.startsWith(`${config.apiBasePath}/`)) {
          pathname = pathname.slice(config.apiBasePath.length);
        }
        if (pathname !== '/api/ws') {
          socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
          socket.destroy();
          return;
        }
        const ip = getClientIp(req, config.trustProxy);
        const cookies = parseCookies(req.headers.cookie);
        const rawToken = cookies[config.cookieName];
        let userId: string | null = null;
        let displayName: string | null = null;
        if (rawToken) {
          const now = getNow();
          const session = await store.findSessionByTokenHash(hashToken(rawToken));
          if (session && session.revokedAt === null && session.expiresAt.getTime() > now.getTime()) {
            const user = await store.findUserById(session.userId);
            if (user && user.accountStatus === 'active') {
              userId = user.id;
              displayName = user.displayName;
            }
          }
        }
        const ws = acceptWebSocketUpgrade(req, socket as import('node:net').Socket, head, ip);
        if (!ws) return;
        multiplayer.handleConnection(ws, { userId, displayName });
      } catch {
        socket.destroy();
      }
    })();
  });

  return {
    server,
    store,
    email,
    rateLimiter,
    multiplayer,
    config,
    async start() {
      await store.init();
      multiplayer.start();
      await new Promise<void>((resolve) => {
        server.listen(config.port, config.host, () => resolve());
      });
      const addr = server.address();
      const boundPort = typeof addr === 'object' && addr ? addr.port : config.port;
      return { port: boundPort, baseUrl: `http://${config.host}:${boundPort}` };
    },
    async stop() {
      multiplayer.stop();
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await store.close();
    },
  };
}
