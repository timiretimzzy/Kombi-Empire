import {
  MP_CONSTANTS,
  type MpChallengeKind,
  type MpChallengeState,
  type MpChatMessage,
  type MpChatScope,
  type MpClientToServerMessage,
  type MpConvoyState,
  type MpIndicatorState,
  type MpPeerSnapshot,
  type MpPublicProfile,
  type MpQuickMessageId,
  type MpServerToClientMessage,
  type MpVehicleActionKind,
  type MpVehicleEvent,
  type MpVehicleModel,
} from './mpProtocol';

/**
 * KE-MP1 — Browser Multiplayer WebSocket Client & Snapshot Interpolator
 * ---------------------------------------------------------------------
 * Connects Driving Mode to the authoritative Harare multiplayer server,
 * publishes compact 10 Hz vehicle kinematics, interpolates nearby peers
 * smoothly at 60 FPS (preserving exact 3D flyover/underpass elevation),
 * and manages synchronized vehicle actions, chat, convoys, and challenges.
 */

export type MpConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface InterpolatedRemotePeer {
  readonly id: string;
  readonly name: string;
  readonly model: MpVehicleModel;
  readonly colorHex: string;
  readonly plate: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly headingRad: number;
  readonly speedMs: number;
  readonly pitchRad: number;
  readonly steerRad: number;
  readonly braking: boolean;
  readonly lightsOn: boolean;
  readonly indicator: MpIndicatorState;
  readonly parked: boolean;
  readonly road: string;
  readonly district: string;
  readonly convoyId: string | null;
  readonly honking: boolean;
  readonly flashingLights: boolean;
  readonly waving: boolean;
}

export interface MpClientSnapshot {
  readonly status: MpConnectionStatus;
  readonly playerId: string | null;
  readonly displayName: string;
  readonly onlineCount: number;
  readonly nearbyCount: number;
  readonly rttMs: number | null;
  readonly stealthMode: boolean;
  readonly followingPlayerId: string | null;
  readonly convoy: MpConvoyState | null;
  readonly pendingConvoyInvite: { convoyId: string; fromId: string; fromName: string } | null;
  readonly challenge: MpChallengeState | null;
  readonly pendingChallengeInvite: {
    challengeId: string;
    fromId: string;
    fromName: string;
    kind: MpChallengeKind;
    destName: string;
  } | null;
  readonly chatMessages: readonly MpChatMessage[];
  readonly recentEvents: readonly MpVehicleEvent[];
  readonly inspectedProfile: MpPublicProfile | null;
  readonly mutedIds: readonly string[];
  readonly blockedIds: readonly string[];
  readonly lastError: string | null;
}

interface PeerHistory {
  samples: Array<MpPeerSnapshot & { rxMs: number }>;
  hornUntilMs: number;
  flashUntilMs: number;
  waveUntilMs: number;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function resolveDefaultMultiplayerWsUrl(): string {
  if (typeof window === 'undefined') return 'ws://127.0.0.1:8787/api/ws';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const basePath = window.location.pathname.startsWith('/kombi-empire/')
    ? '/kombi-empire/api/ws'
    : '/api/ws';
  return `${proto}//${window.location.host}${basePath}`;
}

export class HarareMultiplayerClient {
  private ws: WebSocket | null = null;
  private wsUrl: string;
  private status: MpConnectionStatus = 'disconnected';
  private shouldStayConnected = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  private playerId: string | null = null;
  private reconnectToken: string | null = null;
  private displayName = 'Harare Operator';
  private onlineCount = 0;
  private rttMs: number | null = null;
  private stealthMode = false;
  private followingPlayerId: string | null = null;
  private lastSendStateMs = 0;

  private helloPayload: {
    displayName: string;
    vehicleModel: MpVehicleModel;
    colorHex: string;
    plateText: string;
    x: number;
    y: number;
    z: number;
    h: number;
    district: string;
    road: string;
  } | null = null;

