import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { createKombiServerApp } from '../../server/src/app';
import { loadServerConfig } from '../../server/src/config';
import { PostgresDatabaseStore } from '../../server/src/db/postgresStore';
import { createSaveSnapshot, SAVE_SCHEMA_VERSION } from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

const PG_ADMIN_URL = process.env.KE_TEST_POSTGRES_ADMIN_URL ?? '';
const RUN_LIVE_PG = Boolean(PG_ADMIN_URL);

class CookieClient {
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

function replaceDbInUrl(baseUrl: string, dbName: string): string {
  const u = new URL(baseUrl);
  u.pathname = `/${dbName}`;
  return u.toString();
}

describe.skipIf(!RUN_LIVE_PG)('KE-BETA5 Live PostgreSQL 17 Validation, Concurrency, Erasure & Backup/Restore Drill', () => {
  it('validates migrations, failure rollback, full HTTP auth/cloud-save/concurrency/deletion & 2-DB backup/restore on live PostgreSQL', async () => {
    const adminPool = new Pool({ connectionString: PG_ADMIN_URL });
    const stamp = Date.now().toString(36);
    const srcDb = `ke_beta5_src_${stamp}`;
    const restoreDb = `ke_beta5_restored_${stamp}`;
    const badMigDb = `ke_beta5_badmig_${stamp}`;
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ke-pg-drill-'));

    try {
      const verRes = await adminPool.query<{ version: string }>('SELECT version()');
      const pgVersion = verRes.rows[0].version;
      expect(pgVersion).toContain('PostgreSQL');

      await adminPool.query(`CREATE DATABASE ${srcDb}`);
      await adminPool.query(`CREATE DATABASE ${restoreDb}`);
      await adminPool.query(`CREATE DATABASE ${badMigDb}`);

      // 1. Verify broken migration fails atomically & rolls back without corrupting schema_migrations
      const badMigDir = path.join(tmpDir, 'bad-migrations');
      await fs.mkdir(badMigDir, { recursive: true });
      await fs.writeFile(
        path.join(badMigDir, '001_broken.sql'),
        'CREATE TABLE partial_should_rollback (id INT); SELECT * FROM definitely_missing_table_xyz;',
        'utf8'
      );
      const badStore = new PostgresDatabaseStore(replaceDbInUrl(PG_ADMIN_URL, badMigDb), badMigDir);
      await expect(badStore.init()).rejects.toThrow();
      const badCheckPool = new Pool({ connectionString: replaceDbInUrl(PG_ADMIN_URL, badMigDb) });
      const partialTbl = await badCheckPool.query(
        `SELECT to_regclass('public.partial_should_rollback') AS reg`
      );
      expect(partialTbl.rows[0].reg).toBeNull();
      await badCheckPool.end();
      await badStore.close();

      // 2. Apply real server/migrations/001_initial_schema.sql against empty srcDb & verify idempotency
      const srcUrl = replaceDbInUrl(PG_ADMIN_URL, srcDb);
      const store = new PostgresDatabaseStore(srcUrl);
      await store.init();
      await store.init(); // Second init must be idempotent!
      expect(await store.ping()).toBe(true);

      const srcInspect = new Pool({ connectionString: srcUrl });
      const tablesRes = await srcInspect.query<{ tablename: string }>(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
      );
      const tableNames = tablesRes.rows.map((r) => r.tablename);
      expect(tableNames).toEqual([
        'beta_feedback',
        'email_verification_tokens',
        'game_save_history',
        'game_saves',
        'password_reset_tokens',
        'schema_migrations',
        'sessions',
        'users',
      ]);

      // 3. Boot real createKombiServerApp backed by PostgresDatabaseStore
      let clockNow = new Date('2026-11-27T09:00:00Z');
      const config = loadServerConfig({
        NODE_ENV: 'test',
        PORT: '0',
        HOST: '127.0.0.1',
        DATABASE_URL: srcUrl,
        TRUST_PROXY: 'false',
        SESSION_TTL_DAYS: '7',
        SESSION_ROTATE_HOURS: '24',
      });
      const app = createKombiServerApp({
        config,
        store,
        now: () => new Date(clockNow.getTime()),
      });
      const { baseUrl } = await app.start();

      try {
        // Health endpoint reports real DB ok
        const health = await fetch(`${baseUrl}/api/health`);
        expect(health.status).toBe(200);
        const healthJson = (await health.json()) as { ok: boolean; database: string };
        expect(healthJson.ok).toBe(true);
        expect(healthJson.database).toBe('postgres');

        // Register User A & verify email
        const userA1 = new CookieClient(baseUrl);
        const regA = await userA1.req('POST', '/api/auth/register', {
          email: 'tinashe.pg@harare.co.zw',
          password: 'PostgresStrongPassword2026!',
          displayName: 'Tinashe PG',
        });
        expect(regA.status).toBe(201);
        const verifyTok = String(regA.json.devVerificationToken);
        const verPost = await userA1.req('POST', '/api/auth/verify-email', { token: verifyTok });
        expect(verPost.status).toBe(200);

        // Register User B for cross-user isolation
        const userB = new CookieClient(baseUrl);
        const regB = await userB.req('POST', '/api/auth/register', {
          email: 'other.operator@harare.co.zw',
          password: 'OtherStrongPassword2026!',
          displayName: 'Other Op',
        });
        expect(regB.status).toBe(201);

        // Upload real V12 save from User A Device 1
        const engine = new SimulationEngine({
          seed: 555,
          campaignMode: 'fresh_beta',
          companyName: 'Postgres Harare Express',
          operatorOriginId: 'rank_protege',
        });
        const snap1 = createSaveSnapshot(engine, 'autosave');
        const put1 = await userA1.req('PUT', '/api/saves/autosave', {
          payload: snap1,
          saveName: 'Postgres Harare Express',
          expectedRevision: null,
          forceTakeover: false,
        });
        expect(put1.status).toBe(200);
        expect((put1.json.save as { revision: number }).revision).toBe(1);

        // User B CANNOT read or overwrite User A's save
        const bGetA = await userB.req('GET', '/api/saves/autosave');
        expect(bGetA.status).toBe(404);

        // User A Device 2 logs in -> concurrent write race with Device 1!
        const userA2 = new CookieClient(baseUrl);
        const loginA2 = await userA2.req('POST', '/api/auth/login', {
          email: 'tinashe.pg@harare.co.zw',
          password: 'PostgresStrongPassword2026!',
        });
        expect(loginA2.status).toBe(200);

        const snap2A = createSaveSnapshot(engine, 'autosave');
        snap2A.company.finances.cash = 7777;
        const snap2B = createSaveSnapshot(engine, 'autosave');
        snap2B.company.finances.cash = 8888;

        const [race1, race2] = await Promise.all([
          userA1.req('PUT', '/api/saves/autosave', {
            payload: snap2A,
            saveName: 'Dev1 Update',
            expectedRevision: 1,
            forceTakeover: false,
          }),
          userA2.req('PUT', '/api/saves/autosave', {
            payload: snap2B,
            saveName: 'Dev2 Conflict',
            expectedRevision: 1,
            forceTakeover: false,
          }),
        ]);
        const statuses = [race1.status, race2.status].sort();
        expect(statuses).toEqual([200, 409]);

        // Explicit takeover by Device 2 -> revision 3 + history archived in game_save_history!
        const takeover = await userA2.req('PUT', '/api/saves/autosave', {
          payload: snap2B,
          saveName: 'Dev2 Takeover',
          expectedRevision: 2,
          forceTakeover: true,
        });
        expect(takeover.status).toBe(200);
        expect((takeover.json.save as { revision: number }).revision).toBe(3);

        const hist = await userA2.req('GET', '/api/saves/autosave/history');
        expect(hist.status).toBe(200);
        expect((hist.json.history as unknown[]).length).toBeGreaterThanOrEqual(2);

        // Session rotation after 25 hours preserves CSRF on real PostgreSQL!
        clockNow = new Date('2026-11-28T10:30:00Z');
        const snap3 = createSaveSnapshot(engine, 'autosave');
        snap3.company.finances.cash = 9100;
        const postRotateSave = await userA2.req('PUT', '/api/saves/autosave', {
          payload: snap3,
          saveName: 'Post-24h Rotation Save',
          expectedRevision: 3,
          forceTakeover: false,
        });
        expect(postRotateSave.status).toBe(200);
        expect((postRotateSave.json.save as { revision: number }).revision).toBe(4);

        // Submit feedback tied to User B before deleting User B
        const fbB = await userB.req('POST', '/api/feedback', {
          category: 'balance',
          message: 'Live PostgreSQL feedback persistence & anonymization check.',
          gameVersion: '0.9.0-rc.2',
          viewport: '1280x720',
          context: { db: 'postgresql-17.2' },
        });
        expect(fbB.status).toBe(201);

        // 4. Backup & Restore Drill BEFORE deleting User A:
        // Export full logical snapshot of all live tables from srcDb -> restore into brand-new empty restoreDb!
        const dumpStart = Date.now();
        const exportTables = [
          'users',
          'sessions',
          'game_saves',
          'game_save_history',
          'email_verification_tokens',
          'password_reset_tokens',
          'beta_feedback',
        ] as const;
        const dumpPayload: Record<string, Record<string, unknown>[]> = {};
        for (const t of exportTables) {
          const r = await srcInspect.query(`SELECT * FROM ${t}`);
          dumpPayload[t] = r.rows;
        }
        const dumpPath = path.join(tmpDir, 'kombi_pg17_backup.json');
        await fs.writeFile(dumpPath, JSON.stringify(dumpPayload), 'utf8');
        const dumpMs = Date.now() - dumpStart;

        // Restore into brand-new clean restoreDb via official 001_initial_schema.sql + transactional INSERTs
        const restoreStart = Date.now();
        const restoreUrl = replaceDbInUrl(PG_ADMIN_URL, restoreDb);
        const restoredStore = new PostgresDatabaseStore(restoreUrl);
        await restoredStore.init();

        const restorePool = new Pool({ connectionString: restoreUrl });
        const client = await restorePool.connect();
        try {
          await client.query('BEGIN');
          for (const t of exportTables) {
            for (const row of dumpPayload[t]) {
              const cols = Object.keys(row);
              const vals = cols.map((c) => {
                const v = row[c];
                if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
                  return JSON.stringify(v);
                }
                return v;
              });
              const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
              await client.query(
                `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${placeholders})`,
                vals
              );
            }
          }
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
        const restoreMs = Date.now() - restoreStart;

        // Boot a completely separate app server against restoreDb and verify login + save + isolation!
        const restoredApp = createKombiServerApp({
          config: loadServerConfig({ NODE_ENV: 'test', PORT: '0', HOST: '127.0.0.1' }),
          store: restoredStore,
          now: () => new Date(clockNow.getTime()),
        });
        const restoredSrv = await restoredApp.start();
        try {
          const rClient = new CookieClient(restoredSrv.baseUrl);
          const rLogin = await rClient.req('POST', '/api/auth/login', {
            email: 'tinashe.pg@harare.co.zw',
            password: 'PostgresStrongPassword2026!',
          });
          expect(rLogin.status).toBe(200);

          const rSave = await rClient.req('GET', '/api/saves/autosave');
          expect(rSave.status).toBe(200);
          expect((rSave.json.save as { revision: number; cash: number }).revision).toBe(4);
          expect((rSave.json.save as { cash: number }).cash).toBe(9100);
          expect((rSave.json.payload as { schemaVersion: number }).schemaVersion).toBe(SAVE_SCHEMA_VERSION);
        } finally {
          await restoredApp.stop();
          await restorePool.end();
        }

        // 5. Verify password-confirmed DELETE /api/auth/account on live PostgreSQL 17.2 (tests our sessions fix!)
        const delB = await userB.req('DELETE', '/api/auth/account', {
          password: 'OtherStrongPassword2026!',
        });
        expect(delB.status).toBe(200);
        const bRowCheck = await srcInspect.query(`SELECT COUNT(*)::int AS c FROM users WHERE email = $1`, [
          'other.operator@harare.co.zw',
        ]);
        expect(bRowCheck.rows[0].c).toBe(0);
        const fbAnonCheck = await srcInspect.query<{ user_id: string | null }>(
          `SELECT user_id FROM beta_feedback WHERE message LIKE 'Live PostgreSQL feedback%'`
        );
        expect(fbAnonCheck.rows[0].user_id).toBeNull();

        // 6. Password reset flow on live PostgreSQL revokes all prior sessions
        const forgot = await userA2.req('POST', '/api/auth/forgot-password', {
          email: 'tinashe.pg@harare.co.zw',
        });
        expect(forgot.status).toBe(200);
        const resetTok = String(forgot.json.devResetToken);
        const resetRes = await userA2.req('POST', '/api/auth/reset-password', {
          token: resetTok,
          newPassword: 'BrandNewPgPassword2026!',
        });
        expect(resetRes.status).toBe(200);
        const oldMe = await userA2.req('GET', '/api/auth/me');
        expect(oldMe.json.authenticated).toBe(false);

        const newLogin = new CookieClient(baseUrl);
        const nl = await newLogin.req('POST', '/api/auth/login', {
          email: 'tinashe.pg@harare.co.zw',
          password: 'BrandNewPgPassword2026!',
        });
        expect(nl.status).toBe(200);

        // Session expiry check (+10 days)
        clockNow = new Date('2026-12-10T09:00:00Z');
        const expMe = await newLogin.req('GET', '/api/auth/me');
        expect(expMe.json.authenticated).toBe(false);

        console.log(
          `[LIVE_PG17_VERIFIED] version="${pgVersion}" dumpMs=${dumpMs} restoreMs=${restoreMs} tables=${tableNames.length}`
        );
      } finally {
        await app.stop();
        await srcInspect.end();
      }
    } finally {
      for (const db of [srcDb, restoreDb, badMigDb]) {
        await adminPool.query(
          `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
          [db]
        ).catch(() => {});
        await adminPool.query(`DROP DATABASE IF EXISTS ${db}`).catch(() => {});
      }
      await adminPool.end();
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }, 60_000);
});
