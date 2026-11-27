import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { generateUuid } from '../crypto.js';
import type {
  BetaFeedbackRecord,
  CloudSaveHistoryEntry,
  CloudSaveRecord,
  DatabaseStore,
  SessionRecord,
  TokenRecord,
  UpsertSaveInput,
  UpsertSaveResult,
  UserRecord,
} from './types.js';

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    passwordHash: String(row.password_hash),
    emailVerified: Boolean(row.email_verified),
    accountStatus: row.account_status as UserRecord['accountStatus'],
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
    lastLoginAt: row.last_login_at ? new Date(String(row.last_login_at)) : null,
  };
}

function mapSession(row: Record<string, unknown>): SessionRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tokenHash: String(row.token_hash),
    csrfToken: String(row.csrf_token),
    deviceLabel: String(row.device_label),
    userAgent: String(row.user_agent),
    ipAddress: String(row.ip_address),
    createdAt: new Date(String(row.created_at)),
    lastActiveAt: new Date(String(row.last_active_at)),
    expiresAt: new Date(String(row.expires_at)),
    revokedAt: row.revoked_at ? new Date(String(row.revoked_at)) : null,
  };
}

function mapSave(row: Record<string, unknown>): CloudSaveRecord {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    slotId: String(row.slot_id),
    saveName: String(row.save_name),
    schemaVersion: Number(row.schema_version),
    payload: row.payload as Record<string, unknown>,
    payloadBytes: Number(row.payload_bytes),
    revision: Number(row.revision),
    activeWriterSessionId: row.active_writer_session_id
      ? String(row.active_writer_session_id)
      : null,
    gameDay: Number(row.game_day),
    companyName: String(row.company_name),
    cash: Number(row.cash),
    fleetCount: Number(row.fleet_count),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
    lastPlayedAt: new Date(String(row.last_played_at)),
  };
}

function mapToken(row: Record<string, unknown>): TokenRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tokenHash: String(row.token_hash),
    expiresAt: new Date(String(row.expires_at)),
    usedAt: row.used_at ? new Date(String(row.used_at)) : null,
    createdAt: new Date(String(row.created_at)),
  };
}

export class PostgresDatabaseStore implements DatabaseStore {
  private readonly pool: Pool;
  private readonly migrationsDir: string;

  constructor(databaseUrl: string, migrationsDir?: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
    this.migrationsDir =
      migrationsDir ?? path.resolve(process.cwd(), 'server', 'migrations');
  }

