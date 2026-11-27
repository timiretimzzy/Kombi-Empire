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

function cloneObj<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * SQL-faithful in-memory store for deterministic Vitest security tests,
 * local Windows development without PostgreSQL installed, and Playwright E2E tests.
 */
export class InMemoryDatabaseStore implements DatabaseStore {
  private usersById = new Map<string, UserRecord>();
  private userIdByEmail = new Map<string, string>();
  private sessionsById = new Map<string, SessionRecord>();
  private sessionIdByTokenHash = new Map<string, string>();
  private savesByOwnerSlot = new Map<string, CloudSaveRecord>();
  private saveHistory: CloudSaveHistoryEntry[] = [];
  private emailTokensByHash = new Map<string, TokenRecord>();
  private resetTokensByHash = new Map<string, TokenRecord>();
  private feedback: BetaFeedbackRecord[] = [];

  private saveKey(ownerId: string, slotId: string): string {
    return `${ownerId}::${slotId}`;
  }

  async init(): Promise<void> {}
  async close(): Promise<void> {}
  async ping(): Promise<boolean> {
    return true;
  }

  async createUser(input: {
    id: string;
    email: string;
    displayName: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    if (this.userIdByEmail.has(input.email)) {
      const err = new Error('DUPLICATE_EMAIL') as Error & { code?: string };
      err.code = '23505';
      throw err;
    }
    const now = new Date();
    const record: UserRecord = {
      id: input.id,
      email: input.email,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      emailVerified: false,
      accountStatus: 'active',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    };
    this.usersById.set(record.id, record);
    this.userIdByEmail.set(record.email, record.id);
    return { ...record };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const id = this.userIdByEmail.get(email);
    if (!id) return null;
    const u = this.usersById.get(id);
    return u ? { ...u } : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const u = this.usersById.get(id);
    return u ? { ...u } : null;
  }

  async updateUserLastLogin(userId: string, at: Date): Promise<void> {
    const u = this.usersById.get(userId);
    if (u) {
      u.lastLoginAt = at;
      u.updatedAt = at;
    }
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    const u = this.usersById.get(userId);
    if (u) {
      u.passwordHash = passwordHash;
      u.updatedAt = new Date();
    }
  }

  async markEmailVerified(userId: string): Promise<void> {
    const u = this.usersById.get(userId);
    if (u) {
      u.emailVerified = true;
      u.updatedAt = new Date();
    }
  }

  async deleteUserAndData(userId: string): Promise<boolean> {
    const u = this.usersById.get(userId);
    if (!u) return false;
    this.usersById.delete(userId);
    this.userIdByEmail.delete(u.email);
    for (const [sid, s] of Array.from(this.sessionsById.entries())) {
      if (s.userId === userId) {
        this.sessionsById.delete(sid);
        this.sessionIdByTokenHash.delete(s.tokenHash);
      }
    }
    for (const [key, save] of Array.from(this.savesByOwnerSlot.entries())) {
      if (save.ownerId === userId) {
        this.savesByOwnerSlot.delete(key);
      }
    }
    this.saveHistory = this.saveHistory.filter((h) => h.ownerId !== userId);
    for (const [hash, tok] of Array.from(this.emailTokensByHash.entries())) {
      if (tok.userId === userId) this.emailTokensByHash.delete(hash);
    }
    for (const [hash, tok] of Array.from(this.resetTokensByHash.entries())) {
      if (tok.userId === userId) this.resetTokensByHash.delete(hash);
    }
    // Anonymize any previously submitted beta feedback instead of losing bug reports
    for (const fb of this.feedback) {
      if (fb.userId === userId) fb.userId = null;
    }
    return true;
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
    const now = new Date();
    const rec: SessionRecord = {
      ...input,
      createdAt: now,
      lastActiveAt: now,
      revokedAt: null,
    };
    this.sessionsById.set(rec.id, rec);
    this.sessionIdByTokenHash.set(rec.tokenHash, rec.id);
    return { ...rec };
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const id = this.sessionIdByTokenHash.get(tokenHash);
    if (!id) return null;
    const s = this.sessionsById.get(id);
    return s ? { ...s } : null;
  }

  async listActiveSessionsForUser(userId: string, now: Date): Promise<SessionRecord[]> {
    return Array.from(this.sessionsById.values())
      .filter(
        (s) => s.userId === userId && s.revokedAt === null && s.expiresAt.getTime() > now.getTime()
      )
      .sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime())
      .map((s) => ({ ...s }));
  }

