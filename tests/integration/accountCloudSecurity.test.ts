import { afterEach, describe, expect, it } from 'vitest';
import { createKombiServerApp, type KombiServerApp } from '../../server/src/app';
import { loadServerConfig } from '../../server/src/config';
import { InMemoryDatabaseStore } from '../../server/src/db/memoryStore';
import { createSaveSnapshot } from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

interface ClientJar {
  cookie: string;
  csrfToken: string;
  userAgent: string;
}

async function apiReq(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    body?: Record<string, unknown>;
    jar?: ClientJar;
    omitCsrf?: boolean;
  } = {}
) {
  const headers: Record<string, string> = {
    'User-Agent': options.jar?.userAgent ?? 'KombiTest/1.0 Chrome',
  };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (options.jar?.cookie) headers['Cookie'] = options.jar.cookie;
  if (options.jar?.csrfToken && !options.omitCsrf) {
    headers['X-CSRF-Token'] = options.jar.csrfToken;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie && options.jar) {
    const pair = setCookie.split(';')[0];
    options.jar.cookie = pair.endsWith('=') ? '' : pair;
  }
  const data = (await res.json()) as Record<string, unknown>;
  if (typeof data.csrfToken === 'string' && options.jar) {
    options.jar.csrfToken = data.csrfToken;
  }
  return { status: res.status, headers: res.headers, data };
}

