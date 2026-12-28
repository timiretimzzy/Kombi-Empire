import {
  MP_QUICK_MESSAGES,
  type MpChallengeKind,
  type MpQuickMessageId,
} from '../multiplayer/mpProtocol';
import type {
  HarareMultiplayerClient,
  InterpolatedRemotePeer,
  MpClientSnapshot,
} from '../multiplayer/mpClient';

/**
 * KE-MP1 — Compact Driving-Mode Live Multiplayer HUD & Social Drawer
 * ------------------------------------------------------------------
 * Clean, uncluttered KE-VD1 multiplayer UI (0 SVG, desktop & mobile 390x844).
 * Provides:
 *   - Compact Live status pill (`LIVE · N online · M nearby`)
 *   - Pending convoy / friendly challenge invite banner with Accept / Decline
 *   - Collapsible Social Drawer (`[M]` or tap): Nearby Drivers with proximity
 *     actions (Horn, Flash, Wave, Follow, Convoy, Challenge, Profile, Mute, Block),
 *     Quick Greetings, Local/Convoy chat, and Stealth toggle.
 */

export class MultiplayerHud {
  private readonly root: HTMLDivElement;
  private readonly pillBtn: HTMLButtonElement;
  private readonly inviteBanner: HTMLDivElement;
  private readonly drawer: HTMLDivElement;
  private readonly drawerBody: HTMLDivElement;
  private readonly toastEl: HTMLDivElement;
  private drawerOpen = false;
  private chatScope: 'local' | 'convoy' = 'local';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private lastRenderSignature = '';
  private lastInviteSignature = '';

  constructor(
    container: HTMLElement,
    private readonly client: HarareMultiplayerClient,
    private readonly getPlayerPos: () => { x: number; z: number }
  ) {
    this.root = document.createElement('div');
    this.root.className = 'ke-mp-root';
    this.root.style.display = 'none';

    this.pillBtn = document.createElement('button');
    this.pillBtn.type = 'button';
    this.pillBtn.className = 'ke-mp-pill';
    this.pillBtn.dataset.testid = 'mp-status-pill';
    this.pillBtn.textContent = 'LIVE · Connecting…';
    this.pillBtn.addEventListener('click', () => this.toggleDrawer());

    this.inviteBanner = document.createElement('div');
    this.inviteBanner.className = 'ke-mp-invite-banner';
    this.inviteBanner.style.display = 'none';

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'ke-mp-toast';
    this.toastEl.style.display = 'none';

    this.drawer = document.createElement('div');
    this.drawer.className = 'ke-mp-drawer';
    this.drawer.dataset.testid = 'mp-social-drawer';
    this.drawer.style.display = 'none';

    const header = document.createElement('div');
    header.className = 'ke-mp-drawer-header';
    const title = document.createElement('strong');
    title.textContent = 'Harare Live Drivers';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ke-mp-close-btn';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Close Live Drivers');
    closeBtn.addEventListener('click', () => this.setDrawerOpen(false));
    header.append(title, closeBtn);

    this.drawerBody = document.createElement('div');
    this.drawerBody.className = 'ke-mp-drawer-body';
    this.drawer.append(header, this.drawerBody);

    this.root.append(this.pillBtn, this.inviteBanner, this.toastEl, this.drawer);
    container.appendChild(this.root);

