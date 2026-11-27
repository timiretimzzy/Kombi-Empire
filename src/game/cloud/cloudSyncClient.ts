import { deserializeSnapshot, type SaveSnapshotV11 } from '../persistence/serializer';

export type CloudSyncState =
  | 'guest_local'
  | 'offline'
  | 'syncing'
  | 'synced'
  | 'pending_sync'
  | 'conflict'
  | 'read_only';

export interface CloudUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  accountStatus: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface ActiveDeviceSession {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface CloudSaveMeta {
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

export interface CloudConflictInfo {
  slotId: string;
  reason: 'revision_mismatch' | 'writer_lock';
  message: string;
  localSnapshot: SaveSnapshotV11;
  serverSave: CloudSaveMeta;
  serverSnapshot: SaveSnapshotV11;
}

export interface CloudAccountSnapshot {
  backendReachable: boolean;
  authenticated: boolean;
  user: CloudUser | null;
  sessionId: string | null;
  syncState: CloudSyncState;
  statusLabel: string;
  lastSyncedAtIso: string | null;
  cloudSaves: CloudSaveMeta[];
  sessions: ActiveDeviceSession[];
  conflict: CloudConflictInfo | null;
  readOnlyMode: boolean;
  pendingGuestMigration: boolean;
  devVerificationToken: string | null;
  devResetToken: string | null;
}

export type CloudActionResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; error: string; status?: number };

/**
 * Self-hosted Kombi Empire account & cloud-save client.
 * Security invariant: Session tokens stay strictly inside HttpOnly server cookies;
 * CSRF tokens live only in ephemeral memory (never written to localStorage).
 */
export class CloudSyncClient {
  private readonly apiBase: string;
  private csrfToken: string | null = null;
  private revisionsBySlot = new Map<string, number>();
  private state: CloudAccountSnapshot = {
    backendReachable: false,
    authenticated: false,
    user: null,
    sessionId: null,
    syncState: 'guest_local',
    statusLabel: 'Guest · Saved locally',
    lastSyncedAtIso: null,
    cloudSaves: [],
    sessions: [],
    conflict: null,
    readOnlyMode: false,
    pendingGuestMigration: false,
    devVerificationToken: null,
    devResetToken: null,
  };

  private listeners = new Set<(snap: CloudAccountSnapshot) => void>();

  constructor(apiBase: string = '') {
    this.apiBase = apiBase.replace(/\/+$/, '');
  }

