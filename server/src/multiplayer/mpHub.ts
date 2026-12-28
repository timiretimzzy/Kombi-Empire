import crypto from 'node:crypto';
import type { SlidingWindowRateLimiter } from '../rateLimiter.js';
import { SpatialHashGrid } from './spatialGrid.js';
import type { WsConnection } from './wsTransport.js';

/**
 * KE-MP1 — Authoritative Real-Time Multiplayer Hub
 * ------------------------------------------------
 * Manages live Harare player sessions, spatial interest broadcasting (250 m grid,
 * 650 m visibility, 180 m proximity interaction), server-side anti-cheat movement
 * validation, synchronized vehicle actions (horn/flash/wave/indicators/lights),
 * local & convoy chat, mute/block/report, convoys, and friendly driving challenges.
 *
 * Horizontal scaling: uses a clean `MultiplayerStateBus` abstraction so a multi-node
 * deployment can swap `InMemoryMultiplayerBus` for PostgreSQL LISTEN/NOTIFY or Redis
 * without changing hub logic. Ephemeral movement is NEVER persisted to PostgreSQL.
 */

export type MpVehicleModel = 'h100' | 'h200' | 'quantum' | 'coaster';
export type MpIndicatorState = 'none' | 'left' | 'right' | 'hazard';
export type MpVehicleActionKind = 'horn' | 'flash_lights' | 'wave';
export type MpChatScope = 'local' | 'convoy';
export type MpChallengeKind = 'reach_destination' | 'drive_together' | 'smooth_cruise';

const QUICK_MESSAGE_TEXT: Record<string, string> = {
  sharp: 'Sharp sharp!',
  huya: 'Huya tiende — follow me!',
  rezende: 'Meet at Rezende Rank!',
  mbare: 'Heading to Mbare Musika!',
  zrp: 'Heads up, ZRP checkpoint ahead!',
  convoy: 'Join my convoy!',
};

const VALID_MODELS = new Set<MpVehicleModel>(['h100', 'h200', 'quantum', 'coaster']);
const VALID_INDICATORS = new Set<MpIndicatorState>(['none', 'left', 'right', 'hazard']);
const VALID_ACTIONS = new Set<MpVehicleActionKind>(['horn', 'flash_lights', 'wave']);
const VALID_CHALLENGE_KINDS = new Set<MpChallengeKind>([
  'reach_destination',
  'drive_together',
  'smooth_cruise',
]);

const INTEREST_RADIUS_M = 650;
const PROXIMITY_RADIUS_M = 180;
const WORLD_BOUND_M = 35_000;
const MAX_SPEED_MS = 54;
const MAX_JUMP_PER_SEC_M = 95;
const MAX_CONVOY_MEMBERS = 8;
const TICK_HZ = 10;
const TICK_MS = Math.round(1000 / TICK_HZ);
const STALE_TIMEOUT_MS = 20_000;
const CHALLENGE_FINISH_RADIUS_M = 45;

export interface MultiplayerStateBus {
  publish(channel: string, payload: Record<string, unknown>): void;
  subscribe(channel: string, handler: (payload: Record<string, unknown>) => void): () => void;
}

export class InMemoryMultiplayerBus implements MultiplayerStateBus {
  private readonly listeners = new Map<string, Set<(payload: Record<string, unknown>) => void>>();
  public publish(channel: string, payload: Record<string, unknown>): void {
    const subs = this.listeners.get(channel);
    if (!subs) return;
    for (const fn of subs) fn(payload);
  }
  public subscribe(channel: string, handler: (payload: Record<string, unknown>) => void): () => void {
    let subs = this.listeners.get(channel);
    if (!subs) {
      subs = new Set();
      this.listeners.set(channel, subs);
    }
    subs.add(handler);
    return () => subs?.delete(handler);
  }
}

export interface MpSessionAuthContext {
  readonly userId: string | null;
  readonly displayName: string | null;
}

interface ActivePlayer {
  readonly id: string; // Public opaque playerId (never userId/email)
  readonly accountUserId: string | null;
  readonly reconnectToken: string;
  readonly conn: WsConnection;
  name: string;
  model: MpVehicleModel;
  colorHex: string;
  plate: string;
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
  road: string;
  district: string;
  stealthMode: boolean;
  joinedAtMs: number;
  lastStateAtMs: number;
  lastSeenAtMs: number;
  lastTeleportAtMs: number;
  convoyId: string | null;
  challengeId: string | null;
  visiblePeerIds: Set<string>;
  mutedIds: Set<string>;
  blockedIds: Set<string>;
  pendingConvoyInvites: Map<string, { convoyId: string; fromId: string; expiresAtMs: number }>;
  pendingChallengeInvites: Map<string, { challengeId: string; fromId: string; expiresAtMs: number }>;
}

interface ConvoyRecord {
  readonly id: string;
  leaderId: string;
  memberIds: Set<string>;
  createdAtMs: number;
}