    this.client.onVehicleEvent((ev) => {
      const verb =
        ev.type === 'horn'
          ? 'honked nearby!'
          : ev.type === 'flash_lights'
            ? 'flashed headlights!'
            : 'waved at you!';
      this.showToast(`${ev.fromName} ${verb}`);
    });
  }

  public setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'block' : 'none';
    if (!visible) this.setDrawerOpen(false);
  }

  public toggleDrawer(): void {
    this.setDrawerOpen(!this.drawerOpen);
  }

  public setDrawerOpen(open: boolean): void {
    this.drawerOpen = open;
    this.drawer.style.display = open ? 'flex' : 'none';
    this.lastRenderSignature = '';
    if (open) {
      this.render(this.client.getSnapshot(), this.client.getInterpolatedPeers());
    }
  }

  public showToast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.style.display = 'block';
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.style.display = 'none';
    }, 3200);
  }

  public render(snap: MpClientSnapshot, peers: readonly InterpolatedRemotePeer[]): void {
    const pos = this.getPlayerPos();
    const statusDot =
      snap.status === 'connected'
        ? '●'
        : snap.status === 'reconnecting'
          ? '◌'
          : '○';
    const statusLabel =
      snap.status === 'connected'
        ? `${statusDot} LIVE · ${snap.onlineCount} online · ${peers.length} nearby`
        : snap.status === 'reconnecting'
          ? `${statusDot} Reconnecting…`
          : `${statusDot} Offline`;
    this.pillBtn.textContent = statusLabel;
    this.pillBtn.dataset.status = snap.status;

    // Pending invite banner (only rebuild DOM when invite identity changes — never per-frame!)
    const inviteSig = snap.pendingConvoyInvite
      ? `cvy:${snap.pendingConvoyInvite.convoyId}`
      : snap.pendingChallengeInvite
        ? `chl:${snap.pendingChallengeInvite.challengeId}`
        : '';
    if (inviteSig !== this.lastInviteSignature) {
      this.lastInviteSignature = inviteSig;
      if (snap.pendingConvoyInvite) {
        const inv = snap.pendingConvoyInvite;
        this.inviteBanner.style.display = 'flex';
        this.inviteBanner.innerHTML = '';
        const txt = document.createElement('span');
        txt.textContent = `${inv.fromName} invited you to a Convoy`;
        const acc = document.createElement('button');
        acc.type = 'button';
        acc.className = 'ke-mp-btn ke-mp-btn-primary';
        acc.dataset.testid = 'mp-accept-convoy';
        acc.textContent = 'Join';
        acc.onclick = () => this.client.acceptConvoy(inv.convoyId);
        const dec = document.createElement('button');
        dec.type = 'button';
        dec.className = 'ke-mp-btn';
        dec.textContent = 'Decline';
        dec.onclick = () => this.client.declineConvoy(inv.convoyId);
        this.inviteBanner.append(txt, acc, dec);
      } else if (snap.pendingChallengeInvite) {
        const inv = snap.pendingChallengeInvite;
        this.inviteBanner.style.display = 'flex';
        this.inviteBanner.innerHTML = '';
        const txt = document.createElement('span');
        txt.textContent = `${inv.fromName}: Drive to ${inv.destName}?`;
        const acc = document.createElement('button');
        acc.type = 'button';
        acc.className = 'ke-mp-btn ke-mp-btn-primary';
        acc.dataset.testid = 'mp-accept-challenge';
        acc.textContent = 'Accept';
        acc.onclick = () => this.client.acceptChallenge(inv.challengeId);
        const dec = document.createElement('button');
        dec.type = 'button';
        dec.className = 'ke-mp-btn';
        dec.textContent = 'Decline';
        dec.onclick = () => this.client.declineChallenge(inv.challengeId);
        this.inviteBanner.append(txt, acc, dec);
      } else {
        this.inviteBanner.style.display = 'none';
      }
    }

    if (!this.drawerOpen) return;

    const sig = JSON.stringify({
      s: snap.status,
      o: snap.onlineCount,
      p: peers.map((x) => `${x.id}:${Math.round(Math.hypot(x.x - pos.x, x.z - pos.z) / 5)}`),
      c: snap.convoy?.members.length ?? 0,
      ch: snap.challenge?.status ?? '',
      m: snap.chatMessages.length,
      f: snap.followingPlayerId,
      pr: snap.inspectedProfile?.playerId ?? '',
      st: snap.stealthMode,
      sc: this.chatScope,
    });
    if (sig === this.lastRenderSignature) return;
    this.lastRenderSignature = sig;

    this.drawerBody.innerHTML = '';

    // 1. Quick Vehicle Actions Row
    const quickBar = document.createElement('div');
    quickBar.className = 'ke-mp-action-row';
    for (const [label, act] of [
      ['Honk [H]', 'horn'],
      ['Flash [F]', 'flash_lights'],
      ['Wave', 'wave'],
    ] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ke-mp-btn';
      b.textContent = label;
      b.onclick = () => this.client.sendVehicleAction(act);
      quickBar.appendChild(b);
    }
    const stealthBtn = document.createElement('button');
    stealthBtn.type = 'button';
    stealthBtn.className = 'ke-mp-btn';
    stealthBtn.textContent = snap.stealthMode ? 'Stealth: ON' : 'Stealth: OFF';
    stealthBtn.onclick = () => this.client.setStealthMode(!snap.stealthMode);
    quickBar.appendChild(stealthBtn);
    this.drawerBody.appendChild(quickBar);

    // 2. Active Convoy / Challenge Strip
    if (snap.convoy) {
      const box = document.createElement('div');
      box.className = 'ke-mp-card';
      const names = snap.convoy.members.map((m) => (m.isLeader ? `★ ${m.name}` : m.name)).join(', ');
      const info = document.createElement('div');
      info.textContent = `Convoy (${snap.convoy.members.length}): ${names}`;
      const leaveBtn = document.createElement('button');
      leaveBtn.type = 'button';
      leaveBtn.className = 'ke-mp-btn';
      leaveBtn.textContent = 'Leave Convoy';
      leaveBtn.onclick = () => this.client.leaveConvoy();
      box.append(info, leaveBtn);
      this.drawerBody.appendChild(box);
    }

    if (snap.challenge) {
      const box = document.createElement('div');
      box.className = 'ke-mp-card';
      const info = document.createElement('div');
      info.textContent =
        snap.challenge.status === 'completed'
          ? `Challenge Complete! Winner: ${snap.challenge.winnerName ?? 'Team'}`
          : `Friendly Drive -> ${snap.challenge.destName}`;
      box.append(info);
      if (snap.challenge.status === 'active') {
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'ke-mp-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.onclick = () => this.client.cancelChallenge();
        box.append(cancelBtn);
      }
      this.drawerBody.appendChild(box);
    }

    // 3. Nearby Drivers List
    const listTitle = document.createElement('div');
    listTitle.className = 'ke-mp-section-title';
    listTitle.textContent = `Nearby Drivers (${peers.length})`;
    this.drawerBody.appendChild(listTitle);

    if (peers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'ke-mp-empty';
      empty.textContent = 'No other players within 650 m. Drive toward Rezende Rank or Mbare!';
      this.drawerBody.appendChild(empty);
    } else {
      const sorted = peers
        .map((p) => ({ peer: p, dist: Math.round(Math.hypot(p.x - pos.x, p.z - pos.z)) }))
        .sort((a, b) => a.dist - b.dist);

      for (const { peer, dist } of sorted) {
        const card = document.createElement('div');
        card.className = 'ke-mp-card';
        const top = document.createElement('div');
        top.className = 'ke-mp-peer-top';
        const nameEl = document.createElement('strong');
        nameEl.textContent = `${peer.name} (${peer.plate})`;
        const meta = document.createElement('span');
        meta.textContent = `${dist} m · ${peer.model.toUpperCase()}`;
        top.append(nameEl, meta);

        const actions = document.createElement('div');
        actions.className = 'ke-mp-action-row';

        const addBtn = (label: string, onClick: () => void, testId?: string) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ke-mp-btn';
          btn.textContent = label;
          if (testId) btn.dataset.testid = testId;
          btn.onclick = onClick;
          actions.appendChild(btn);
        };

        addBtn('Wave', () => this.client.sendVehicleAction('wave', peer.id));
        addBtn(
          snap.followingPlayerId === peer.id ? 'Unfollow' : 'Follow',
          () => this.client.setFollowingPlayer(snap.followingPlayerId === peer.id ? null : peer.id)
        );
        addBtn('Convoy', () => this.client.inviteToConvoy(peer.id), `mp-convoy-${peer.id}`);
        addBtn('Challenge', () =>
          this.client.proposeChallenge(peer.id, 'drive_together' as MpChallengeKind, 'Mbare Musika', -815, 2120)
        );
        addBtn('Profile', () => this.client.requestProfile(peer.id));
        addBtn(
          snap.mutedIds.includes(peer.id) ? 'Unmute' : 'Mute',
          () =>
            snap.mutedIds.includes(peer.id)
              ? this.client.unmutePlayer(peer.id)
              : this.client.mutePlayer(peer.id)
        );
        addBtn('Block', () => this.client.blockPlayer(peer.id));

        card.append(top, actions);
        this.drawerBody.appendChild(card);
      }
    }

    // Inspected public profile card (zero private account data!)
    if (snap.inspectedProfile) {
      const pr = snap.inspectedProfile;
      const pCard = document.createElement('div');
      pCard.className = 'ke-mp-card';
      pCard.textContent = `Driver: ${pr.displayName} · ${pr.vehicleModel.toUpperCase()} (${pr.plateText}) · ${pr.roadName || pr.district}`;
      this.drawerBody.appendChild(pCard);
    }

    // 4. Quick Greetings & Local/Convoy Chat
    const chatTitle = document.createElement('div');
    chatTitle.className = 'ke-mp-section-title';
    chatTitle.textContent = this.chatScope === 'convoy' ? 'Convoy Chat' : 'Local Chat (180 m)';
    this.drawerBody.appendChild(chatTitle);

    const quickMsgs = document.createElement('div');
    quickMsgs.className = 'ke-mp-action-row';
    for (const q of MP_QUICK_MESSAGES.slice(0, 4)) {
      const qb = document.createElement('button');
      qb.type = 'button';
      qb.className = 'ke-mp-btn';
      qb.textContent = q.text;
      qb.onclick = () => this.client.sendChat(this.chatScope, undefined, q.id as MpQuickMessageId);
      quickMsgs.appendChild(qb);
    }
    this.drawerBody.appendChild(quickMsgs);

    const feed = document.createElement('div');
    feed.className = 'ke-mp-chat-feed';
    for (const msg of snap.chatMessages.slice(-8)) {
      const line = document.createElement('div');
      line.className = 'ke-mp-chat-line';
      line.textContent = `[${msg.scope === 'convoy' ? 'CVY' : 'LOC'}] ${msg.fromName}: ${msg.text}`;
      feed.appendChild(line);
    }
    this.drawerBody.appendChild(feed);

    const form = document.createElement('form');
    form.className = 'ke-mp-chat-form';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 140;
    input.placeholder = 'Message nearby drivers…';
    input.className = 'ke-mp-chat-input';
    const sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.className = 'ke-mp-btn ke-mp-btn-primary';
    sendBtn.textContent = 'Send';
    form.onsubmit = (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) return;
      this.client.sendChat(this.chatScope, val);
      input.value = '';
    };
    form.append(input, sendBtn);
    this.drawerBody.appendChild(form);
  }

  public dispose(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.root.remove();
  }
}