  private readonly peerHistory = new Map<string, PeerHistory>();
  private convoy: MpConvoyState | null = null;
  private pendingConvoyInvite: { convoyId: string; fromId: string; fromName: string } | null = null;
  private challenge: MpChallengeState | null = null;
  private pendingChallengeInvite: MpClientSnapshot['pendingChallengeInvite'] = null;
  private readonly chatMessages: MpChatMessage[] = [];
  private readonly recentEvents: MpVehicleEvent[] = [];
  private inspectedProfile: MpPublicProfile | null = null;
  private readonly mutedIds = new Set<string>();
  private readonly blockedIds = new Set<string>();
  private lastError: string | null = null;

  private readonly listeners = new Set<() => void>();
  private onVehicleEventCallback: ((ev: MpVehicleEvent) => void) | null = null;

  constructor(wsUrl?: string) {
    this.wsUrl = wsUrl ?? resolveDefaultMultiplayerWsUrl();
  }

  public setWsUrl(url: string): void {
    this.wsUrl = url;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public onVehicleEvent(cb: (ev: MpVehicleEvent) => void): void {
    this.onVehicleEventCallback = cb;
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public connect(initial: {
    displayName: string;
    vehicleModel: MpVehicleModel;
    colorHex: string;
    plateText: string;
    x: number;
    y: number;
    z: number;
    h: number;
    district?: string;
    road?: string;
  }): void {
    this.helloPayload = {
      displayName: initial.displayName,
      vehicleModel: initial.vehicleModel,
      colorHex: initial.colorHex,
      plateText: initial.plateText,
      x: initial.x,
      y: initial.y,
      z: initial.z,
      h: initial.h,
      district: initial.district ?? 'cbd',
      road: initial.road ?? 'Rezende Street',
    };
    this.displayName = initial.displayName;
    this.shouldStayConnected = true;
    this.openSocket();
  }

  public disconnect(): void {
    this.shouldStayConnected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, 'leave_driving_mode');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.peerHistory.clear();
    this.status = 'disconnected';
    this.onlineCount = 0;
    this.followingPlayerId = null;
    this.notify();
  }

  private openSocket(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.status = this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting';
    this.notify();

    let ws: WebSocket;
    try {
      ws = new WebSocket(this.wsUrl);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      this.lastError = null;
      if (this.helloPayload) {
        this.send({
          type: 'hello',
          displayName: this.helloPayload.displayName,
          vehicleModel: this.helloPayload.vehicleModel,
          colorHex: this.helloPayload.colorHex,
          plateText: this.helloPayload.plateText,
          x: this.helloPayload.x,
          y: this.helloPayload.y,
          z: this.helloPayload.z,
          h: this.helloPayload.h,
          district: this.helloPayload.district,
          road: this.helloPayload.road,
          stealthMode: this.stealthMode,
          ...(this.reconnectToken ? { reconnectToken: this.reconnectToken } : {}),
        });
      }
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.send({ type: 'ping', t: Date.now() });
        }
      }, MP_CONSTANTS.HEARTBEAT_INTERVAL_MS);
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const msg = JSON.parse(ev.data) as MpServerToClientMessage;
        this.handleServerMessage(msg);
      } catch {
        // Ignore malformed server payload
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.shouldStayConnected) {
        this.status = 'reconnecting';
        this.notify();
        this.scheduleReconnect();
      } else {
        this.status = 'disconnected';
        this.notify();
      }
    };

    ws.onerror = () => {
      // onclose will handle backoff cleanly
    };
  }

  private scheduleReconnect(): void {
    if (!this.shouldStayConnected || this.reconnectTimer) return;
    const delayMs = Math.min(8_000, 1_000 * Math.pow(2, Math.min(4, this.reconnectAttempts)));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldStayConnected) this.openSocket();
    }, delayMs);
  }

  private send(msg: MpClientToServerMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // ignore
    }
  }

  public sendKinematicState(state: {
    x: number;
    y: number;
    z: number;
    h: number;
    spd: number;
    pitch: number;
    steer: number;
    brk: boolean;
    lights: boolean;
    ind: MpIndicatorState;
    parked: boolean;
    road?: string;
    district?: string;
    teleported?: boolean;
  }): void {
    const now = performance.now();
    if (this.helloPayload) {
      this.helloPayload.x = state.x;
      this.helloPayload.y = state.y;
      this.helloPayload.z = state.z;
      this.helloPayload.h = state.h;
      if (state.district) this.helloPayload.district = state.district;
      if (state.road) this.helloPayload.road = state.road;
    }
    const minIntervalMs = 1000 / MP_CONSTANTS.TICK_HZ;
    if (!state.teleported && now - this.lastSendStateMs < minIntervalMs * 0.92) return;
    this.lastSendStateMs = now;
    this.send({
      type: 'state',
      t: Date.now(),
      x: Number(state.x.toFixed(2)),
      y: Number(state.y.toFixed(2)),
      z: Number(state.z.toFixed(2)),
      h: Number(state.h.toFixed(4)),
      spd: Number(state.spd.toFixed(2)),
      pitch: Number(state.pitch.toFixed(4)),
      steer: Number(state.steer.toFixed(3)),
      brk: state.brk,
      lights: state.lights,
      ind: state.ind,
      parked: state.parked,
      road: state.road,
      district: state.district,
      ...(state.teleported ? { teleported: true } : {}),
    });
  }

  public sendVehicleAction(action: MpVehicleActionKind, targetId?: string): void {
    this.send({ type: 'vehicle_action', action, ...(targetId ? { targetId } : {}) });
  }

  public sendChat(scope: MpChatScope, text?: string, quickId?: MpQuickMessageId): void {
    this.send({ type: 'chat', scope, ...(text ? { text } : {}), ...(quickId ? { quickId } : {}) });
  }

  public inviteToConvoy(targetId: string): void {
    this.send({ type: 'convoy', op: 'invite', targetId });
  }

  public acceptConvoy(convoyId: string): void {
    this.pendingConvoyInvite = null;
    this.send({ type: 'convoy', op: 'accept', convoyId });
    this.notify();
  }

  public declineConvoy(convoyId: string): void {
    this.pendingConvoyInvite = null;
    this.send({ type: 'convoy', op: 'decline', convoyId });
    this.notify();
  }

  public leaveConvoy(): void {
    this.send({ type: 'convoy', op: 'leave' });
  }

  public proposeChallenge(
    targetId: string,
    kind: MpChallengeKind,
    destName: string,
    destX: number,
    destZ: number
  ): void {
    this.send({ type: 'challenge', op: 'propose', targetId, kind, destName, destX, destZ });
  }

  public acceptChallenge(challengeId: string): void {
    this.pendingChallengeInvite = null;
    this.send({ type: 'challenge', op: 'accept', challengeId });
    this.notify();
  }

  public declineChallenge(challengeId: string): void {
    this.pendingChallengeInvite = null;
    this.send({ type: 'challenge', op: 'decline', challengeId });
    this.notify();
  }

  public cancelChallenge(): void {
    this.send({ type: 'challenge', op: 'cancel' });
  }

  public requestProfile(targetId: string): void {
    this.send({ type: 'social', op: 'profile', targetId });
  }

  public setFollowingPlayer(targetId: string | null): void {
    this.followingPlayerId = targetId;
    this.notify();
  }

  public mutePlayer(targetId: string): void {
    this.mutedIds.add(targetId);
    this.send({ type: 'social', op: 'mute', targetId });
    this.notify();
  }

  public unmutePlayer(targetId: string): void {
    this.mutedIds.delete(targetId);
    this.send({ type: 'social', op: 'unmute', targetId });
    this.notify();
  }

  public blockPlayer(targetId: string): void {
    this.blockedIds.add(targetId);
    this.mutedIds.add(targetId);
    this.peerHistory.delete(targetId);
    if (this.followingPlayerId === targetId) this.followingPlayerId = null;
    this.send({ type: 'social', op: 'block', targetId });
    this.notify();
  }

  public reportPlayer(targetId: string, reason: string): void {
    this.send({ type: 'social', op: 'report', targetId, reason });
  }

  public setStealthMode(enabled: boolean): void {
    this.stealthMode = enabled;
    this.send({ type: 'social', op: 'stealth', stealthMode: enabled });
    this.notify();
  }

  private upsertPeerSample(snap: MpPeerSnapshot, rxMs: number): void {
    if (snap.id === this.playerId) return;
    let hist = this.peerHistory.get(snap.id);
    if (!hist) {
      hist = { samples: [], hornUntilMs: 0, flashUntilMs: 0, waveUntilMs: 0 };
      this.peerHistory.set(snap.id, hist);
    }
    hist.samples.push({ ...snap, rxMs });
    if (hist.samples.length > 8) hist.samples.shift();
  }

  private handleServerMessage(msg: MpServerToClientMessage): void {
    const nowPerf = performance.now();
    switch (msg.type) {
      case 'welcome':
        this.status = 'connected';
        this.playerId = msg.playerId;
        this.displayName = msg.displayName;
        this.reconnectToken = msg.reconnectToken;
        this.onlineCount = msg.onlineCount;
        this.notify();
        break;
      case 'snapshot':
        this.onlineCount = msg.onlineCount;
        this.peerHistory.clear();
        for (const p of msg.peers) this.upsertPeerSample(p, nowPerf);
        this.convoy = msg.convoy;
        this.challenge = msg.challenge;
        this.notify();
        break;
      case 'peers':
        this.onlineCount = msg.onlineCount;
        for (const id of msg.removed) {
          this.peerHistory.delete(id);
          if (this.followingPlayerId === id) this.followingPlayerId = null;
        }
        for (const p of msg.upserts) this.upsertPeerSample(p, nowPerf);
        this.notify();
        break;
      case 'event': {
        const ev = msg.event;
        const hist = this.peerHistory.get(ev.fromId);
        if (hist) {
          if (ev.type === 'horn') hist.hornUntilMs = nowPerf + 1400;
          if (ev.type === 'flash_lights') hist.flashUntilMs = nowPerf + 1200;
          if (ev.type === 'wave') hist.waveUntilMs = nowPerf + 2200;
        }
        this.recentEvents.push(ev);
        if (this.recentEvents.length > 16) this.recentEvents.shift();
        this.onVehicleEventCallback?.(ev);
        this.notify();
        break;
      }
      case 'chat':
        this.chatMessages.push(msg.message);
        if (this.chatMessages.length > 40) this.chatMessages.shift();
        this.notify();
        break;
      case 'convoy_update':
        this.convoy = msg.convoy;
        if (msg.invite) this.pendingConvoyInvite = msg.invite;
        this.notify();
        break;
      case 'challenge_update':
        this.challenge = msg.challenge;
        if (msg.invite) this.pendingChallengeInvite = msg.invite;
        this.notify();
        break;
      case 'profile':
        this.inspectedProfile = msg.profile;
        this.notify();
        break;
      case 'pong':
        this.rttMs = Math.max(1, Date.now() - msg.t);
        this.notify();
        break;
      case 'error':
        this.lastError = msg.message;
        this.notify();
        break;
    }
  }

  /**
   * Returns smooth 60 FPS interpolated transforms for every nearby human player,
   * preserving exact 3D vertical elevation (flyovers vs lower roads).
   */
  public getInterpolatedPeers(nowPerf = performance.now()): InterpolatedRemotePeer[] {
    const renderTime = nowPerf - MP_CONSTANTS.INTERPOLATION_DELAY_MS;
    const out: InterpolatedRemotePeer[] = [];

    for (const hist of this.peerHistory.values()) {
      const s = hist.samples;
      if (s.length === 0) continue;

      let a = s[s.length - 1];
      let b = a;
      let alpha = 1;

      if (s.length >= 2) {
        if (renderTime <= s[0].rxMs) {
          a = s[0];
          b = s[0];
          alpha = 0;
        } else if (renderTime >= s[s.length - 1].rxMs) {
          // Gentle short dead-reckoning (capped to 250 ms) between 10 Hz server packets
          a = s[s.length - 1];
          const extraSec = Math.min(0.25, (renderTime - a.rxMs) / 1000);
          out.push({
            id: a.id,
            name: a.name,
            model: a.model,
            colorHex: a.colorHex,
            plate: a.plate,
            x: a.x + Math.sin(a.h) * a.spd * extraSec,
            y: a.y,
            z: a.z + Math.cos(a.h) * a.spd * extraSec,
            headingRad: a.h,
            speedMs: a.spd,
            pitchRad: a.pitch,
            steerRad: a.steer,
            braking: a.brk,
            lightsOn: a.lights || nowPerf < hist.flashUntilMs,
            indicator: a.ind,
            parked: a.parked,
            road: a.road ?? '',
            district: a.district ?? 'cbd',
            convoyId: a.convoyId ?? null,
            honking: nowPerf < hist.hornUntilMs,
            flashingLights: nowPerf < hist.flashUntilMs,
            waving: nowPerf < hist.waveUntilMs,
          });
          continue;
        } else {
          for (let i = 0; i < s.length - 1; i += 1) {
            if (s[i].rxMs <= renderTime && renderTime <= s[i + 1].rxMs) {
              a = s[i];
              b = s[i + 1];
              const span = Math.max(1, b.rxMs - a.rxMs);
              alpha = Math.max(0, Math.min(1, (renderTime - a.rxMs) / span));
              break;
            }
          }
        }
      }

      // Snap cleanly on genuine teleport (> 40 m jump) instead of flying across the map
      const jumpM = Math.hypot(b.x - a.x, b.z - a.z);
      const t = jumpM > 40 ? 1 : alpha;

      out.push({
        id: b.id,
        name: b.name,
        model: b.model,
        colorHex: b.colorHex,
        plate: b.plate,
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
        headingRad: lerpAngle(a.h, b.h, t),
        speedMs: a.spd + (b.spd - a.spd) * t,
        pitchRad: a.pitch + (b.pitch - a.pitch) * t,
        steerRad: a.steer + (b.steer - a.steer) * t,
        braking: b.brk,
        lightsOn: b.lights || nowPerf < hist.flashUntilMs,
        indicator: b.ind,
        parked: b.parked,
        road: b.road ?? '',
        district: b.district ?? 'cbd',
        convoyId: b.convoyId ?? null,
        honking: nowPerf < hist.hornUntilMs,
        flashingLights: nowPerf < hist.flashUntilMs,
        waving: nowPerf < hist.waveUntilMs,
      });
    }

    return out;
  }

  public getSnapshot(): MpClientSnapshot {
    return {
      status: this.status,
      playerId: this.playerId,
      displayName: this.displayName,
      onlineCount: this.onlineCount,
      nearbyCount: this.peerHistory.size,
      rttMs: this.rttMs,
      stealthMode: this.stealthMode,
      followingPlayerId: this.followingPlayerId,
      convoy: this.convoy,
      pendingConvoyInvite: this.pendingConvoyInvite,
      challenge: this.challenge,
      pendingChallengeInvite: this.pendingChallengeInvite,
      chatMessages: this.chatMessages.slice(),
      recentEvents: this.recentEvents.slice(),
      inspectedProfile: this.inspectedProfile,
      mutedIds: Array.from(this.mutedIds),
      blockedIds: Array.from(this.blockedIds),
      lastError: this.lastError,
    };
  }
}