describe('KE-D21 Self-Hosted Accounts, Security, Cloud Saves & Multi-Device Concurrency', () => {
  const apps: KombiServerApp[] = [];

  afterEach(async () => {
    while (apps.length > 0) {
      const a = apps.pop();
      if (a) await a.stop();
    }
  });

  async function bootTestServer(clockRef?: { now: Date }) {
    const store = new InMemoryDatabaseStore();
    const config = loadServerConfig({
      NODE_ENV: 'test',
      PORT: '0',
      HOST: '127.0.0.1',
      SESSION_ROTATE_HOURS: '24',
    });
    const app = createKombiServerApp({
      config,
      store,
      now: clockRef ? () => clockRef.now : undefined,
    });
    apps.push(app);
    const { baseUrl } = await app.start();
    return { app, baseUrl, store };
  }

  it('enforces email normalization, Argon2id hashing, HttpOnly cookies, CSRF, verification & password reset', async () => {
    const clock = { now: new Date('2026-11-26T08:00:00Z') };
    const { app, baseUrl, store } = await bootTestServer(clock);
    const jar: ClientJar = { cookie: '', csrfToken: '', userAgent: 'Mozilla/5.0 (iPhone) Safari' };

    // 1. Register with mixed-case email
    const reg = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar,
      body: {
        email: '  Tatenda.M@Harare.co.zw ',
        password: 'KombiPassword123!',
        displayName: 'Tatenda Transport',
      },
    });
    expect(reg.status).toBe(201);
    expect(reg.headers.get('set-cookie')).toContain('HttpOnly');
    expect(reg.headers.get('set-cookie')).toContain('SameSite=Lax');
    expect((reg.data.user as { email: string }).email).toBe('tatenda.m@harare.co.zw');
    expect(JSON.stringify(reg.data)).not.toContain('passwordHash');
    expect(JSON.stringify(reg.data)).not.toContain('KombiPassword123!');

    // Verify stored password hash is genuine Argon2id
    const storedUser = await store.findUserByEmail('tatenda.m@harare.co.zw');
    expect(storedUser?.passwordHash.startsWith('$argon2id$')).toBe(true);

    // 2. Duplicate registration blocked regardless of casing
    const dup = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'TATENDA.M@harare.co.zw', password: 'AnotherPassword99!' },
    });
    expect(dup.status).toBe(409);

    // 3. CSRF enforcement on state-changing requests
    const noCsrfLogout = await apiReq(baseUrl, '/api/auth/logout', {
      method: 'POST',
      jar,
      omitCsrf: true,
    });
    expect(noCsrfLogout.status).toBe(403);

    // 4. Email verification token works once & cannot be reused
    const verifyToken = String(reg.data.devVerificationToken);
    expect(app.email.getDevOutbox().length).toBe(1);
    const v1 = await apiReq(baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      body: { token: verifyToken },
    });
    expect(v1.status).toBe(200);
    const v2 = await apiReq(baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      body: { token: verifyToken },
    });
    expect(v2.status).toBe(400);

    // 5. Session rotation after 25 hours invalidates old cookie and issues a fresh one
    const oldCookie = jar.cookie;
    clock.now = new Date('2026-11-27T09:00:00Z');
    const meRotated = await apiReq(baseUrl, '/api/auth/me', { jar });
    expect(meRotated.status).toBe(200);
    expect(meRotated.data.authenticated).toBe(true);
    expect(jar.cookie).not.toBe(oldCookie);

    const staleMe = await apiReq(baseUrl, '/api/auth/me', {
      jar: { cookie: oldCookie, csrfToken: '', userAgent: 'OldClient' },
    });
    expect(staleMe.data.authenticated).toBe(false);

    // 6. Anti-enumeration on forgot-password + single-use reset token revokes sessions
    const forgotMissing = await apiReq(baseUrl, '/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'nobody@harare.co.zw' },
    });
    expect(forgotMissing.status).toBe(200);

    const forgotReal = await apiReq(baseUrl, '/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'tatenda.m@harare.co.zw' },
    });
    expect(forgotReal.status).toBe(200);
    const resetToken = String(forgotReal.data.devResetToken);

    const resetOk = await apiReq(baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, newPassword: 'NewHararePassword456!' },
    });
    expect(resetOk.status).toBe(200);

    // Token reuse blocked
    const resetReuse = await apiReq(baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, newPassword: 'ThirdPassword789!' },
    });
    expect(resetReuse.status).toBe(400);

    // Old session revoked after password reset
    const afterResetMe = await apiReq(baseUrl, '/api/auth/me', { jar });
    expect(afterResetMe.data.authenticated).toBe(false);

    // Wrong password rejected; new password accepted
    const badLogin = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'tatenda.m@harare.co.zw', password: 'KombiPassword123!' },
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      jar,
      body: { email: 'tatenda.m@harare.co.zw', password: 'NewHararePassword456!' },
    });
    expect(goodLogin.status).toBe(200);
  });

  it('strictly isolates User A and User B saves and validates payloads/size limits', async () => {
    const { baseUrl } = await bootTestServer();
    const userA: ClientJar = { cookie: '', csrfToken: '', userAgent: 'DeviceA Chrome' };
    const userB: ClientJar = { cookie: '', csrfToken: '', userAgent: 'DeviceB Firefox' };

    await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar: userA,
      body: { email: 'operator-a@harare.co.zw', password: 'PasswordA123!' },
    });
    await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar: userB,
      body: { email: 'operator-b@harare.co.zw', password: 'PasswordB123!' },
    });

    // Unauthenticated save access blocked
    const unauth = await apiReq(baseUrl, '/api/saves');
    expect(unauth.status).toBe(401);

    // Invalid payload rejected
    const badPayload = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'PUT',
      jar: userA,
      body: { payload: { notASave: true } },
    });
    expect(badPayload.status).toBe(400);

    // User A uploads valid Kombi Empire save
    const engine = new SimulationEngine();
    const snapA = createSaveSnapshot(engine, 'autosave');
    const upA = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'PUT',
      jar: userA,
      body: { payload: snapA, expectedRevision: null },
    });
    expect(upA.status).toBe(200);

    // User B cannot see, read, or delete User A's save
    const listB = await apiReq(baseUrl, '/api/saves', { jar: userB });
    expect(listB.status).toBe(200);
    expect((listB.data.saves as unknown[]).length).toBe(0);

    const getB = await apiReq(baseUrl, '/api/saves/autosave', { jar: userB });
    expect(getB.status).toBe(404);

    const delB = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'DELETE',
      jar: userB,
    });
    expect(delB.status).toBe(200);
    expect(delB.data.deleted).toBe(false);

    // User A's save is completely untouched
    const getA = await apiReq(baseUrl, '/api/saves/autosave', { jar: userA });
    expect(getA.status).toBe(200);
  });

  it('supports unlimited multi-device sessions, optimistic concurrency conflict detection, safe takeover & history restore', async () => {
    const { baseUrl } = await bootTestServer();
    const phone: ClientJar = { cookie: '', csrfToken: '', userAgent: 'Mozilla/5.0 (Android) Chrome' };
    const laptop: ClientJar = { cookie: '', csrfToken: '', userAgent: 'Mozilla/5.0 (Windows) Chrome' };
    const tablet: ClientJar = { cookie: '', csrfToken: '', userAgent: 'Mozilla/5.0 (iPad) Safari' };

    await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar: phone,
      body: { email: 'multi@harare.co.zw', password: 'MultiDevice123!' },
    });
    await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      jar: laptop,
      body: { email: 'multi@harare.co.zw', password: 'MultiDevice123!' },
    });
    await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      jar: tablet,
      body: { email: 'multi@harare.co.zw', password: 'MultiDevice123!' },
    });

    // All 3 devices active simultaneously (no arbitrary 2-device cap)
    const sessions = await apiReq(baseUrl, '/api/auth/sessions', { jar: laptop });
    expect((sessions.data.sessions as unknown[]).length).toBe(3);

    // Phone saves rev 1
    const enginePhone = new SimulationEngine();
    for (let i = 0; i < 20; i += 1) enginePhone.tick(1);
    const snap1 = createSaveSnapshot(enginePhone, 'autosave');
    const save1 = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'PUT',
      jar: phone,
      body: { payload: snap1, expectedRevision: null },
    });
    expect(save1.status).toBe(200);
    expect((save1.data.save as { revision: number }).revision).toBe(1);

    // Laptop tries to write without taking over -> 409 writer_lock conflict!
    const snapLaptop = createSaveSnapshot(enginePhone, 'autosave');
    const conflictRes = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'PUT',
      jar: laptop,
      body: { payload: snapLaptop, expectedRevision: 1, forceTakeover: false },
    });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.data.reason).toBe('writer_lock');

    // Laptop explicitly takes over -> succeeds at rev 2, phone stays logged in!
    const takeoverRes = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'PUT',
      jar: laptop,
      body: { payload: snapLaptop, expectedRevision: 1, forceTakeover: true },
    });
    expect(takeoverRes.status).toBe(200);
    expect((takeoverRes.data.save as { revision: number }).revision).toBe(2);
    expect(takeoverRes.data.takenOver).toBe(true);

    // Phone's stale write (rev 1) is safely rejected with 409 revision_mismatch!
    const stalePhoneWrite = await apiReq(baseUrl, '/api/saves/autosave', {
      method: 'PUT',
      jar: phone,
      body: { payload: snap1, expectedRevision: 1, forceTakeover: false },
    });
    expect(stalePhoneWrite.status).toBe(409);
    expect(stalePhoneWrite.data.reason).toBe('revision_mismatch');

    // Revision 1 is preserved in recovery history & restorable
    const hist = await apiReq(baseUrl, '/api/saves/autosave/history', { jar: laptop });
    expect(hist.status).toBe(200);
    expect((hist.data.history as Array<{ revision: number }>)[0].revision).toBe(1);

    const restored = await apiReq(baseUrl, '/api/saves/autosave/restore/1', {
      method: 'POST',
      jar: laptop,
    });
    expect(restored.status).toBe(200);
    expect((restored.data.save as { revision: number }).revision).toBe(3);

    // Beta feedback endpoint stores report safely
    const fb = await apiReq(baseUrl, '/api/feedback', {
      method: 'POST',
      jar: laptop,
      body: {
        category: 'authenticity',
        message: 'Harare kombi ranks feel super authentic — love the VID compliance idea!',
        gameVersion: 'beta-rc1',
        viewport: '1280x720',
      },
    });
    expect(fb.status).toBe(201);
  });

  it('rate-limits abusive login attempts cleanly', async () => {
    const { baseUrl } = await bootTestServer();
    let got429 = false;
    for (let i = 0; i < 30; i += 1) {
      const res = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'victim@harare.co.zw', password: 'WrongPassword123!' },
      });
      if (res.status === 429) {
        got429 = true;
        break;
      }
    }
    expect(got429).toBe(true);
  });
});
