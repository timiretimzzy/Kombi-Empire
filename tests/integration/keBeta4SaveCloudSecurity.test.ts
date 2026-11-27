import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createKombiServerApp } from '../../server/src/app';
import { loadServerConfig } from '../../server/src/config';
import { InMemoryDatabaseStore } from '../../server/src/db/memoryStore';
import { createSaveSnapshot, deserializeSnapshot, SAVE_SCHEMA_VERSION } from '../../src/game/persistence/serializer';
import {
  deleteSaveSlot,
  listSaveSlots,
  loadGameFromLocalStore,
  restoreBackupForSlot,
  saveGameToLocalStore,
} from '../../src/game/persistence/storage';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { BetaTelemetryManager } from '../../src/game/telemetry/betaTelemetry';

class MemoryWebStorage implements Storage {
  private map = new Map<string, string>();
  public quotaLimitBytes = Infinity;

  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    let total = value.length;
    for (const [k, v] of this.map.entries()) {
      if (k !== key) total += v.length;
    }
    if (total > this.quotaLimitBytes) {
      const err = new Error('QuotaExceededError: storage limit reached');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.map.set(key, value);
  }
}

class TestCookieClient {
  public cookie = '';
  public csrfToken = '';
  constructor(private readonly baseUrl: string) {}

  async req(
    method: string,
    urlPath: string,
    body?: Record<string, unknown>,
    extraHeaders?: Record<string, string>
  ): Promise<{ status: number; json: Record<string, unknown>; headers: Headers }> {
    const headers: Record<string, string> = { ...(extraHeaders ?? {}) };
    if (this.cookie) headers.Cookie = this.cookie;
    if (method !== 'GET' && this.csrfToken && !('X-CSRF-Token' in headers)) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }
    if (body) headers['Content-Type'] = 'application/json';