  subscribe(listener: (snap: CloudAccountSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState(): CloudAccountSnapshot {
    return {
      ...this.state,
      cloudSaves: [...this.state.cloudSaves],
      sessions: [...this.state.sessions],
    };
  }

  private emit(): void {
    const snap = this.getState();
    for (const l of this.listeners) l(snap);
  }

  setPendingGuestMigration(pending: boolean): void {
    this.state.pendingGuestMigration = pending;
    this.emit();
  }

  setReadOnlyMode(readOnly: boolean): void {
    this.state.readOnlyMode = readOnly;
    if (readOnly) {
      this.state.syncState = 'read_only';
      this.state.statusLabel = 'Read-only preview · Other device active';
    } else if (this.state.authenticated) {
      this.state.syncState = 'synced';
      this.state.statusLabel = 'Cloud save ready';
    }
    this.emit();
  }

  clearConflict(): void {
    this.state.conflict = null;
    if (this.state.authenticated && !this.state.readOnlyMode) {
      this.state.syncState = 'synced';
      this.state.statusLabel = 'Cloud save synced';
    }
    this.emit();
  }

  private async requestJson(
    path: string,
    init: RequestInit = {}
  ): Promise<{ ok: boolean; status: number; data: Record<string, unknown>; networkError?: boolean }> {
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> | undefined),
    };
    if (init.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const method = (init.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD' && this.csrfToken) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }

    try {
      const res = await fetch(`${this.apiBase}${path}`, {
        ...init,
        method,
        headers,
        credentials: 'include',
      });
      let data: Record<string, unknown> = {};
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        data = {};
      }
      this.state.backendReachable = true;
      return { ok: res.ok, status: res.status, data };
    } catch {
      this.state.backendReachable = false;
      if (this.state.authenticated) {
        this.state.syncState = 'offline';
        this.state.statusLabel = 'Offline · Progress kept locally';
      }
      this.emit();
      return {
        ok: false,
        status: 0,
        data: { error: 'Cloud server unreachable. Progress remains saved locally.' },
        networkError: true,
      };
    }
  }

  async initialize(): Promise<CloudAccountSnapshot> {
    const res = await this.requestJson('/api/auth/me');
    if (res.networkError || !res.ok) {
      this.state.authenticated = false;
      this.state.user = null;
      this.state.sessionId = null;
      this.state.syncState = res.networkError ? 'guest_local' : 'guest_local';
      this.state.statusLabel = 'Guest · Saved locally';
      this.emit();
      return this.getState();
    }

    const authenticated = Boolean(res.data.authenticated);
    if (!authenticated || !res.data.user) {
      this.csrfToken = null;
      this.state.authenticated = false;
      this.state.user = null;
      this.state.sessionId = null;
      this.state.cloudSaves = [];
      this.state.sessions = [];
      this.state.syncState = 'guest_local';
      this.state.statusLabel = 'Guest · Saved locally';
      this.emit();
      return this.getState();
    }

    this.csrfToken = typeof res.data.csrfToken === 'string' ? res.data.csrfToken : null;
    this.state.authenticated = true;
    this.state.user = res.data.user as CloudUser;
    this.state.sessionId = typeof res.data.sessionId === 'string' ? res.data.sessionId : null;
    this.state.syncState = 'synced';
    this.state.statusLabel = `Signed in · ${this.state.user.displayName}`;
    await this.refreshCloudSaves();
    await this.refreshSessions();
    this.emit();
    return this.getState();
  }

  async register(params: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<CloudActionResponse<{ user: CloudUser }>> {
    const res = await this.requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Registration failed.'), status: res.status };
    }
    this.csrfToken = typeof res.data.csrfToken === 'string' ? res.data.csrfToken : null;
    this.state.authenticated = true;
    this.state.user = res.data.user as CloudUser;
    this.state.sessionId = typeof res.data.sessionId === 'string' ? res.data.sessionId : null;
    this.state.devVerificationToken =
      typeof res.data.devVerificationToken === 'string' ? res.data.devVerificationToken : null;
    this.state.syncState = 'synced';
    this.state.statusLabel = 'Account created · Cloud sync active';
    await this.refreshCloudSaves();
    await this.refreshSessions();
    this.emit();
    return { ok: true, user: this.state.user };
  }

  async login(params: {
    email: string;
    password: string;
  }): Promise<CloudActionResponse<{ user: CloudUser }>> {
    const res = await this.requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Sign-in failed.'), status: res.status };
    }
    this.csrfToken = typeof res.data.csrfToken === 'string' ? res.data.csrfToken : null;
    this.state.authenticated = true;
    this.state.user = res.data.user as CloudUser;
    this.state.sessionId = typeof res.data.sessionId === 'string' ? res.data.sessionId : null;
    this.state.readOnlyMode = false;
    this.state.conflict = null;
    this.state.syncState = 'synced';
    this.state.statusLabel = `Signed in · ${this.state.user.displayName}`;
    await this.refreshCloudSaves();
    await this.refreshSessions();
    this.emit();
    return { ok: true, user: this.state.user };
  }

  async logout(): Promise<void> {
    if (this.state.authenticated) {
      await this.requestJson('/api/auth/logout', { method: 'POST' });
    }
    this.csrfToken = null;
    this.revisionsBySlot.clear();
    this.state.authenticated = false;
    this.state.user = null;
    this.state.sessionId = null;
    this.state.cloudSaves = [];
    this.state.sessions = [];
    this.state.conflict = null;
    this.state.readOnlyMode = false;
    this.state.syncState = 'guest_local';
    this.state.statusLabel = 'Signed out · Local guest mode';
    this.emit();
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<CloudActionResponse<{ message: string }>> {
    const res = await this.requestJson('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Could not change password.'), status: res.status };
    }
    if (typeof res.data.csrfToken === 'string') {
      this.csrfToken = res.data.csrfToken;
    }
    await this.refreshSessions();
    return { ok: true, message: String(res.data.message ?? 'Password changed.') };
  }

