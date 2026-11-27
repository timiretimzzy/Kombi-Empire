export type AccountStatus = 'active' | 'suspended' | 'deleted';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  emailVerified: boolean;
  accountStatus: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  csrfToken: string;
  deviceLabel: string;
  userAgent: string;
  ipAddress: string;
  createdAt: Date;
  lastActiveAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface CloudSaveRecord {
  id: string;
  ownerId: string;
  slotId: string;
  saveName: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
  payloadBytes: number;
  revision: number;
  activeWriterSessionId: string | null;
  gameDay: number;
  companyName: string;
  cash: number;
  fleetCount: number;
  createdAt: Date;
  updatedAt: Date;
  lastPlayedAt: Date;
}

export interface CloudSaveSummary {
  id: string;
  slotId: string;
  saveName: string;
  schemaVersion: number;
  revision: number;
  activeWriterSessionId: string | null;
  gameDay: number;
  companyName: string;
  cash: number;
  fleetCount: number;
  payloadBytes: number;
  createdAt: string;
  updatedAt: string;
  lastPlayedAt: string;
}

export interface CloudSaveHistoryEntry {
  id: string;
  saveId: string;
  ownerId: string;
  slotId: string;
  revision: number;
  schemaVersion: number;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface TokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface BetaFeedbackRecord {
  id: string;
  userId: string | null;
  category: 'bug' | 'balance' | 'ui_mobile' | 'authenticity' | 'suggestion';
  message: string;
  gameVersion: string;
  viewport: string;
  userAgent: string;
  contextJson: Record<string, unknown>;
  createdAt: Date;
}

export interface UpsertSaveInput {
  ownerId: string;
  slotId: string;
  saveName: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
  payloadBytes: number;
  expectedRevision: number | null;
  forceTakeover: boolean;
  writerSessionId: string;
  gameDay: number;
  companyName: string;
  cash: number;
  fleetCount: number;
  maxHistoryPerSlot: number;
}

export type UpsertSaveResult =
  | { ok: true; save: CloudSaveRecord; takenOverFromSessionId: string | null }
  | {
      ok: false;
      conflict: true;
      reason: 'revision_mismatch' | 'writer_lock';
      current: CloudSaveRecord;
    };

export interface DatabaseStore {
  init(): Promise<void>;
  close(): Promise<void>;
  ping(): Promise<boolean>;

  // Users
  createUser(input: {
    id: string;
    email: string;
    displayName: string;
    passwordHash: string;
  }): Promise<UserRecord>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  updateUserLastLogin(userId: string, at: Date): Promise<void>;
  updateUserPassword(userId: string, passwordHash: string): Promise<void>;
  markEmailVerified(userId: string): Promise<void>;
  deleteUserAndData(userId: string): Promise<boolean>;

  // Sessions
  createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    csrfToken: string;
    deviceLabel: string;
    userAgent: string;
    ipAddress: string;
    expiresAt: Date;
  }): Promise<SessionRecord>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  listActiveSessionsForUser(userId: string, now: Date): Promise<SessionRecord[]>;
  touchSession(sessionId: string, now: Date): Promise<void>;
  rotateSessionToken(
    sessionId: string,
    newTokenHash: string,
    newCsrfToken: string,
    newExpiresAt: Date,
    now: Date
  ): Promise<SessionRecord | null>;
  revokeSession(sessionId: string, userId: string, now: Date): Promise<boolean>;
  revokeOtherSessions(userId: string, keepSessionId: string, now: Date): Promise<number>;
  revokeAllSessionsForUser(userId: string, now: Date): Promise<number>;

  // Verification & Reset Tokens
  createEmailVerificationToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TokenRecord>;
  consumeEmailVerificationToken(tokenHash: string, now: Date): Promise<TokenRecord | null>;
  createPasswordResetToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<TokenRecord>;
  consumePasswordResetToken(tokenHash: string, now: Date): Promise<TokenRecord | null>;

  // Cloud Saves (strictly owner-scoped)
  listSavesForOwner(ownerId: string): Promise<CloudSaveRecord[]>;
  getSaveForOwner(ownerId: string, slotId: string): Promise<CloudSaveRecord | null>;
  upsertSaveForOwner(input: UpsertSaveInput): Promise<UpsertSaveResult>;
  deleteSaveForOwner(ownerId: string, slotId: string): Promise<boolean>;
  listSaveHistoryForOwner(
    ownerId: string,
    slotId: string
  ): Promise<CloudSaveHistoryEntry[]>;
  getSaveHistoryEntryForOwner(
    ownerId: string,
    slotId: string,
    revision: number
  ): Promise<CloudSaveHistoryEntry | null>;

  // Beta Feedback
  createFeedback(input: Omit<BetaFeedbackRecord, 'createdAt'>): Promise<BetaFeedbackRecord>;
  listRecentFeedback(limit: number): Promise<BetaFeedbackRecord[]>;
}