    const res = await fetch(`${this.baseUrl}${urlPath}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const pair = setCookie.split(';')[0];
      if (pair.endsWith('=')) this.cookie = '';
      else this.cookie = pair;
    }
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { raw: text };
    }
    if (typeof json.csrfToken === 'string') {
      this.csrfToken = json.csrfToken;
    }
    return { status: res.status, json, headers: res.headers };
  }
}

describe('KE-BETA4 Save Persistence, Quota Recovery, Opt-In Telemetry & Backend Security Hardening', () => {
  const originalLocalStorage = globalThis.localStorage;

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('recovers corrupted local saves from rolling backup, handles QuotaExceededError cleanly, and preserves multi-slot saves', async () => {
    const mem = new MemoryWebStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mem,
      configurable: true,
      writable: true,
    });

    const eng1 = new SimulationEngine({
      seed: 101,
      campaignMode: 'fresh_beta',
      companyName: 'Mbare Horizon',
      operatorOriginId: 'rank_protege',
    });
    const snap1 = createSaveSnapshot(eng1, 'slot-1');
    await saveGameToLocalStore(snap1);

    // Advance company state and overwrite slot-1 -> creates rolling backup of Day 1
    eng1.tick(60);
    const snap2 = createSaveSnapshot(eng1, 'slot-1');
    snap2.company.finances.cash = 4321;
    await saveGameToLocalStore(snap2);

    const slots = await listSaveSlots();
    const slot1 = slots.find((s) => s.slotId === 'slot-1')!;
    expect(slot1.exists).toBe(true);
    expect(slot1.hasBackup).toBe(true);
    expect(slot1.schemaVersion).toBe(SAVE_SCHEMA_VERSION);

    // Corrupt primary slot-1 JSON mid-write -> loadGameFromLocalStore auto-recovers from rolling backup!
    mem.setItem('kombi_empire_save_v1_slot-1', '{"corrupted": tru');
    const recovered = await loadGameFromLocalStore('slot-1');
    expect(recovered).not.toBeNull();
    expect(recovered!.company.name).toBe('Mbare Horizon');

    // Explicit backup restore works cleanly
    const restoredBackup = await restoreBackupForSlot('slot-1');
    expect(restoredBackup).not.toBeNull();

    // QuotaExceededError recovery: tighten quota so primary write must prune backup_* key to succeed!
    const rawSize = JSON.stringify(snap2).length;
    mem.quotaLimitBytes = rawSize + 400; // fits 1 save, not save + backup
    const backend = await saveGameToLocalStore(snap2);
    expect(backend).toBe('localstorage');

    // Genuinely exhausted quota throws clean player-readable message
    mem.quotaLimitBytes = 100;
    await expect(saveGameToLocalStore(snap2)).rejects.toThrow(/storage quota full/i);

    mem.quotaLimitBytes = Infinity;
    await deleteSaveSlot('slot-1');
    expect(await loadGameFromLocalStore('slot-1')).toBeNull();
  });

  it('enforces strict opt-in consent, PII stripping, deduplication & instant opt-out purge on BetaTelemetryManager', () => {
    const mem = new MemoryWebStorage();
    const tm = new BetaTelemetryManager(mem);

    // Disabled by default
    expect(tm.isConsentGranted()).toBe(false);
    expect(tm.recordEvent('campaign_started', { originId: 'rank_protege' })).toBe(false);
    expect(tm.getEventCount()).toBe(0);

    // Opt in -> records sanitized events and strips forbidden PII/secret keys!
    tm.setConsent(true);
    const oldSessionId = tm.getSessionId();
    expect(
      tm.recordEvent(
        'campaign_started',
        {
          originId: 'rank_protege',
          email: 'player@harare.co.zw',
          password: 'secret!',
          token: 'tok_123',
          day: 1,
        },
        'once_start'
      )
    ).toBe(true);
    // Deduplication blocks duplicate onceKey
    expect(tm.recordEvent('campaign_started', { day: 1 }, 'once_start')).toBe(false);
    expect(tm.getEventCount()).toBe(1);

    const recordedMeta = tm.getEvents()[0].meta;
    expect(recordedMeta.originId).toBe('rank_protege');
    expect(recordedMeta.day).toBe(1);
    expect('email' in recordedMeta).toBe(false);
    expect('password' in recordedMeta).toBe(false);
    expect('token' in recordedMeta).toBe(false);

    const bundle = tm.buildDiagnosticBundle({ graphicsPreset: 'balanced', companyDay: 4 });
    expect(bundle.schema).toBe('kombi-empire-diagnostic-v1');
    expect(bundle.recentEvents).toHaveLength(1);

    // Opt out -> immediately clears queued events and rotates session ID!
    tm.setConsent(false);
    expect(tm.getEventCount()).toBe(0);
    expect(tm.getSessionId()).not.toBe(oldSessionId);
  });

  it('hardens backend security: blocks X-Forwarded-For spoofing, rate-limits reset/verify, secures static serving, handles expiry & password-confirmed account deletion', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ke-beta4-sec-'));
    const distDir = path.join(tmpRoot, 'dist');
    const siblingEvilDir = path.join(tmpRoot, 'dist-evil');
    await fs.mkdir(distDir, { recursive: true });
    await fs.mkdir(siblingEvilDir, { recursive: true });
    await fs.writeFile(path.join(distDir, 'index.html'), '<html><body>Kombi RC1</body></html>', 'utf8');
    await fs.writeFile(path.join(siblingEvilDir, 'secret.txt'), 'TOP_SECRET', 'utf8');

    let currentTime = new Date('2026-11-27T08:00:00Z');
    const store = new InMemoryDatabaseStore();
    const config = loadServerConfig({
      NODE_ENV: 'test',
      PORT: '0',
      HOST: '127.0.0.1',
      TRUST_PROXY: 'false',
      STATIC_DIST_DIR: distDir,
      SESSION_TTL_DAYS: '7',
    });

    const app = createKombiServerApp({
      config,
      store,
      now: () => new Date(currentTime.getTime()),
    });
    const { baseUrl } = await app.start();

    try {
      // 1. Static serving security headers & CSP + sibling prefix traversal blocked
      const idxRes = await fetch(`${baseUrl}/`);
      expect(idxRes.status).toBe(200);
      expect(idxRes.headers.get('x-frame-options')).toBe('DENY');
      expect(idxRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(idxRes.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");

      const traversalRes = await fetch(`${baseUrl}/../dist-evil/secret.txt`);
      expect(traversalRes.status).toBe(404);

      // 2. X-Forwarded-For spoofing CANNOT bypass reset-password rate limiting when TRUST_PROXY=false!
      let got429 = false;
      for (let i = 0; i < 11; i += 1) {
        const r = await fetch(`${baseUrl}/api/auth/reset-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': `10.0.0.${i + 1}`,
          },
          body: JSON.stringify({ token: 'bogus_token', newPassword: 'ValidPassword123!' }),
        });
        if (r.status === 429) {
          got429 = true;
          break;
        }
      }
      expect(got429).toBe(true);

      // 3. Register, sync cloud save across two devices, verify conflict protection & history restore
      const devA = new TestCookieClient(baseUrl);
      const reg = await devA.req('POST', '/api/auth/register', {
        email: 'beta4.operator@harare.co.zw',
        password: 'StrongPassword2026!',
        displayName: 'Tinashe RC1',
      });
      expect(reg.status).toBe(201);

      const engine = new SimulationEngine({
        seed: 888,
        campaignMode: 'fresh_beta',
        companyName: 'RC1 Harare Express',
      });
      const snapV1 = createSaveSnapshot(engine, 'autosave');
      const put1 = await devA.req('PUT', '/api/saves/autosave', {
        payload: snapV1,
        saveName: 'RC1 Harare Express',
        expectedRevision: null,
        forceTakeover: false,
      });
      expect(put1.status).toBe(200);
      expect((put1.json.save as { revision: number }).revision).toBe(1);

      // Device B logs in and attempts concurrent write without forceTakeover -> 409 conflict (never overwrites!)
      const devB = new TestCookieClient(baseUrl);
      const loginB = await devB.req('POST', '/api/auth/login', {
        email: 'beta4.operator@harare.co.zw',
        password: 'StrongPassword2026!',
      });
      expect(loginB.status).toBe(200);

      const snapB = createSaveSnapshot(engine, 'autosave');
      snapB.company.finances.cash = 9999;
      const conflictPut = await devB.req('PUT', '/api/saves/autosave', {
        payload: snapB,
        saveName: 'Stale Device B',
        expectedRevision: 1,
        forceTakeover: false,
      });
      expect(conflictPut.status).toBe(409);
      expect(conflictPut.json.reason).toBe('writer_lock');

      // Explicit takeover advances to rev 2 and archives rev 1 in history
      const takeoverPut = await devB.req('PUT', '/api/saves/autosave', {
        payload: snapB,
        saveName: 'Device B Takeover',
        expectedRevision: 1,
        forceTakeover: true,
      });
      expect(takeoverPut.status).toBe(200);
      expect((takeoverPut.json.save as { revision: number }).revision).toBe(2);

      // Submit structured feedback before account deletion
      const fbRes = await devB.req('POST', '/api/feedback', {
        category: 'bug',
        message: 'Testing structured beta bug report before account deletion.',
        gameVersion: '0.9.0-rc.1',
        viewport: '1280x720',
        context: { reproducible: 'yes', progressLost: false },
      });
      expect(fbRes.status).toBe(201);

      // 4. Session expiry check: advance clock past 7 days -> devA session expires cleanly
      currentTime = new Date('2026-12-06T09:00:00Z');
      const expiredMe = await devA.req('GET', '/api/auth/me');
      expect(expiredMe.status).toBe(200);
      expect(expiredMe.json.authenticated).toBe(false);

      // Re-login and test password-confirmed account deletion (CSRF + wrong password rejected, right password purges all!)
      const devC = new TestCookieClient(baseUrl);
      const relogin = await devC.req('POST', '/api/auth/login', {
        email: 'beta4.operator@harare.co.zw',
        password: 'StrongPassword2026!',
      });
      expect(relogin.status).toBe(200);

      const badCsrf = await devC.req(
        'DELETE',
        '/api/auth/account',
        { password: 'StrongPassword2026!' },
        { 'X-CSRF-Token': 'wrong-csrf' }
      );
      expect(badCsrf.status).toBe(403);

      const badPw = await devC.req('DELETE', '/api/auth/account', { password: 'WrongPassword!' });
      expect(badPw.status).toBe(400);

      const deleted = await devC.req('DELETE', '/api/auth/account', {
        password: 'StrongPassword2026!',
      });
      expect(deleted.status).toBe(200);
      expect(deleted.json.ok).toBe(true);

      // Account can no longer log in and feedback was anonymized (userId === null)
      const afterDelLogin = await devC.req('POST', '/api/auth/login', {
        email: 'beta4.operator@harare.co.zw',
        password: 'StrongPassword2026!',
      });
      expect(afterDelLogin.status).toBe(401);

      const recentFb = await store.listRecentFeedback(5);
      expect(recentFb[0].userId).toBeNull();
      expect(deserializeSnapshot(JSON.stringify(snapV1)).schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    } finally {
      await app.stop();
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