  async requestPasswordReset(email: string): Promise<CloudActionResponse<{ message: string; devResetToken?: string }>> {
    const res = await this.requestJson('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Unable to request password reset.'), status: res.status };
    }
    const devResetToken =
      typeof res.data.devResetToken === 'string' ? res.data.devResetToken : undefined;
    if (devResetToken) {
      this.state.devResetToken = devResetToken;
      this.emit();
    }
    return {
      ok: true,
      message: String(res.data.message ?? 'Password reset instructions sent.'),
      devResetToken,
    };
  }

  async resetPassword(token: string, newPassword: string): Promise<CloudActionResponse<{ message: string }>> {
    const res = await this.requestJson('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Unable to reset password.'), status: res.status };
    }
    return { ok: true, message: String(res.data.message ?? 'Password reset complete.') };
  }

  async verifyEmail(token: string): Promise<CloudActionResponse<{ message: string }>> {
    const res = await this.requestJson('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Verification failed.'), status: res.status };
    }
    if (this.state.user) {
      this.state.user = { ...this.state.user, emailVerified: true };
      this.state.devVerificationToken = null;
      this.emit();
    }
    return { ok: true, message: String(res.data.message ?? 'Email verified!') };
  }

  async resendVerification(): Promise<CloudActionResponse<{ message: string }>> {
    const res = await this.requestJson('/api/auth/resend-verification', { method: 'POST' });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Could not resend verification.'), status: res.status };
    }
    if (typeof res.data.devVerificationToken === 'string') {
      this.state.devVerificationToken = res.data.devVerificationToken;
      this.emit();
    }
    return { ok: true, message: String(res.data.message ?? 'Verification email sent.') };
  }

  async refreshSessions(): Promise<ActiveDeviceSession[]> {
    if (!this.state.authenticated) return [];
    const res = await this.requestJson('/api/auth/sessions');
    if (res.ok && Array.isArray(res.data.sessions)) {
      this.state.sessions = res.data.sessions as ActiveDeviceSession[];
      this.emit();
    }
    return this.state.sessions;
  }

  async revokeSession(sessionId: string): Promise<CloudActionResponse> {
    const res = await this.requestJson(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return { ok: false, error: String(res.data.error ?? 'Could not revoke session.') };
    await this.refreshSessions();
    return { ok: true };
  }

  async revokeOtherSessions(): Promise<CloudActionResponse<{ revokedCount: number }>> {
    const res = await this.requestJson('/api/auth/sessions/revoke-others', { method: 'POST' });
    if (!res.ok) return { ok: false, error: String(res.data.error ?? 'Could not revoke sessions.') };
    await this.refreshSessions();
    return { ok: true, revokedCount: Number(res.data.revokedCount ?? 0) };
  }

  async refreshCloudSaves(): Promise<CloudSaveMeta[]> {
    if (!this.state.authenticated) return [];
    const res = await this.requestJson('/api/saves');
    if (res.ok && Array.isArray(res.data.saves)) {
      this.state.cloudSaves = res.data.saves as CloudSaveMeta[];
      for (const s of this.state.cloudSaves) {
        if (!this.revisionsBySlot.has(s.slotId)) {
          this.revisionsBySlot.set(s.slotId, s.revision);
        }
      }
      this.emit();
    }
    return this.state.cloudSaves;
  }

  async downloadCloudSave(
    slotId: string
  ): Promise<CloudActionResponse<{ save: CloudSaveMeta; snapshot: SaveSnapshotV11 }>> {
    if (!this.state.authenticated) {
      return { ok: false, error: 'Sign in to load cloud saves.' };
    }
    const res = await this.requestJson(`/api/saves/${encodeURIComponent(slotId)}`);
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Cloud save not found.'), status: res.status };
    }
    const save = res.data.save as CloudSaveMeta;
    const snapshot = deserializeSnapshot(JSON.stringify(res.data.payload));
    this.revisionsBySlot.set(slotId, save.revision);
    this.state.conflict = null;
    this.state.syncState = 'synced';
    this.state.lastSyncedAtIso = save.updatedAt;
    this.state.statusLabel = `Loaded from cloud (Rev ${save.revision})`;
    this.emit();
    return { ok: true, save, snapshot };
  }

  async uploadCloudSave(
    snapshot: SaveSnapshotV11,
    options: { forceTakeover?: boolean; saveName?: string } = {}
  ): Promise<
    | { ok: true; save: CloudSaveMeta }
    | { ok: false; conflict?: CloudConflictInfo; offline?: boolean; error: string }
  > {
    if (!this.state.authenticated) {
      return { ok: false, error: 'Not signed in.' };
    }
    if (this.state.readOnlyMode && !options.forceTakeover) {
      return { ok: false, error: 'Read-only mode active. Take over the session to save.' };
    }

    this.state.syncState = 'syncing';
    this.state.statusLabel = 'Saving to cloud...';
    this.emit();

    const expectedRevision = this.revisionsBySlot.get(snapshot.slotId) ?? null;
    const res = await this.requestJson(`/api/saves/${encodeURIComponent(snapshot.slotId)}`, {
      method: 'PUT',
      body: JSON.stringify({
        payload: snapshot,
        saveName: options.saveName ?? snapshot.company.name,
        expectedRevision,
        forceTakeover: Boolean(options.forceTakeover),
      }),
    });

    if (res.networkError) {
      this.state.syncState = 'pending_sync';
      this.state.statusLabel = 'Offline · Sync pending';
      this.emit();
      return { ok: false, offline: true, error: 'Offline; save stored locally for sync.' };
    }

    if (res.status === 409 && res.data.conflict) {
      const serverSave = res.data.serverSave as CloudSaveMeta;
      const serverSnapshot = deserializeSnapshot(JSON.stringify(res.data.serverPayload));
      const conflict: CloudConflictInfo = {
        slotId: snapshot.slotId,
        reason: (res.data.reason as 'revision_mismatch' | 'writer_lock') ?? 'revision_mismatch',
        message: String(res.data.error ?? 'Cloud save conflict detected.'),
        localSnapshot: snapshot,
        serverSave,
        serverSnapshot,
      };
      this.state.conflict = conflict;
      this.state.syncState = 'conflict';
      this.state.statusLabel = 'Sync conflict — action needed';
      this.emit();
      return { ok: false, conflict, error: conflict.message };
    }

    if (!res.ok) {
      this.state.syncState = 'pending_sync';
      this.state.statusLabel = 'Cloud save failed · Saved locally';
      this.emit();
      return { ok: false, error: String(res.data.error ?? 'Cloud save failed.') };
    }

    const save = res.data.save as CloudSaveMeta;
    this.revisionsBySlot.set(snapshot.slotId, save.revision);
    this.state.conflict = null;
    this.state.readOnlyMode = false;
    this.state.syncState = 'synced';
    this.state.lastSyncedAtIso = save.updatedAt;
    this.state.statusLabel = `Cloud saved · Rev ${save.revision}`;
    await this.refreshCloudSaves();
    this.emit();
    return { ok: true, save };
  }

  async deleteCloudSave(slotId: string): Promise<CloudActionResponse> {
    if (!this.state.authenticated) return { ok: false, error: 'Not signed in.' };
    const res = await this.requestJson(`/api/saves/${encodeURIComponent(slotId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return { ok: false, error: String(res.data.error ?? 'Could not delete cloud save.') };
    this.revisionsBySlot.delete(slotId);
    await this.refreshCloudSaves();
    return { ok: true };
  }

  async deleteAccount(password: string): Promise<CloudActionResponse<{ message: string }>> {
    if (!this.state.authenticated) return { ok: false, error: 'Not signed in.' };
    const res = await this.requestJson('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      return {
        ok: false,
        error: String(res.data.error ?? 'Could not delete account.'),
        status: res.status,
      };
    }
    this.csrfToken = null;
    this.revisionsBySlot.clear();
    this.state.authenticated = false;
    this.state.user = null;
    this.state.sessionId = null;
    this.state.cloudSaves = [];
    this.state.sessions = [];
    this.state.conflict = null;
    this.state.readOnlyMode = false;
    this.state.syncState = 'guest_local';
    this.state.statusLabel = 'Account deleted · Local guest mode';
    this.emit();
    return { ok: true, message: String(res.data.message ?? 'Account and cloud data deleted.') };
  }

  async submitBetaFeedback(params: {
    category: 'bug' | 'balance' | 'ui_mobile' | 'authenticity' | 'suggestion';
    message: string;
    gameVersion: string;
    viewport: string;
    context: Record<string, unknown>;
  }): Promise<CloudActionResponse<{ feedbackId: string; message: string }>> {
    const res = await this.requestJson('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return { ok: false, error: String(res.data.error ?? 'Unable to send feedback.'), status: res.status };
    }
    return {
      ok: true,
      feedbackId: String(res.data.feedbackId ?? ''),
      message: String(res.data.message ?? 'Feedback submitted!'),
    };
  }
}