  async touchSession(sessionId: string, now: Date): Promise<void> {
    const s = this.sessionsById.get(sessionId);
    if (s) s.lastActiveAt = now;
  }

  async rotateSessionToken(
    sessionId: string,
    newTokenHash: string,
    newCsrfToken: string,
    newExpiresAt: Date,
    now: Date
  ): Promise<SessionRecord | null> {
    const s = this.sessionsById.get(sessionId);
    if (!s || s.revokedAt !== null) return null;
    this.sessionIdByTokenHash.delete(s.tokenHash);
    s.tokenHash = newTokenHash;
    s.csrfToken = newCsrfToken;
    s.expiresAt = newExpiresAt;
    s.lastActiveAt = now;
    this.sessionIdByTokenHash.set(newTokenHash, s.id);
    return { ...s };
  }

  async revokeSession(sessionId: string, userId: string, now: Date): Promise<boolean> {
    const s = this.sessionsById.get(sessionId);
    if (!s || s.userId !== userId || s.revokedAt !== null) return false;
    s.revokedAt = now;
    return true;
  }

  async revokeOtherSessions(
    userId: string,
    keepSessionId: string,
    now: Date
  ): Promise<number> {
    let count = 0;
    for (const s of this.sessionsById.values()) {
      if (s.userId === userId && s.id !== keepSessionId && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async revokeAllSessionsForUser(userId: string, now: Date): Promise<number> {
    let count = 0;
    for (const s of this.sessionsById.values()) {
      if (s.userId === userId && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async createEmailVerificationToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TokenRecord> {
    const rec: TokenRecord = {
      ...input,
      usedAt: null,
      createdAt: new Date(),
    };
    this.emailTokensByHash.set(rec.tokenHash, rec);
    return { ...rec };
  }

  async consumeEmailVerificationToken(
    tokenHash: string,
    now: Date
  ): Promise<TokenRecord | null> {
    const rec = this.emailTokensByHash.get(tokenHash);
    if (!rec || rec.usedAt !== null || rec.expiresAt.getTime() <= now.getTime()) {
      return null;
    }
    rec.usedAt = now;
    return { ...rec };
  }

  async createPasswordResetToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TokenRecord> {
    const rec: TokenRecord = {
      ...input,
      usedAt: null,
      createdAt: new Date(),
    };
    this.resetTokensByHash.set(rec.tokenHash, rec);
    return { ...rec };
  }

  async consumePasswordResetToken(
    tokenHash: string,
    now: Date
  ): Promise<TokenRecord | null> {
    const rec = this.resetTokensByHash.get(tokenHash);
    if (!rec || rec.usedAt !== null || rec.expiresAt.getTime() <= now.getTime()) {
      return null;
    }
    rec.usedAt = now;
    return { ...rec };
  }

  async listSavesForOwner(ownerId: string): Promise<CloudSaveRecord[]> {
    return Array.from(this.savesByOwnerSlot.values())
      .filter((s) => s.ownerId === ownerId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((s) => ({ ...s, payload: cloneObj(s.payload) }));
  }

  async getSaveForOwner(ownerId: string, slotId: string): Promise<CloudSaveRecord | null> {
    const s = this.savesByOwnerSlot.get(this.saveKey(ownerId, slotId));
    return s ? { ...s, payload: cloneObj(s.payload) } : null;
  }

  async upsertSaveForOwner(input: UpsertSaveInput): Promise<UpsertSaveResult> {
    const key = this.saveKey(input.ownerId, input.slotId);
    const existing = this.savesByOwnerSlot.get(key);
    const now = new Date();

    if (!existing) {
      if (input.expectedRevision !== null && input.expectedRevision > 0 && !input.forceTakeover) {
        // Creating fresh when client thought a revision existed is safe to create at rev 1
      }
      const created: CloudSaveRecord = {
        id: generateUuid(),
        ownerId: input.ownerId,
        slotId: input.slotId,
        saveName: input.saveName,
        schemaVersion: input.schemaVersion,
        payload: cloneObj(input.payload),
        payloadBytes: input.payloadBytes,
        revision: 1,
        activeWriterSessionId: input.writerSessionId,
        gameDay: input.gameDay,
        companyName: input.companyName,
        cash: input.cash,
        fleetCount: input.fleetCount,
        createdAt: now,
        updatedAt: now,
        lastPlayedAt: now,
      };
      this.savesByOwnerSlot.set(key, created);
      return {
        ok: true,
        save: { ...created, payload: cloneObj(created.payload) },
        takenOverFromSessionId: null,
      };
    }

    if (!input.forceTakeover) {
      if (input.expectedRevision === null || input.expectedRevision !== existing.revision) {
        return {
          ok: false,
          conflict: true,
          reason: 'revision_mismatch',
          current: { ...existing, payload: cloneObj(existing.payload) },
        };
      }
      // Check active writer ownership if another live, non-revoked session currently holds it
      if (
        existing.activeWriterSessionId &&
        existing.activeWriterSessionId !== input.writerSessionId
      ) {
        const holder = this.sessionsById.get(existing.activeWriterSessionId);
        const holderAlive =
          holder &&
          holder.revokedAt === null &&
          holder.expiresAt.getTime() > now.getTime();
        if (holderAlive) {
          return {
            ok: false,
            conflict: true,
            reason: 'writer_lock',
            current: { ...existing, payload: cloneObj(existing.payload) },
          };
        }
      }
    }

    // Archive previous revision in save history
    this.saveHistory.unshift({
      id: generateUuid(),
      saveId: existing.id,
      ownerId: existing.ownerId,
      slotId: existing.slotId,
      revision: existing.revision,
      schemaVersion: existing.schemaVersion,
      payload: cloneObj(existing.payload),
      createdAt: existing.updatedAt,
    });
    // Trim history for this owner + slot
    let kept = 0;
    this.saveHistory = this.saveHistory.filter((h) => {
      if (h.ownerId !== existing.ownerId || h.slotId !== existing.slotId) return true;
      kept += 1;
      return kept <= input.maxHistoryPerSlot;
    });

    const prevWriter =
      existing.activeWriterSessionId !== input.writerSessionId
        ? existing.activeWriterSessionId
        : null;

    existing.saveName = input.saveName;
    existing.schemaVersion = input.schemaVersion;
    existing.payload = cloneObj(input.payload);
    existing.payloadBytes = input.payloadBytes;
    existing.revision += 1;
    existing.activeWriterSessionId = input.writerSessionId;
    existing.gameDay = input.gameDay;
    existing.companyName = input.companyName;
    existing.cash = input.cash;
    existing.fleetCount = input.fleetCount;
    existing.updatedAt = now;
    existing.lastPlayedAt = now;

    return {
      ok: true,
      save: { ...existing, payload: cloneObj(existing.payload) },
      takenOverFromSessionId: prevWriter,
    };
  }

  async deleteSaveForOwner(ownerId: string, slotId: string): Promise<boolean> {
    const key = this.saveKey(ownerId, slotId);
    const existed = this.savesByOwnerSlot.delete(key);
    this.saveHistory = this.saveHistory.filter(
      (h) => !(h.ownerId === ownerId && h.slotId === slotId)
    );
    return existed;
  }

  async listSaveHistoryForOwner(
    ownerId: string,
    slotId: string
  ): Promise<CloudSaveHistoryEntry[]> {
    return this.saveHistory
      .filter((h) => h.ownerId === ownerId && h.slotId === slotId)
      .map((h) => ({ ...h, payload: cloneObj(h.payload) }));
  }

  async getSaveHistoryEntryForOwner(
    ownerId: string,
    slotId: string,
    revision: number
  ): Promise<CloudSaveHistoryEntry | null> {
    const found = this.saveHistory.find(
      (h) => h.ownerId === ownerId && h.slotId === slotId && h.revision === revision
    );
    return found ? { ...found, payload: cloneObj(found.payload) } : null;
  }

  async createFeedback(
    input: Omit<BetaFeedbackRecord, 'createdAt'>
  ): Promise<BetaFeedbackRecord> {
    const rec: BetaFeedbackRecord = {
      ...input,
      contextJson: cloneObj(input.contextJson),
      createdAt: new Date(),
    };
    this.feedback.unshift(rec);
    return { ...rec, contextJson: cloneObj(rec.contextJson) };
  }

  async listRecentFeedback(limit: number): Promise<BetaFeedbackRecord[]> {
    return this.feedback.slice(0, limit).map((f) => ({
      ...f,
      contextJson: cloneObj(f.contextJson),
    }));
  }
}