interface ChallengeRecord {
  readonly id: string;
  readonly kind: MpChallengeKind;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  readonly hostId: string;
  readonly hostName: string;
  readonly invitedId: string;
  readonly participants: Map<string, { id: string; name: string; finishedAt: number | null }>;
  readonly destName: string;
  readonly destX: number;
  readonly destZ: number;
  startedAt: number;
  winnerName: string | null;
}

export interface MultiplayerHubMetrics {
  readonly onlinePlayers: number;
  readonly activeConvoys: number;
  readonly activeChallenges: number;
  readonly totalMessagesIn: number;
  readonly totalMessagesOut: number;
  readonly totalBytesOut: number;
  readonly rejectedMovements: number;
  readonly rateLimitedEvents: number;
}

function sanitizePublicName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\r\n\t<>`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 22);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function sanitizeColorHex(raw: unknown): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return '#F4F1EA';
}

function sanitizePlate(raw: unknown): string {
  if (typeof raw !== 'string') return 'HRE 101';
  const cleaned = raw.replace(/[^A-Za-z0-9 -]/g, '').trim().slice(0, 12);
  return cleaned.length >= 3 ? cleaned : 'HRE 101';
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export class MultiplayerHub {
  private readonly grid = new SpatialHashGrid<ActivePlayer>(250);
  private readonly playersById = new Map<string, ActivePlayer>();
  private readonly playerByConnId = new Map<string, ActivePlayer>();
  private readonly playerByAccountId = new Map<string, ActivePlayer>();
  private readonly playerByReconnectToken = new Map<string, { playerId: string; name: string; blockedIds: Set<string>; mutedIds: Set<string> }>();
  private readonly convoys = new Map<string, ConvoyRecord>();
  private readonly challenges = new Map<string, ChallengeRecord>();
  private readonly rateLimiter: SlidingWindowRateLimiter;
  private readonly bus: MultiplayerStateBus;
  private readonly getNow: () => number;
  private readonly onReport?: (rec: { reporterId: string; reportedId: string; reason: string }) => void;

  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private sweepTimer: ReturnType<typeof setInterval> | null = null;
  private guestSeq = 1;

  // Live telemetry counters
  private totalMessagesIn = 0;
  private totalMessagesOut = 0;
  private totalBytesOut = 0;
  private rejectedMovements = 0;
  private rateLimitedEvents = 0;

  constructor(opts: {
    rateLimiter: SlidingWindowRateLimiter;
    bus?: MultiplayerStateBus;
    now?: () => number;
    onReport?: (rec: { reporterId: string; reportedId: string; reason: string }) => void;
    staleTimeoutMs?: number;
  }) {
    this.rateLimiter = opts.rateLimiter;
    this.bus = opts.bus ?? new InMemoryMultiplayerBus();
    this.getNow = opts.now ?? (() => Date.now());
    this.onReport = opts.onReport;
    this.staleTimeoutMs = opts.staleTimeoutMs ?? STALE_TIMEOUT_MS;
  }

  private readonly staleTimeoutMs: number;

  public start(): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => this.broadcastSpatialTick(), TICK_MS);
    this.tickTimer.unref?.();
    this.sweepTimer = setInterval(() => this.sweepStaleSessions(), 5_000);
    this.sweepTimer.unref?.();
  }

  public stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    for (const player of Array.from(this.playersById.values())) {
      player.conn.close(1001, 'server_shutdown');
    }
    this.playersById.clear();
    this.playerByConnId.clear();
    this.playerByAccountId.clear();
    this.convoys.clear();
    this.challenges.clear();
  }

  public getMetrics(): MultiplayerHubMetrics {
    return {
      onlinePlayers: this.playersById.size,
      activeConvoys: this.convoys.size,
      activeChallenges: Array.from(this.challenges.values()).filter((c) => c.status === 'active').length,
      totalMessagesIn: this.totalMessagesIn,
      totalMessagesOut: this.totalMessagesOut,
      totalBytesOut: this.totalBytesOut,
      rejectedMovements: this.rejectedMovements,
      rateLimitedEvents: this.rateLimitedEvents,
    };
  }

  public handleConnection(conn: WsConnection, auth: MpSessionAuthContext): void {
    conn.onMessage((text) => {
      this.totalMessagesIn += 1;
      this.handleRawMessage(conn, auth, text);
    });
    conn.onPong(() => {
      const p = this.playerByConnId.get(conn.id);
      if (p) p.lastSeenAtMs = this.getNow();
    });
    conn.onClose(() => {
      this.handleDisconnect(conn.id);
    });
  }

  private sendJson(conn: WsConnection, msg: Record<string, unknown>): void {
    if (!conn.isOpen()) return;
    const raw = JSON.stringify(msg);
    this.totalMessagesOut += 1;
    this.totalBytesOut += Buffer.byteLength(raw, 'utf8');
    conn.sendText(raw);
  }

  private sendError(conn: WsConnection, code: string, message: string): void {
    this.sendJson(conn, { type: 'error', code, message });
  }

  private toPeerSnapshot(p: ActivePlayer, now: number) {
    return {
      id: p.id,
      name: p.name,
      model: p.model,
      colorHex: p.colorHex,
      plate: p.plate,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      h: Number(p.h.toFixed(4)),
      spd: Number(p.spd.toFixed(2)),
      pitch: Number(p.pitch.toFixed(4)),
      steer: Number(p.steer.toFixed(3)),
      brk: p.brk,
      lights: p.lights,
      ind: p.ind,
      parked: p.parked,
      road: p.road,
      district: p.district,
      convoyId: p.convoyId,
      t: now,
    };
  }

  private handleRawMessage(conn: WsConnection, auth: MpSessionAuthContext, raw: string): void {
    let parsed: Record<string, unknown>;
    try {
      const v = JSON.parse(raw);
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        this.sendError(conn, 'bad_json', 'Payload must be a JSON object.');
        return;
      }
      parsed = v as Record<string, unknown>;
    } catch {
      this.sendError(conn, 'bad_json', 'Malformed JSON.');
      return;
    }

    const type = typeof parsed.type === 'string' ? parsed.type : '';
    const now = this.getNow();

    if (type === 'hello') {
      this.handleHello(conn, auth, parsed, now);
      return;
    }

    const player = this.playerByConnId.get(conn.id);
    if (!player) {
      this.sendError(conn, 'not_authenticated', 'Send hello before other messages.');
      return;
    }
    player.lastSeenAtMs = now;

    switch (type) {
      case 'ping':
        this.sendJson(conn, { type: 'pong', t: isFiniteNum(parsed.t) ? parsed.t : now, serverTime: now });
        break;
      case 'state':
        this.handleStateUpdate(player, parsed, now);
        break;
      case 'vehicle_action':
        this.handleVehicleAction(player, parsed, now);
        break;
      case 'chat':
        this.handleChat(player, parsed, now);
        break;
      case 'convoy':
        this.handleConvoy(player, parsed, now);
        break;
      case 'challenge':
        this.handleChallenge(player, parsed, now);
        break;
      case 'social':
        this.handleSocial(player, parsed, now);
        break;
      default:
        this.sendError(conn, 'unknown_type', 'Unsupported message type.');
        break;
    }
  }

  private handleHello(
    conn: WsConnection,
    auth: MpSessionAuthContext,
    msg: Record<string, unknown>,
    now: number
  ): void {
    // Reject duplicate hello on same connection
    if (this.playerByConnId.has(conn.id)) {
      this.sendError(conn, 'already_joined', 'Session already initialized.');
      return;
    }

    const x = isFiniteNum(msg.x) ? msg.x : 0;
    const y = isFiniteNum(msg.y) ? msg.y : 0;
    const z = isFiniteNum(msg.z) ? msg.z : 0;
    const h = isFiniteNum(msg.h) ? msg.h : 0;
    if (Math.abs(x) > WORLD_BOUND_M || Math.abs(z) > WORLD_BOUND_M || Math.abs(y) > 2500) {
      this.rejectedMovements += 1;
      this.sendError(conn, 'invalid_spawn', 'Initial coordinates are outside Harare bounds.');
      return;
    }

    // Resolve stable opaque playerId (reconnect token -> auth user -> fresh guest)
    const requestedReconnect =
      typeof msg.reconnectToken === 'string' && msg.reconnectToken.length >= 16
        ? msg.reconnectToken
        : null;
    const restored = requestedReconnect ? this.playerByReconnectToken.get(requestedReconnect) : null;

    let playerId: string;
    let reconnectToken: string;
    let blockedIds = new Set<string>();
    let mutedIds = new Set<string>();

    if (auth.userId) {
      // Prevent duplicate concurrent sessions for the same authenticated user: supersede old socket cleanly!
      const existingAuthPlayer = this.playerByAccountId.get(auth.userId);
      if (existingAuthPlayer) {
        blockedIds = new Set(existingAuthPlayer.blockedIds);
        mutedIds = new Set(existingAuthPlayer.mutedIds);
        existingAuthPlayer.conn.close(4001, 'superseded_by_new_session');
        this.handleDisconnect(existingAuthPlayer.conn.id);
      }
      // Deterministic opaque public ID derived from account userId (never exposes raw UUID/email)
      const shortHash = crypto.createHash('sha256').update(`ke-mp1:${auth.userId}`).digest('hex').slice(0, 10);
      playerId = `mp_${shortHash}`;
      reconnectToken = crypto.randomBytes(20).toString('hex');
    } else if (restored) {
      const stillOnline = this.playersById.get(restored.playerId);
      if (stillOnline) {
        stillOnline.conn.close(4001, 'reconnected_elsewhere');
        this.handleDisconnect(stillOnline.conn.id);
      }
      playerId = restored.playerId;
      reconnectToken = requestedReconnect!;
      blockedIds = new Set(restored.blockedIds);
      mutedIds = new Set(restored.mutedIds);
    } else {
      const seq = this.guestSeq++;
      playerId = `drv_${seq}_${crypto.randomBytes(3).toString('hex')}`;
      reconnectToken = crypto.randomBytes(20).toString('hex');
    }

    const fallbackName = auth.displayName ?? restored?.name ?? `Harare Driver ${playerId.slice(-4).toUpperCase()}`;
    const displayName = sanitizePublicName(auth.displayName ?? msg.displayName, fallbackName);
    const model: MpVehicleModel =
      typeof msg.vehicleModel === 'string' && VALID_MODELS.has(msg.vehicleModel as MpVehicleModel)
        ? (msg.vehicleModel as MpVehicleModel)
        : 'h100';

    const player: ActivePlayer = {
      id: playerId,
      accountUserId: auth.userId,
      reconnectToken,
      conn,
      name: displayName,
      model,
      colorHex: sanitizeColorHex(msg.colorHex),
      plate: sanitizePlate(msg.plateText),
      x,
      y,
      z,
      h,
      spd: 0,
      pitch: 0,
      steer: 0,
      brk: false,
      lights: false,
      ind: 'none',
      parked: true,
      road: typeof msg.road === 'string' ? msg.road.slice(0, 64) : 'Rezende Street',
      district: typeof msg.district === 'string' ? msg.district.slice(0, 32) : 'cbd',
      stealthMode: msg.stealthMode === true,
      joinedAtMs: now,
      lastStateAtMs: now,
      lastSeenAtMs: now,
      lastTeleportAtMs: now,
      convoyId: null,
      challengeId: null,
      visiblePeerIds: new Set<string>(),
      mutedIds,
      blockedIds,
      pendingConvoyInvites: new Map(),
      pendingChallengeInvites: new Map(),
    };

    this.playersById.set(player.id, player);
    this.playerByConnId.set(conn.id, player);
    if (auth.userId) this.playerByAccountId.set(auth.userId, player);
    this.playerByReconnectToken.set(reconnectToken, {
      playerId: player.id,
      name: player.name,
      blockedIds: player.blockedIds,
      mutedIds: player.mutedIds,
    });
    this.grid.upsert(player);

    this.sendJson(conn, {
      type: 'welcome',
      playerId: player.id,
      displayName: player.name,
      reconnectToken,
      onlineCount: this.playersById.size,
      serverTime: now,
      tickHz: TICK_HZ,
    });

    // Send immediate spatial snapshot of nearby peers
    const nearby = this.getVisiblePeersFor(player);
    player.visiblePeerIds = new Set(nearby.map((p) => p.id));
    this.sendJson(conn, {
      type: 'snapshot',
      onlineCount: this.playersById.size,
      peers: nearby.map((p) => this.toPeerSnapshot(p, now)),
      convoy: null,
      challenge: null,
    });

    this.bus.publish('mp:join', { playerId: player.id, district: player.district });
  }

  private handleStateUpdate(player: ActivePlayer, msg: Record<string, unknown>, now: number): void {
    const x = msg.x;
    const y = msg.y;
    const z = msg.z;
    const h = msg.h;
    const spd = msg.spd;

    if (!isFiniteNum(x) || !isFiniteNum(y) || !isFiniteNum(z) || !isFiniteNum(h) || !isFiniteNum(spd)) {
      this.rejectedMovements += 1;
      this.sendError(player.conn, 'invalid_movement', 'Non-finite kinematic values rejected.');
      return;
    }

    if (Math.abs(x) > WORLD_BOUND_M || Math.abs(z) > WORLD_BOUND_M || Math.abs(y) > 2500) {
      this.rejectedMovements += 1;
      this.sendError(player.conn, 'invalid_movement', 'Position outside Greater Harare world bounds.');
      return;
    }

    if (Math.abs(spd) > MAX_SPEED_MS) {
      this.rejectedMovements += 1;
      this.sendError(player.conn, 'invalid_movement', 'Speed exceeds vehicle plausibility limit.');
      return;
    }

    // Teleport / speed-hack plausibility validation (allows legitimate district jump with 1.5s cooldown)
    const dtSec = Math.max(0.05, (now - player.lastStateAtMs) / 1000);
    const distMoved = Math.hypot(x - player.x, z - player.z);
    const maxAllowedJump = Math.max(25, MAX_JUMP_PER_SEC_M * dtSec);
    const isExplicitDistrictJump = msg.teleported === true && now - player.lastTeleportAtMs >= 1_200;
    if (distMoved > maxAllowedJump) {
      if (isExplicitDistrictJump) {
        player.lastTeleportAtMs = now;
      } else {
        this.rejectedMovements += 1;
        this.sendError(player.conn, 'invalid_movement', 'Excessive position jump rejected.');
        return;
      }
    }

    player.x = x;
    player.y = y;
    player.z = z;
    player.h = h;
    player.spd = spd;
    player.pitch = isFiniteNum(msg.pitch) ? Math.max(-0.5, Math.min(0.5, msg.pitch)) : 0;
    player.steer = isFiniteNum(msg.steer) ? Math.max(-0.8, Math.min(0.8, msg.steer)) : 0;
    player.brk = msg.brk === true;
    player.lights = msg.lights === true;
    player.ind =
      typeof msg.ind === 'string' && VALID_INDICATORS.has(msg.ind as MpIndicatorState)
        ? (msg.ind as MpIndicatorState)
        : 'none';
    player.parked = msg.parked === true || Math.abs(spd) < 0.35;
    if (typeof msg.road === 'string') player.road = msg.road.slice(0, 64);
    if (typeof msg.district === 'string') player.district = msg.district.slice(0, 32);
    player.lastStateAtMs = now;

    this.grid.upsert(player);

    // Server-authoritative friendly challenge arrival verification!
    if (player.challengeId) {
      this.checkChallengeCompletion(player, now);
    }
  }

  private handleVehicleAction(player: ActivePlayer, msg: Record<string, unknown>, now: number): void {
    const action = msg.action;
    if (typeof action !== 'string' || !VALID_ACTIONS.has(action as MpVehicleActionKind)) {
      this.sendError(player.conn, 'invalid_action', 'Unknown vehicle action.');
      return;
    }

    const rl = this.rateLimiter.check(`mp_act:${player.id}`, { windowMs: 10_000, maxAttempts: 10 }, now);
    if (!rl.allowed) {
      this.rateLimitedEvents += 1;
      this.sendError(player.conn, 'rate_limited', 'Slow down on vehicle actions.');
      return;
    }

    const targetId = typeof msg.targetId === 'string' ? msg.targetId : undefined;
    if (targetId) {
      const target = this.playersById.get(targetId);
      if (!target) return;
      const dist = Math.hypot(target.x - player.x, target.z - player.z);
      if (dist > PROXIMITY_RADIUS_M) {
        this.sendError(player.conn, 'too_far', 'Target player is out of proximity range.');
        return;
      }
    }

    const event = {
      type: action,
      fromId: player.id,
      fromName: player.name,
      x: Number(player.x.toFixed(1)),
      y: Number(player.y.toFixed(1)),
      z: Number(player.z.toFixed(1)),
      ...(targetId ? { targetId } : {}),
      ts: now,
    };

    // Deliver to nearby players within proximity radius (plus sender echo) respecting mute/block
    const recipients = this.grid.queryRadius(player.x, player.z, PROXIMITY_RADIUS_M);
    for (const peer of recipients) {
      if (peer.blockedIds.has(player.id) || peer.mutedIds.has(player.id)) continue;
      if (player.blockedIds.has(peer.id)) continue;
      this.sendJson(peer.conn, { type: 'event', event });
    }
  }

  private handleChat(player: ActivePlayer, msg: Record<string, unknown>, now: number): void {
    const scope: MpChatScope = msg.scope === 'convoy' ? 'convoy' : 'local';
    const rl = this.rateLimiter.check(`mp_chat:${player.id}`, { windowMs: 10_000, maxAttempts: 6 }, now);
    if (!rl.allowed) {
      this.rateLimitedEvents += 1;
      this.sendError(player.conn, 'rate_limited', 'Chat rate limit reached. Wait a few seconds.');
      return;
    }

    let text = '';
    const quickId = typeof msg.quickId === 'string' ? msg.quickId : undefined;
    if (quickId && QUICK_MESSAGE_TEXT[quickId]) {
      text = QUICK_MESSAGE_TEXT[quickId];
    } else if (typeof msg.text === 'string') {
      text = msg.text.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    }
    if (!text) {
      this.sendError(player.conn, 'empty_chat', 'Message cannot be empty.');
      return;
    }

    const message = {
      id: crypto.randomUUID(),
      scope,
      fromId: player.id,
      fromName: player.name,
      text,
      ...(quickId ? { quickId } : {}),
      ts: now,
    };

    if (scope === 'convoy') {
      if (!player.convoyId) {
        this.sendError(player.conn, 'no_convoy', 'You are not in a convoy.');
        return;
      }
      const convoy = this.convoys.get(player.convoyId);
      if (!convoy) return;
      for (const memberId of convoy.memberIds) {
        const peer = this.playersById.get(memberId);
        if (!peer) continue;
        if (peer.id !== player.id && (peer.blockedIds.has(player.id) || peer.mutedIds.has(player.id))) {
          continue;
        }
        this.sendJson(peer.conn, { type: 'chat', message });
      }
      return;
    }

    // Local proximity chat (<= 180 m)
    const recipients = this.grid.queryRadius(player.x, player.z, PROXIMITY_RADIUS_M);
    for (const peer of recipients) {
      if (peer.id !== player.id && (peer.blockedIds.has(player.id) || peer.mutedIds.has(player.id))) {
        continue;
      }
      if (peer.id !== player.id && player.blockedIds.has(peer.id)) continue;
      this.sendJson(peer.conn, { type: 'chat', message });
    }
  }

  private buildConvoyPayload(convoy: ConvoyRecord) {
    const leader = this.playersById.get(convoy.leaderId);
    const members = Array.from(convoy.memberIds)
      .map((id) => this.playersById.get(id))
      .filter((p): p is ActivePlayer => Boolean(p))
      .map((p) => ({
        id: p.id,
        name: p.name,
        x: Number(p.x.toFixed(1)),
        z: Number(p.z.toFixed(1)),
        isLeader: p.id === convoy.leaderId,
      }));
    return {
      id: convoy.id,
      leaderId: convoy.leaderId,
      leaderName: leader?.name ?? 'Leader',
      members,
    };
  }

  private broadcastConvoyState(convoy: ConvoyRecord): void {
    const payload = this.buildConvoyPayload(convoy);
    for (const memberId of convoy.memberIds) {
      const m = this.playersById.get(memberId);
      if (m) this.sendJson(m.conn, { type: 'convoy_update', convoy: payload });
    }
  }

  private handleConvoy(player: ActivePlayer, msg: Record<string, unknown>, now: number): void {
    const op = typeof msg.op === 'string' ? msg.op : '';

    if (op === 'invite') {
      const rl = this.rateLimiter.check(`mp_inv:${player.id}`, { windowMs: 30_000, maxAttempts: 5 }, now);
      if (!rl.allowed) {
        this.rateLimitedEvents += 1;
        this.sendError(player.conn, 'rate_limited', 'Too many convoy invitations.');
        return;
      }
      const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
      const target = this.playersById.get(targetId);
      if (!target || target.id === player.id) {
        this.sendError(player.conn, 'invalid_target', 'Target driver not found.');
        return;
      }
      if (target.blockedIds.has(player.id) || player.blockedIds.has(target.id)) {
        this.sendError(player.conn, 'blocked', 'Cannot invite this player.');
        return;
      }
      const dist = Math.hypot(target.x - player.x, target.z - player.z);
      if (dist > PROXIMITY_RADIUS_M) {
        this.sendError(player.conn, 'too_far', 'Drive closer to invite this driver into a convoy.');
        return;
      }

      let convoy = player.convoyId ? this.convoys.get(player.convoyId) : undefined;
      if (!convoy) {
        convoy = {
          id: `cvy_${crypto.randomBytes(4).toString('hex')}`,
          leaderId: player.id,
          memberIds: new Set([player.id]),
          createdAtMs: now,
        };
        this.convoys.set(convoy.id, convoy);
        player.convoyId = convoy.id;
        this.broadcastConvoyState(convoy);
      }
      if (convoy.memberIds.size >= MAX_CONVOY_MEMBERS) {
        this.sendError(player.conn, 'convoy_full', 'Convoy is full (max 8 drivers).');
        return;
      }
      target.pendingConvoyInvites.set(convoy.id, {
        convoyId: convoy.id,
        fromId: player.id,
        expiresAtMs: now + 60_000,
      });
      this.sendJson(target.conn, {
        type: 'convoy_update',
        convoy: target.convoyId ? this.buildConvoyPayload(this.convoys.get(target.convoyId)!) : null,
        invite: { convoyId: convoy.id, fromId: player.id, fromName: player.name },
      });
      return;
    }

    if (op === 'accept') {
      const convoyId = typeof msg.convoyId === 'string' ? msg.convoyId : '';
      const invite = player.pendingConvoyInvites.get(convoyId);
      if (!invite || invite.expiresAtMs < now) {
        this.sendError(player.conn, 'invite_expired', 'Convoy invitation is invalid or expired.');
        return;
      }
      player.pendingConvoyInvites.delete(convoyId);
      const convoy = this.convoys.get(convoyId);
      if (!convoy || convoy.memberIds.size >= MAX_CONVOY_MEMBERS) {
        this.sendError(player.conn, 'convoy_unavailable', 'Convoy is no longer available.');
        return;
      }
      if (player.convoyId && player.convoyId !== convoyId) {
        this.removePlayerFromConvoy(player);
      }
      convoy.memberIds.add(player.id);
      player.convoyId = convoy.id;
      this.broadcastConvoyState(convoy);
      return;
    }

    if (op === 'decline') {
      const convoyId = typeof msg.convoyId === 'string' ? msg.convoyId : '';
      player.pendingConvoyInvites.delete(convoyId);
      return;
    }

    if (op === 'leave') {
      this.removePlayerFromConvoy(player);
      this.sendJson(player.conn, { type: 'convoy_update', convoy: null });
    }
  }

  private removePlayerFromConvoy(player: ActivePlayer): void {
    if (!player.convoyId) return;
    const convoy = this.convoys.get(player.convoyId);
    player.convoyId = null;
    if (!convoy) return;
    convoy.memberIds.delete(player.id);
    if (convoy.memberIds.size === 0) {
      this.convoys.delete(convoy.id);
      return;
    }
    if (convoy.leaderId === player.id) {
      // Promote next member cleanly on leader leave/disconnect
      const nextLeader = convoy.memberIds.values().next().value;
      if (nextLeader) convoy.leaderId = nextLeader;
    }
    this.broadcastConvoyState(convoy);
  }

  private buildChallengePayload(ch: ChallengeRecord) {
    return {
      id: ch.id,
      kind: ch.kind,
      status: ch.status === 'pending' ? 'active' : ch.status,
      hostId: ch.hostId,
      hostName: ch.hostName,
      participants: Array.from(ch.participants.values()),
      destName: ch.destName,
      destX: ch.destX,
      destZ: ch.destZ,
      startedAt: ch.startedAt,
      winnerName: ch.winnerName,
    };
  }

  private handleChallenge(player: ActivePlayer, msg: Record<string, unknown>, now: number): void {
    const op = typeof msg.op === 'string' ? msg.op : '';

    if (op === 'propose') {
      const rl = this.rateLimiter.check(`mp_chl:${player.id}`, { windowMs: 30_000, maxAttempts: 4 }, now);
      if (!rl.allowed) {
        this.rateLimitedEvents += 1;
        this.sendError(player.conn, 'rate_limited', 'Too many challenge invites.');
        return;
      }
      const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
      const target = this.playersById.get(targetId);
      if (!target || target.id === player.id || target.blockedIds.has(player.id)) {
        this.sendError(player.conn, 'invalid_target', 'Target driver unavailable.');
        return;
      }
      if (Math.hypot(target.x - player.x, target.z - player.z) > PROXIMITY_RADIUS_M) {
        this.sendError(player.conn, 'too_far', 'Target driver must be nearby to challenge.');
        return;
      }
      const kind: MpChallengeKind =
        typeof msg.kind === 'string' && VALID_CHALLENGE_KINDS.has(msg.kind as MpChallengeKind)
          ? (msg.kind as MpChallengeKind)
          : 'drive_together';
      const destName =
        typeof msg.destName === 'string' && msg.destName.trim().length > 0
          ? msg.destName.trim().slice(0, 48)
          : 'Mbare Musika Terminus';
      const destX = isFiniteNum(msg.destX) ? Math.max(-WORLD_BOUND_M, Math.min(WORLD_BOUND_M, msg.destX)) : -815;
      const destZ = isFiniteNum(msg.destZ) ? Math.max(-WORLD_BOUND_M, Math.min(WORLD_BOUND_M, msg.destZ)) : 2120;

      const ch: ChallengeRecord = {
        id: `chl_${crypto.randomBytes(4).toString('hex')}`,
        kind,
        status: 'pending',
        hostId: player.id,
        hostName: player.name,
        invitedId: target.id,
        participants: new Map([[player.id, { id: player.id, name: player.name, finishedAt: null }]]),
        destName,
        destX,
        destZ,
        startedAt: now,
        winnerName: null,
      };
      this.challenges.set(ch.id, ch);
      target.pendingChallengeInvites.set(ch.id, {
        challengeId: ch.id,
        fromId: player.id,
        expiresAtMs: now + 60_000,
      });
      this.sendJson(target.conn, {
        type: 'challenge_update',
        challenge: null,
        invite: { challengeId: ch.id, fromId: player.id, fromName: player.name, kind, destName },
      });
      return;
    }

    if (op === 'accept') {
      const challengeId = typeof msg.challengeId === 'string' ? msg.challengeId : '';
      const invite = player.pendingChallengeInvites.get(challengeId);
      if (!invite || invite.expiresAtMs < now) {
        this.sendError(player.conn, 'invite_expired', 'Challenge invite expired.');
        return;
      }
      player.pendingChallengeInvites.delete(challengeId);
      const ch = this.challenges.get(challengeId);
      const host = ch ? this.playersById.get(ch.hostId) : undefined;
      if (!ch || ch.status !== 'pending' || !host) {
        this.sendError(player.conn, 'challenge_unavailable', 'Challenge no longer available.');
        return;
      }
      ch.status = 'active';
      ch.startedAt = now;
      ch.participants.set(player.id, { id: player.id, name: player.name, finishedAt: null });
      host.challengeId = ch.id;
      player.challengeId = ch.id;
      const payload = this.buildChallengePayload(ch);
      this.sendJson(host.conn, { type: 'challenge_update', challenge: payload });
      this.sendJson(player.conn, { type: 'challenge_update', challenge: payload });
      return;
    }

    if (op === 'decline') {
      const challengeId = typeof msg.challengeId === 'string' ? msg.challengeId : '';
      player.pendingChallengeInvites.delete(challengeId);
      const ch = this.challenges.get(challengeId);
      if (ch && ch.status === 'pending') {
        ch.status = 'cancelled';
        this.challenges.delete(challengeId);
      }
      return;
    }

    if (op === 'cancel' && player.challengeId) {
      const ch = this.challenges.get(player.challengeId);
      if (ch) {
        ch.status = 'cancelled';
        for (const pid of ch.participants.keys()) {
          const p = this.playersById.get(pid);
          if (p) {
            p.challengeId = null;
            this.sendJson(p.conn, { type: 'challenge_update', challenge: null });
          }
        }
        this.challenges.delete(ch.id);
      }
    }
  }

  private checkChallengeCompletion(player: ActivePlayer, now: number): void {
    if (!player.challengeId) return;
    const ch = this.challenges.get(player.challengeId);
    if (!ch || ch.status !== 'active') return;
    const dist = Math.hypot(player.x - ch.destX, player.z - ch.destZ);
    if (dist > CHALLENGE_FINISH_RADIUS_M) return;

    const part = ch.participants.get(player.id);
    if (!part || part.finishedAt !== null) return;
    part.finishedAt = now;
    if (!ch.winnerName) ch.winnerName = player.name;
    ch.status = 'completed';

    const payload = this.buildChallengePayload(ch);
    for (const pid of ch.participants.keys()) {
      const p = this.playersById.get(pid);
      if (p) {
        p.challengeId = null;
        this.sendJson(p.conn, { type: 'challenge_update', challenge: payload });
      }
    }
    this.challenges.delete(ch.id);
  }

  private handleSocial(player: ActivePlayer, msg: Record<string, unknown>, now: number): void {
    const op = typeof msg.op === 'string' ? msg.op : '';
    const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';

    if (op === 'stealth') {
      player.stealthMode = msg.stealthMode === true;
      return;
    }

    if (op === 'profile') {
      const target = this.playersById.get(targetId);
      if (!target || target.blockedIds.has(player.id)) {
        this.sendError(player.conn, 'not_found', 'Driver profile not available.');
        return;
      }
      // Strictly public fields — ZERO email, account UUID, IP, or private data!
      this.sendJson(player.conn, {
        type: 'profile',
        profile: {
          playerId: target.id,
          displayName: target.name,
          vehicleModel: target.model,
          plateText: target.plate,
          district: target.district,
          roadName: target.road,
          convoyId: target.convoyId,
          onlineSeconds: Math.max(1, Math.floor((now - target.joinedAtMs) / 1000)),
        },
      });
      return;
    }

    if (!targetId || targetId === player.id) return;
    if (op === 'mute') {
      player.mutedIds.add(targetId);
    } else if (op === 'unmute') {
      player.mutedIds.delete(targetId);
    } else if (op === 'block') {
      player.blockedIds.add(targetId);
      player.mutedIds.add(targetId);
    } else if (op === 'report') {
      const reason = typeof msg.reason === 'string' ? msg.reason.trim().slice(0, 160) : 'player_report';
      this.onReport?.({ reporterId: player.id, reportedId: targetId, reason });
    }
  }

  private getVisiblePeersFor(player: ActivePlayer): ActivePlayer[] {
    const candidates = this.grid.queryRadius(player.x, player.z, INTEREST_RADIUS_M, player.id);
    const out: ActivePlayer[] = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const p = candidates[i];
      if (p.stealthMode && p.convoyId !== player.convoyId) continue;
      if (player.blockedIds.has(p.id) || p.blockedIds.has(player.id)) continue;
      out.push(p);
    }
    return out;
  }

  private broadcastSpatialTick(): void {
    if (this.playersById.size === 0) return;
    const now = this.getNow();
    const onlineCount = this.playersById.size;

    for (const player of this.playersById.values()) {
      const nearby = this.getVisiblePeersFor(player);
      const nextIds = new Set<string>();
      const upserts = [];
      for (let i = 0; i < nearby.length; i += 1) {
        const peer = nearby[i];
        nextIds.add(peer.id);
        upserts.push(this.toPeerSnapshot(peer, now));
      }

      const removed: string[] = [];
      for (const prevId of player.visiblePeerIds) {
        if (!nextIds.has(prevId)) removed.push(prevId);
      }

      if (upserts.length > 0 || removed.length > 0) {
        player.visiblePeerIds = nextIds;
        this.sendJson(player.conn, {
          type: 'peers',
          onlineCount,
          upserts,
          removed,
        });
      }
    }
  }

  public sweepStaleSessions(): number {
    const now = this.getNow();
    let evicted = 0;
    for (const player of Array.from(this.playersById.values())) {
      if (now - player.lastSeenAtMs > this.staleTimeoutMs) {
        player.conn.close(4000, 'heartbeat_timeout');
        this.handleDisconnect(player.conn.id);
        evicted += 1;
      } else if (now - player.lastSeenAtMs > this.staleTimeoutMs * 0.45) {
        player.conn.sendPing();
      }
    }
    return evicted;
  }

  private handleDisconnect(connId: string): void {
    const player = this.playerByConnId.get(connId);
    if (!player) return;

    this.playerByConnId.delete(connId);
    if (this.playersById.get(player.id) === player) {
      this.playersById.delete(player.id);
    }
    if (player.accountUserId && this.playerByAccountId.get(player.accountUserId) === player) {
      this.playerByAccountId.delete(player.accountUserId);
    }
    this.grid.remove(player.id);
    this.removePlayerFromConvoy(player);

    // Notify anyone who currently saw this player immediately (zero ghost vehicles!)
    const onlineCount = this.playersById.size;
    for (const other of this.playersById.values()) {
      if (other.visiblePeerIds.delete(player.id)) {
        this.sendJson(other.conn, {
          type: 'peers',
          onlineCount,
          upserts: [],
          removed: [player.id],
        });
      }
    }
    this.bus.publish('mp:leave', { playerId: player.id });
  }
}