  async init(): Promise<void> {
    const files = (await fs.readdir(this.migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort();

    await this.pool.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version TEXT PRIMARY KEY,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
       )`
    );

    const applied = await this.pool.query<{ version: string }>(
      `SELECT version FROM schema_migrations`
    );
    const appliedSet = new Set(applied.rows.map((r) => r.version));

    for (const file of files) {
      if (appliedSet.has(file)) continue;
      const sql = await fs.readFile(path.join(this.migrationsDir, file), 'utf8');
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(`INSERT INTO schema_migrations (version) VALUES ($1)`, [file]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async createUser(input: {
    id: string;
    email: string;
    displayName: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const res = await this.pool.query(
      `INSERT INTO users (id, email, display_name, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.id, input.email, input.displayName, input.passwordHash]
    );
    return mapUser(res.rows[0]);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const res = await this.pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const res = await this.pool.query(`SELECT * FROM users WHERE id = $1`, [id]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async updateUserLastLogin(userId: string, at: Date): Promise<void> {
    await this.pool.query(
      `UPDATE users SET last_login_at = $2, updated_at = $2 WHERE id = $1`,
      [userId, at]
    );
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    await this.pool.query(
      `UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1`,
      [userId, passwordHash]
    );
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.pool.query(
      `UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = $1`,
      [userId]
    );
  }

  async createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    csrfToken: string;
    deviceLabel: string;
    userAgent: string;
    ipAddress: string;
    expiresAt: Date;
  }): Promise<SessionRecord> {
    const res = await this.pool.query(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_token, device_label, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.id,
        input.userId,
        input.tokenHash,
        input.csrfToken,
        input.deviceLabel,
        input.userAgent,
        input.ipAddress,
        input.expiresAt,
      ]
    );
    return mapSession(res.rows[0]);
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const res = await this.pool.query(`SELECT * FROM sessions WHERE token_hash = $1`, [
      tokenHash,
    ]);
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }

  async listActiveSessionsForUser(userId: string, now: Date): Promise<SessionRecord[]> {
    const res = await this.pool.query(
      `SELECT * FROM sessions
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > $2
       ORDER BY last_active_at DESC`,
      [userId, now]
    );
    return res.rows.map(mapSession);
  }

  async touchSession(sessionId: string, now: Date): Promise<void> {
    await this.pool.query(`UPDATE sessions SET last_active_at = $2 WHERE id = $1`, [
      sessionId,
      now,
    ]);
  }

  async rotateSessionToken(
    sessionId: string,
    newTokenHash: string,
    newCsrfToken: string,
    newExpiresAt: Date,
    now: Date
  ): Promise<SessionRecord | null> {
    const res = await this.pool.query(
      `UPDATE sessions
       SET token_hash = $2, csrf_token = $3, expires_at = $4, last_active_at = $5
       WHERE id = $1 AND revoked_at IS NULL
       RETURNING *`,
      [sessionId, newTokenHash, newCsrfToken, newExpiresAt, now]
    );
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }

  async revokeSession(sessionId: string, userId: string, now: Date): Promise<boolean> {
    const res = await this.pool.query(
      `UPDATE sessions SET revoked_at = $3
       WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
      [sessionId, userId, now]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async revokeOtherSessions(
    userId: string,
    keepSessionId: string,
    now: Date
  ): Promise<number> {
    const res = await this.pool.query(
      `UPDATE sessions SET revoked_at = $3
       WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
      [userId, keepSessionId, now]
    );
    return res.rowCount ?? 0;
  }

  async revokeAllSessionsForUser(userId: string, now: Date): Promise<number> {
    const res = await this.pool.query(
      `UPDATE sessions SET revoked_at = $2
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId, now]
    );
    return res.rowCount ?? 0;
  }

  async createEmailVerificationToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TokenRecord> {
    const res = await this.pool.query(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.id, input.userId, input.tokenHash, input.expiresAt]
    );
    return mapToken(res.rows[0]);
  }

  async consumeEmailVerificationToken(
    tokenHash: string,
    now: Date
  ): Promise<TokenRecord | null> {
    const res = await this.pool.query(
      `UPDATE email_verification_tokens
       SET used_at = $2
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2
       RETURNING *`,
      [tokenHash, now]
    );
    return res.rows[0] ? mapToken(res.rows[0]) : null;
  }

  async createPasswordResetToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TokenRecord> {
    const res = await this.pool.query(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.id, input.userId, input.tokenHash, input.expiresAt]
    );
    return mapToken(res.rows[0]);
  }

  async consumePasswordResetToken(
    tokenHash: string,
    now: Date
  ): Promise<TokenRecord | null> {
    const res = await this.pool.query(
      `UPDATE password_reset_tokens
       SET used_at = $2
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2
       RETURNING *`,
      [tokenHash, now]
    );
    return res.rows[0] ? mapToken(res.rows[0]) : null;
  }

  async listSavesForOwner(ownerId: string): Promise<CloudSaveRecord[]> {
    const res = await this.pool.query(
      `SELECT * FROM game_saves WHERE owner_id = $1 ORDER BY updated_at DESC`,
      [ownerId]
    );
    return res.rows.map(mapSave);
  }

  async getSaveForOwner(ownerId: string, slotId: string): Promise<CloudSaveRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM game_saves WHERE owner_id = $1 AND slot_id = $2`,
      [ownerId, slotId]
    );
    return res.rows[0] ? mapSave(res.rows[0]) : null;
  }

  async upsertSaveForOwner(input: UpsertSaveInput): Promise<UpsertSaveResult> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const existingRes = await client.query(
        `SELECT * FROM game_saves WHERE owner_id = $1 AND slot_id = $2 FOR UPDATE`,
        [input.ownerId, input.slotId]
      );
      const now = new Date();

      if (existingRes.rows.length === 0) {
        const createdRes = await client.query(
          `INSERT INTO game_saves
             (id, owner_id, slot_id, save_name, schema_version, payload, payload_bytes,
              revision, active_writer_session_id, game_day, company_name, cash, fleet_count,
              created_at, updated_at, last_played_at)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,1,$8,$9,$10,$11,$12,$13,$13,$13)
           RETURNING *`,
          [
            generateUuid(),
            input.ownerId,
            input.slotId,
            input.saveName,
            input.schemaVersion,
            JSON.stringify(input.payload),
            input.payloadBytes,
            input.writerSessionId,
            input.gameDay,
            input.companyName,
            input.cash,
            input.fleetCount,
            now,
          ]
        );
        await client.query('COMMIT');
        return {
          ok: true,
          save: mapSave(createdRes.rows[0]),
          takenOverFromSessionId: null,
        };
      }

      const existing = mapSave(existingRes.rows[0]);
      if (!input.forceTakeover) {
        if (input.expectedRevision === null || input.expectedRevision !== existing.revision) {
          await client.query('ROLLBACK');
          return { ok: false, conflict: true, reason: 'revision_mismatch', current: existing };
        }
        if (
          existing.activeWriterSessionId &&
          existing.activeWriterSessionId !== input.writerSessionId
        ) {
          const holderRes = await client.query(
            `SELECT id FROM sessions WHERE id = $1 AND revoked_at IS NULL AND expires_at > $2`,
            [existing.activeWriterSessionId, now]
          );
          if (holderRes.rows.length > 0) {
            await client.query('ROLLBACK');
            return { ok: false, conflict: true, reason: 'writer_lock', current: existing };
          }
        }
      }

      // Archive previous revision
      await client.query(
        `INSERT INTO game_save_history (id, save_id, owner_id, slot_id, revision, schema_version, payload, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
        [
          generateUuid(),
          existing.id,
          existing.ownerId,
          existing.slotId,
          existing.revision,
          existing.schemaVersion,
          JSON.stringify(existing.payload),
          existing.updatedAt,
        ]
      );
      await client.query(
        `DELETE FROM game_save_history
         WHERE id IN (
           SELECT id FROM game_save_history
           WHERE owner_id = $1 AND slot_id = $2
           ORDER BY revision DESC
           OFFSET $3
         )`,
        [existing.ownerId, existing.slotId, input.maxHistoryPerSlot]
      );

      const updatedRes = await client.query(
        `UPDATE game_saves
         SET save_name = $3, schema_version = $4, payload = $5::jsonb, payload_bytes = $6,
             revision = revision + 1, active_writer_session_id = $7, game_day = $8,
             company_name = $9, cash = $10, fleet_count = $11, updated_at = $12, last_played_at = $12
         WHERE owner_id = $1 AND slot_id = $2
         RETURNING *`,
        [
          input.ownerId,
          input.slotId,
          input.saveName,
          input.schemaVersion,
          JSON.stringify(input.payload),
          input.payloadBytes,
          input.writerSessionId,
          input.gameDay,
          input.companyName,
          input.cash,
          input.fleetCount,
          now,
        ]
      );
      await client.query('COMMIT');
      return {
        ok: true,
        save: mapSave(updatedRes.rows[0]),
        takenOverFromSessionId:
          existing.activeWriterSessionId !== input.writerSessionId
            ? existing.activeWriterSessionId
            : null,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteSaveForOwner(ownerId: string, slotId: string): Promise<boolean> {
    const res = await this.pool.query(
      `DELETE FROM game_saves WHERE owner_id = $1 AND slot_id = $2`,
      [ownerId, slotId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async listSaveHistoryForOwner(
    ownerId: string,
    slotId: string
  ): Promise<CloudSaveHistoryEntry[]> {
    const res = await this.pool.query(
      `SELECT * FROM game_save_history
       WHERE owner_id = $1 AND slot_id = $2
       ORDER BY revision DESC`,
      [ownerId, slotId]
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      saveId: String(r.save_id),
      ownerId: String(r.owner_id),
      slotId: String(r.slot_id),
      revision: Number(r.revision),
      schemaVersion: Number(r.schema_version),
      payload: r.payload as Record<string, unknown>,
      createdAt: new Date(String(r.created_at)),
    }));
  }

  async getSaveHistoryEntryForOwner(
    ownerId: string,
    slotId: string,
    revision: number
  ): Promise<CloudSaveHistoryEntry | null> {
    const res = await this.pool.query(
      `SELECT * FROM game_save_history
       WHERE owner_id = $1 AND slot_id = $2 AND revision = $3`,
      [ownerId, slotId, revision]
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      saveId: String(r.save_id),
      ownerId: String(r.owner_id),
      slotId: String(r.slot_id),
      revision: Number(r.revision),
      schemaVersion: Number(r.schema_version),
      payload: r.payload as Record<string, unknown>,
      createdAt: new Date(String(r.created_at)),
    };
  }

  async createFeedback(
    input: Omit<BetaFeedbackRecord, 'createdAt'>
  ): Promise<BetaFeedbackRecord> {
    const res = await this.pool.query(
      `INSERT INTO beta_feedback (id, user_id, category, message, game_version, viewport, user_agent, context_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
       RETURNING *`,
      [
        input.id,
        input.userId,
        input.category,
        input.message,
        input.gameVersion,
        input.viewport,
        input.userAgent,
        JSON.stringify(input.contextJson),
      ]
    );
    const r = res.rows[0];
    return {
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : null,
      category: r.category as BetaFeedbackRecord['category'],
      message: String(r.message),
      gameVersion: String(r.game_version),
      viewport: String(r.viewport),
      userAgent: String(r.user_agent),
      contextJson: r.context_json as Record<string, unknown>,
      createdAt: new Date(String(r.created_at)),
    };
  }

  async listRecentFeedback(limit: number): Promise<BetaFeedbackRecord[]> {
    const res = await this.pool.query(
      `SELECT * FROM beta_feedback ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : null,
      category: r.category as BetaFeedbackRecord['category'],
      message: String(r.message),
      gameVersion: String(r.game_version),
      viewport: String(r.viewport),
      userAgent: String(r.user_agent),
      contextJson: r.context_json as Record<string, unknown>,
      createdAt: new Date(String(r.created_at)),
    }));
  }

  async deleteUserAndData(userId: string): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE beta_feedback SET user_id = NULL WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM game_save_history WHERE owner_id = $1', [userId]);
      await client.query('DELETE FROM game_saves WHERE owner_id = $1', [userId]);
      await client.query('DELETE FROM email_verification_tokens WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
      const del = await client.query('DELETE FROM users WHERE id = $1', [userId]);
      await client.query('COMMIT');
      return (del.rowCount ?? 0) > 0;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
