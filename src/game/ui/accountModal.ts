import type { CloudAccountSnapshot, CloudSyncClient } from '../cloud/cloudSyncClient';
import type { SaveSnapshotV11 } from '../persistence/serializer';

export type AccountModalTab = 'auth' | 'account' | 'sessions' | 'feedback';

export interface AccountModalCallbacks {
  getLocalSnapshot: () => SaveSnapshotV11;
  hasMeaningfulLocalProgress: () => boolean;
  onApplyCloudSnapshot: (snapshot: SaveSnapshotV11) => Promise<void>;
  onSyncNow: (forceTakeover?: boolean) => Promise<void>;
  onShowToast: (message: string) => void;
  getFeedbackContext: () => Record<string, unknown>;
  getDiagnosticSnapshot?: () => Record<string, unknown>;
}

function esc(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export class AccountModal {
  private readonly backdrop: HTMLDivElement;
  private readonly client: CloudSyncClient;
  private readonly callbacks: AccountModalCallbacks;
  private isOpen = false;
  private authMode: 'login' | 'register' | 'forgot' | 'reset' = 'login';
  private signedInTab: 'overview' | 'sessions' | 'security' | 'feedback' = 'overview';
  private guestTab: 'auth' | 'feedback' = 'auth';
  private bannerMessage: { tone: 'ok' | 'err' | 'info'; text: string } | null = null;
  private busy = false;

  constructor(
    root: HTMLElement,
    client: CloudSyncClient,
    callbacks: AccountModalCallbacks
  ) {
    this.client = client;
    this.callbacks = callbacks;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'ke-account-backdrop hidden';
    this.backdrop.setAttribute('data-testid', 'account-modal');
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
    root.appendChild(this.backdrop);

    this.client.subscribe(() => {
      if (this.isOpen) this.render();
    });
  }

  open(initialTab?: 'account' | 'feedback' | 'register' | 'login' | 'reset'): void {
    this.isOpen = true;
    this.bannerMessage = null;
    if (initialTab === 'feedback') {
      this.signedInTab = 'feedback';
      this.guestTab = 'feedback';
    } else if (initialTab === 'register') {
      this.guestTab = 'auth';
      this.authMode = 'register';
    } else if (initialTab === 'login') {
      this.guestTab = 'auth';
      this.authMode = 'login';
    } else if (initialTab === 'reset') {
      this.guestTab = 'auth';
      this.authMode = 'reset';
    } else {
      this.signedInTab = 'overview';
      this.guestTab = 'auth';
    }
    this.backdrop.classList.remove('hidden');
    this.render();
  }

  close(): void {
    this.isOpen = false;
    this.backdrop.classList.add('hidden');
  }

  isVisible(): boolean {
    return this.isOpen;
  }

  private setBanner(tone: 'ok' | 'err' | 'info', text: string): void {
    this.bannerMessage = { tone, text };
    this.render();
  }

  private render(): void {
    const snap = this.client.getState();
    const bannerHtml = this.bannerMessage
      ? `<div class="ke-acct-banner ke-acct-banner--${this.bannerMessage.tone}" data-testid="account-banner">${esc(this.bannerMessage.text)}</div>`
      : '';

    const conflictHtml = snap.conflict ? this.renderConflictCard(snap) : '';

    const bodyHtml = snap.authenticated
      ? this.renderSignedInBody(snap, conflictHtml)
      : this.renderGuestBody(snap);

    this.backdrop.innerHTML = `
      <div class="ke-acct-dialog" role="dialog" aria-modal="true" aria-label="Kombi Empire Operator Account">
        <div class="ke-acct-header">
          <div>
            <div class="ke-acct-kicker">HARARE OPERATOR PASSBOOK · CLOUD DISPATCH</div>
            <h2 class="ke-acct-title">${snap.authenticated ? esc(snap.user?.displayName ?? 'Operator Account') : 'Sign In & Cloud Saves'}</h2>
          </div>
          <button class="ke-acct-close" data-action="close" data-testid="btn-close-account" aria-label="Close">×</button>
        </div>
        ${bannerHtml}
        <div class="ke-acct-body">
          ${bodyHtml}
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private renderConflictCard(snap: CloudAccountSnapshot): string {
    const c = snap.conflict;
    if (!c) return '';
    return `
      <div class="ke-acct-conflict" data-testid="cloud-conflict-card">
        <div class="ke-acct-conflict-title">Cloud Sync Conflict Detected</div>
        <p class="ke-acct-copy">${esc(c.message)}</p>
        <div class="ke-acct-compare">
          <div class="ke-acct-compare-col">
            <div class="ke-acct-label">THIS DEVICE (LOCAL)</div>
            <div><strong>${esc(c.localSnapshot.company.name)}</strong></div>
            <div>Day ${c.localSnapshot.clock.day} · US$${Math.round(c.localSnapshot.company.finances.cash).toLocaleString()} · ${c.localSnapshot.fleet.length} kombis</div>
          </div>
          <div class="ke-acct-compare-col">
            <div class="ke-acct-label">CLOUD SERVER (REV ${c.serverSave.revision})</div>
            <div><strong>${esc(c.serverSave.companyName)}</strong></div>
            <div>Day ${c.serverSave.gameDay} · US$${Math.round(c.serverSave.cash).toLocaleString()} · ${c.serverSave.fleetCount} kombis</div>
          </div>
        </div>
        <div class="ke-acct-actions">
          <button class="ke-btn-primary" data-action="conflict-takeover" data-testid="btn-conflict-takeover">Take Over & Save Local</button>
          <button class="ke-btn-secondary" data-action="conflict-load-cloud" data-testid="btn-conflict-load-cloud">Load Cloud Empire</button>
          <button class="ke-btn-ghost" data-action="conflict-readonly" data-testid="btn-conflict-readonly">Continue Read-Only</button>
        </div>
      </div>
    `;
  }

  private renderGuestBody(snap: CloudAccountSnapshot): string {
    const hasLocal = this.callbacks.hasMeaningfulLocalProgress();
    const tabs = `
      <div class="ke-acct-tabs">
        <button class="ke-acct-tab ${this.guestTab === 'auth' ? 'active' : ''}" data-guest-tab="auth">Account & Cloud Save</button>
        <button class="ke-acct-tab ${this.guestTab === 'feedback' ? 'active' : ''}" data-guest-tab="feedback" data-testid="tab-account-feedback">Beta Feedback</button>
      </div>
    `;
    if (this.guestTab === 'feedback') {
      return `${tabs}${this.renderFeedbackForm()}`;
    }

    const migrationNote = hasLocal
      ? `<div class="ke-acct-callout"><strong>Guest Empire Detected:</strong> Your local Harare progress will automatically upload to your account after you register or sign in — nothing is lost.</div>`
      : `<div class="ke-acct-callout">Play offline as a Guest anytime, or create a free self-hosted account to continue your Harare empire seamlessly between phone and desktop.</div>`;

    const modeSwitcher = `
      <div class="ke-acct-subtabs">
        <button class="ke-subtab ${this.authMode === 'login' ? 'active' : ''}" data-auth-mode="login" data-testid="auth-mode-login">Sign In</button>
        <button class="ke-subtab ${this.authMode === 'register' ? 'active' : ''}" data-auth-mode="register" data-testid="auth-mode-register">Create Account</button>
        <button class="ke-subtab ${this.authMode === 'forgot' || this.authMode === 'reset' ? 'active' : ''}" data-auth-mode="forgot" data-testid="auth-mode-forgot">Reset Password</button>
      </div>
    `;

    if (this.authMode === 'register') {
      return `
        ${tabs}
        ${migrationNote}
        ${modeSwitcher}
        <form class="ke-acct-form" data-form="register">
          <label class="ke-field"><span>Operator Name</span><input name="displayName" type="text" placeholder="e.g. Tatenda M." maxlength="48" data-testid="input-reg-name" /></label>
          <label class="ke-field"><span>Email Address</span><input name="email" type="email" required autocomplete="email" placeholder="operator@harare.co.zw" data-testid="input-reg-email" /></label>
          <label class="ke-field"><span>Password (8+ chars, letter & number)</span><input name="password" type="password" required minlength="8" autocomplete="new-password" data-testid="input-reg-password" /></label>
          <button type="submit" class="ke-btn-primary" ${this.busy ? 'disabled' : ''} data-testid="btn-submit-register">Create Account & Sync Empire</button>
        </form>
      `;
    }

    if (this.authMode === 'forgot') {
      return `
        ${tabs}
        ${modeSwitcher}
        <form class="ke-acct-form" data-form="forgot">
          <p class="ke-acct-copy">Enter your email address to receive a password reset code.</p>
          <label class="ke-field"><span>Email Address</span><input name="email" type="email" required data-testid="input-forgot-email" /></label>
          <button type="submit" class="ke-btn-primary" ${this.busy ? 'disabled' : ''} data-testid="btn-submit-forgot">Send Reset Code</button>
          <button type="button" class="ke-btn-ghost" data-auth-mode="reset">I already have a reset code →</button>
        </form>
      `;
    }

    if (this.authMode === 'reset') {
      return `
        ${tabs}
        ${modeSwitcher}
        <form class="ke-acct-form" data-form="reset">
          <label class="ke-field"><span>Reset Code</span><input name="token" type="text" required value="${esc(snap.devResetToken ?? '')}" data-testid="input-reset-token" /></label>
          <label class="ke-field"><span>New Password</span><input name="newPassword" type="password" required minlength="8" data-testid="input-reset-password" /></label>
          <button type="submit" class="ke-btn-primary" ${this.busy ? 'disabled' : ''} data-testid="btn-submit-reset">Update Password</button>
        </form>
      `;
    }

    return `
      ${tabs}
      ${migrationNote}
      ${modeSwitcher}
      <form class="ke-acct-form" data-form="login">
        <label class="ke-field"><span>Email Address</span><input name="email" type="email" required autocomplete="email" data-testid="input-login-email" /></label>
        <label class="ke-field"><span>Password</span><input name="password" type="password" required autocomplete="current-password" data-testid="input-login-password" /></label>
        <button type="submit" class="ke-btn-primary" ${this.busy ? 'disabled' : ''} data-testid="btn-submit-login">Sign In to Harare Cloud</button>
      </form>
    `;
  }

  private renderSignedInBody(snap: CloudAccountSnapshot, conflictHtml: string): string {
    const user = snap.user!;
    const tabs = `
      <div class="ke-acct-tabs">
        <button class="ke-acct-tab ${this.signedInTab === 'overview' ? 'active' : ''}" data-signed-tab="overview">Cloud Saves</button>
        <button class="ke-acct-tab ${this.signedInTab === 'sessions' ? 'active' : ''}" data-signed-tab="sessions" data-testid="tab-account-sessions">Devices (${snap.sessions.length})</button>
        <button class="ke-acct-tab ${this.signedInTab === 'security' ? 'active' : ''}" data-signed-tab="security" data-testid="tab-account-security">Security</button>
        <button class="ke-acct-tab ${this.signedInTab === 'feedback' ? 'active' : ''}" data-signed-tab="feedback" data-testid="tab-account-feedback">Feedback</button>
      </div>
    `;

    if (this.signedInTab === 'feedback') {
      return `${tabs}${this.renderFeedbackForm()}`;
    }

    if (this.signedInTab === 'sessions') {
      const list = snap.sessions
        .map(
          (s) => `
          <div class="ke-acct-row" data-testid="session-row-${esc(s.id)}">
            <div>
              <strong>${esc(s.deviceLabel)}</strong> ${s.isCurrent ? '<span class="ke-pill-ok">THIS DEVICE</span>' : ''}
              <div class="ke-acct-meta">Last active: ${esc(new Date(s.lastActiveAt).toLocaleString())}</div>
            </div>
            ${
              s.isCurrent
                ? ''
                : `<button class="ke-btn-ghost" data-revoke-session="${esc(s.id)}">Revoke</button>`
            }
          </div>
        `
        )
        .join('');
      return `
        ${tabs}
        <p class="ke-acct-copy">You can stay signed in across unlimited phones, tablets, and desktops. Active cloud writes use safe revision locking so devices never overwrite each other.</p>
        <div class="ke-acct-list">${list || '<div class="ke-acct-meta">No other sessions found.</div>'}</div>
        <div class="ke-acct-actions">
          <button class="ke-btn-secondary" data-action="revoke-others" data-testid="btn-revoke-others">Sign Out All Other Devices</button>
        </div>
      `;
    }

    if (this.signedInTab === 'security') {
      return `
        ${tabs}
        <div class="ke-acct-status-card">
          <div><strong>${esc(user.email)}</strong></div>
          <div class="ke-acct-meta">Verification: ${user.emailVerified ? '<span class="ke-pill-ok">Verified</span>' : '<span class="ke-pill-warn">Unverified</span>'}</div>
        </div>
        ${
          !user.emailVerified
            ? `
          <form class="ke-acct-form" data-form="verify-email">
            <label class="ke-field"><span>Email Verification Code</span><input name="token" type="text" required value="${esc(snap.devVerificationToken ?? '')}" data-testid="input-verify-token" /></label>
            <div class="ke-acct-actions">
              <button type="submit" class="ke-btn-primary" data-testid="btn-submit-verify">Verify Email</button>
              <button type="button" class="ke-btn-ghost" data-action="resend-verify">Resend Email</button>
            </div>
          </form>
        `
            : ''
        }
        <form class="ke-acct-form" data-form="change-password">
          <div class="ke-acct-label">CHANGE PASSWORD</div>
          <label class="ke-field"><span>Current Password</span><input name="currentPassword" type="password" required data-testid="input-cur-pw" /></label>
          <label class="ke-field"><span>New Password</span><input name="newPassword" type="password" required minlength="8" data-testid="input-new-pw" /></label>
          <button type="submit" class="ke-btn-secondary" data-testid="btn-submit-change-pw">Update Password</button>
        </form>
        <form class="ke-acct-form" data-form="delete-account" style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(31,41,55,0.16);">
          <div class="ke-acct-label" style="color:#991b1b;">DELETE ACCOUNT &amp; CLOUD DATA</div>
          <p class="ke-acct-copy">Permanently removes your cloud saves, active sessions, and account credentials. Local browser saves stay untouched unless cleared.</p>
          <label class="ke-field"><span>Confirm Password</span><input name="password" type="password" required data-testid="input-delete-acct-pw" /></label>
          <button type="submit" class="ke-btn-ghost" style="border-color:#b91c1c;color:#991b1b;" data-testid="btn-delete-account">Permanently Delete Account</button>
        </form>
      `;
    }

    const savesHtml =
      snap.cloudSaves.length === 0
        ? `<div class="ke-acct-meta">No cloud saves uploaded yet. Click <strong>Sync Empire to Cloud</strong> below to back up your current Harare empire.</div>`
        : snap.cloudSaves
            .map(
              (s) => `
          <div class="ke-acct-row" data-testid="cloud-save-row-${esc(s.slotId)}">
            <div>
              <strong>${esc(s.companyName)}</strong> <span class="ke-pill-neutral">${esc(s.slotId)} · Rev ${s.revision}</span>
              <div class="ke-acct-meta">Day ${s.gameDay} · US$${Math.round(s.cash).toLocaleString()} · ${s.fleetCount} kombis · Schema V${s.schemaVersion}</div>
            </div>
            <div class="ke-acct-row-btns">
              <button class="ke-btn-secondary" data-load-cloud-slot="${esc(s.slotId)}" data-testid="btn-load-cloud-${esc(s.slotId)}">Load</button>
            </div>
          </div>
        `
            )
            .join('');

    return `
      ${tabs}
      ${conflictHtml}
      <div class="ke-acct-status-card">
        <div>
          <div class="ke-acct-label">SIGNED IN OPERATOR</div>
          <strong>${esc(user.email)}</strong>
          ${user.emailVerified ? '<span class="ke-pill-ok">Verified</span>' : '<span class="ke-pill-warn">Unverified</span>'}
        </div>
        <div class="ke-acct-sync-badge" data-testid="account-sync-status">${esc(snap.statusLabel)}</div>
      </div>
      <div class="ke-acct-actions">
        <button class="ke-btn-primary" data-action="sync-now" ${this.busy ? 'disabled' : ''} data-testid="btn-cloud-sync-now">Sync Empire to Cloud</button>
        <button class="ke-btn-ghost" data-action="logout" data-testid="btn-account-logout">Sign Out</button>
      </div>
      <div class="ke-acct-label" style="margin-top:14px;">YOUR HARARE CLOUD SAVES</div>
      <div class="ke-acct-list">${savesHtml}</div>
    `;
  }

  private renderFeedbackForm(): string {
    return `
      <form class="ke-acct-form" data-form="feedback">
        <p class="ke-acct-copy">Report a bug, balance issue, Harare authenticity note, or mobile layout quirk directly to the Closed Beta team.</p>
        <label class="ke-field">
          <span>Category</span>
          <select name="category" data-testid="select-feedback-category">
            <option value="bug">Bug Report</option>
            <option value="balance">Economy &amp; Gameplay Balance</option>
            <option value="ui_mobile">UI &amp; Mobile Experience</option>
            <option value="authenticity">Zimbabwean Authenticity &amp; Ideas</option>
            <option value="suggestion">General Suggestion</option>
          </select>
        </label>
        <label class="ke-field">
          <span>What happened &amp; what were you doing?</span>
          <textarea name="message" rows="3" required minlength="5" maxlength="1600" placeholder="Describe what happened, which screen/mode you were in, and what you expected..." data-testid="input-feedback-message"></textarea>
        </label>
        <label class="ke-field">
          <span>Expected vs Actual (optional)</span>
          <input name="expectedActual" type="text" maxlength="320" placeholder="e.g. Expected route fare to save; stayed at $1.00" data-testid="input-feedback-expected" />
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <label class="ke-field">
            <span>Reproducible?</span>
            <select name="reproducible" data-testid="select-feedback-repro">
              <option value="unsure">Not sure</option>
              <option value="yes">Yes, happens again</option>
              <option value="no">Happened once</option>
            </select>
          </label>
          <label class="ke-field">
            <span>Progress Lost?</span>
            <select name="progressLost" data-testid="select-feedback-progress-lost">
              <option value="no">No progress lost</option>
              <option value="yes">Yes, progress affected</option>
            </select>
          </label>
        </div>
        <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.4;color:#2c3440;cursor:pointer;">
          <input type="checkbox" name="attachDiagnostics" value="1" style="margin-top:2px;" data-testid="checkbox-feedback-diagnostics" />
          <span>Attach anonymized diagnostic snapshot (graphics preset, schema V12, chapter — zero PII)</span>
        </label>
        <button type="submit" class="ke-btn-primary" ${this.busy ? 'disabled' : ''} data-testid="btn-submit-feedback">Submit Closed Beta Report</button>
      </form>
    `;
  }

  private bindEvents(): void {
    this.backdrop.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close());

    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-guest-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.guestTab = btn.dataset.guestTab === 'feedback' ? 'feedback' : 'auth';
        this.bannerMessage = null;
        this.render();
      });
    });

    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-signed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.signedTab;
        if (t === 'overview' || t === 'sessions' || t === 'security' || t === 'feedback') {
          this.signedInTab = t;
          this.bannerMessage = null;
          if (t === 'sessions') void this.client.refreshSessions();
          this.render();
        }
      });
    });

    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.authMode;
        if (m === 'login' || m === 'register' || m === 'forgot' || m === 'reset') {
          this.authMode = m;
          this.bannerMessage = null;
          this.render();
        }
      });
    });

    this.backdrop.querySelector('[data-action="sync-now"]')?.addEventListener('click', async () => {
      this.busy = true;
      this.render();
      await this.callbacks.onSyncNow(false);
      this.busy = false;
      this.render();
    });

    this.backdrop.querySelector('[data-action="logout"]')?.addEventListener('click', async () => {
      await this.client.logout();
      this.callbacks.onShowToast('Signed out. Local guest progress remains intact.');
      this.render();
    });

    this.backdrop.querySelector('[data-action="revoke-others"]')?.addEventListener('click', async () => {
      const res = await this.client.revokeOtherSessions();
      if (res.ok) this.setBanner('ok', `Signed out ${res.revokedCount} other device session(s).`);
      else this.setBanner('err', res.error);
    });

    this.backdrop.querySelector('[data-action="resend-verify"]')?.addEventListener('click', async () => {
      const res = await this.client.resendVerification();
      if (res.ok) this.setBanner('ok', res.message);
      else this.setBanner('err', res.error);
    });

    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-revoke-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = btn.dataset.revokeSession;
        if (!sid) return;
        const res = await this.client.revokeSession(sid);
        if (res.ok) this.setBanner('ok', 'Device session revoked.');
        else this.setBanner('err', res.error);
      });
    });

    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-load-cloud-slot]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const slotId = btn.dataset.loadCloudSlot;
        if (!slotId) return;
        const res = await this.client.downloadCloudSave(slotId);
        if (res.ok) {
          await this.callbacks.onApplyCloudSnapshot(res.snapshot);
          this.setBanner('ok', `Loaded "${res.save.companyName}" (Day ${res.save.gameDay}, Rev ${res.save.revision}).`);
        } else {
          this.setBanner('err', res.error);
        }
      });
    });

    this.backdrop.querySelector('[data-action="conflict-takeover"]')?.addEventListener('click', async () => {
      await this.callbacks.onSyncNow(true);
      this.setBanner('ok', 'Took over cloud write session and uploaded local empire.');
    });

    this.backdrop.querySelector('[data-action="conflict-load-cloud"]')?.addEventListener('click', async () => {
      const c = this.client.getState().conflict;
      if (!c) return;
      const res = await this.client.downloadCloudSave(c.slotId);
      if (res.ok) {
        await this.callbacks.onApplyCloudSnapshot(res.snapshot);
        this.setBanner('ok', `Restored cloud empire (Rev ${res.save.revision}).`);
      }
    });

    this.backdrop.querySelector('[data-action="conflict-readonly"]')?.addEventListener('click', () => {
      this.client.clearConflict();
      this.client.setReadOnlyMode(true);
      this.setBanner('info', 'Read-only preview enabled. Cloud saves are paused until you take over.');
    });

    // Forms
    this.backdrop.querySelector<HTMLFormElement>('form[data-form="register"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      this.busy = true;
      this.render();
      const res = await this.client.register({
        displayName: String(fd.get('displayName') ?? ''),
        email: String(fd.get('email') ?? ''),
        password: String(fd.get('password') ?? ''),
      });
      this.busy = false;
      if (!res.ok) {
        this.setBanner('err', res.error);
        return;
      }
      // Migrate local guest empire automatically on fresh registration
      await this.callbacks.onSyncNow(false);
      this.setBanner('ok', 'Account created and your Harare empire is now synced to the cloud!');
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="login"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      this.busy = true;
      this.render();
      const res = await this.client.login({
        email: String(fd.get('email') ?? ''),
        password: String(fd.get('password') ?? ''),
      });
      this.busy = false;
      if (!res.ok) {
        this.setBanner('err', res.error);
        return;
      }
      // Auto-load cloud autosave if present and no conflicting guest work, otherwise surface clear choice
      const cloudSaves = this.client.getState().cloudSaves;
      const cloudAuto = cloudSaves.find((s) => s.slotId === 'autosave') ?? cloudSaves[0];
      if (cloudAuto) {
        const downloaded = await this.client.downloadCloudSave(cloudAuto.slotId);
        if (downloaded.ok) {
          await this.callbacks.onApplyCloudSnapshot(downloaded.snapshot);
          this.setBanner('ok', `Welcome back! Restored "${downloaded.save.companyName}" (Day ${downloaded.save.gameDay}).`);
          return;
        }
      } else if (this.callbacks.hasMeaningfulLocalProgress()) {
        await this.callbacks.onSyncNow(false);
        this.setBanner('ok', 'Signed in and uploaded your local guest empire to the cloud!');
        return;
      }
      this.setBanner('ok', 'Signed in to Kombi Empire Harare Cloud!');
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="forgot"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      const res = await this.client.requestPasswordReset(String(fd.get('email') ?? ''));
      if (res.ok) {
        this.authMode = 'reset';
        this.setBanner('ok', res.message);
      } else {
        this.setBanner('err', res.error);
      }
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="reset"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      const res = await this.client.resetPassword(
        String(fd.get('token') ?? ''),
        String(fd.get('newPassword') ?? '')
      );
      if (res.ok) {
        this.authMode = 'login';
        this.setBanner('ok', res.message);
      } else {
        this.setBanner('err', res.error);
      }
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="verify-email"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      const res = await this.client.verifyEmail(String(fd.get('token') ?? ''));
      if (res.ok) this.setBanner('ok', res.message);
      else this.setBanner('err', res.error);
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="change-password"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      const res = await this.client.changePassword(
        String(fd.get('currentPassword') ?? ''),
        String(fd.get('newPassword') ?? '')
      );
      if (res.ok) this.setBanner('ok', res.message);
      else this.setBanner('err', res.error);
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="delete-account"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      const pw = String(fd.get('password') ?? '');
      this.busy = true;
      this.render();
      const res = await this.client.deleteAccount(pw);
      this.busy = false;
      if (res.ok) {
        this.callbacks.onShowToast(res.message);
        this.setBanner('ok', res.message);
      } else {
        this.setBanner('err', res.error);
      }
    });

    this.backdrop.querySelector<HTMLFormElement>('form[data-form="feedback"]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget as HTMLFormElement);
      const cat = String(fd.get('category') ?? 'bug') as
        | 'bug'
        | 'balance'
        | 'ui_mobile'
        | 'authenticity'
        | 'suggestion';
      const msg = String(fd.get('message') ?? '').trim();
      const expectedActual = String(fd.get('expectedActual') ?? '').trim();
      const reproducible = String(fd.get('reproducible') ?? 'unsure');
      const progressLost = String(fd.get('progressLost') ?? 'no') === 'yes';
      const attachDiag = fd.get('attachDiagnostics') === '1';
      const formattedMessage = expectedActual
        ? `${msg}\n[Expected vs Actual]: ${expectedActual}`
        : msg;

      const baseContext = this.callbacks.getFeedbackContext();
      const context: Record<string, unknown> = {
        ...baseContext,
        reproducible,
        progressLost,
        ...(attachDiag && this.callbacks.getDiagnosticSnapshot
          ? { diagnosticSnapshot: this.callbacks.getDiagnosticSnapshot() }
          : {}),
      };

      const res = await this.client.submitBetaFeedback({
        category: cat,
        message: formattedMessage.slice(0, 2000),
        gameVersion: '0.9.0-rc.3',
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        context,
      });
      if (res.ok) {
        this.setBanner('ok', res.message);
      } else {
        this.setBanner('err', res.error);
      }
    });
  }
}
