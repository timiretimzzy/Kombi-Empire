/**
 * KE-MP1 — Shared Pure-TS Multiplayer Protocol & Constants
 * --------------------------------------------------------
 * Compact JSON-over-WebSocket message contracts shared conceptually between the
 * authoritative Node.js server (`server/src/multiplayer/`) and browser client
 * (`src/game/multiplayer/mpClient.ts`). ZERO Three.js / DOM dependencies.
 */

export type MpVehicleModel = 'h100' | 'h200' | 'quantum' | 'coaster';
export type MpIndicatorState = 'none' | 'left' | 'right' | 'hazard';
export type MpVehicleActionKind = 'horn' | 'flash_lights' | 'wave';
export type MpChatScope = 'local' | 'convoy';
export type MpChallengeKind = 'reach_destination' | 'drive_together' | 'smooth_cruise';

export const MP_QUICK_MESSAGES = Object.freeze([
  { id: 'sharp', text: 'Sharp sharp!' },
  { id: 'huya', text: 'Huya tiende — follow me!' },
  { id: 'rezende', text: 'Meet at Rezende Rank!' },
  { id: 'mbare', text: 'Heading to Mbare Musika!' },
  { id: 'zrp', text: 'Heads up, ZRP checkpoint ahead!' },
  { id: 'convoy', text: 'Join my convoy!' },
] as const);

export type MpQuickMessageId = (typeof MP_QUICK_MESSAGES)[number]['id'];

export const MP_CONSTANTS = Object.freeze({
  TICK_HZ: 10,
  INTEREST_RADIUS_M: 650,
  PROXIMITY_INTERACT_RADIUS_M: 180,
  NAMEPLATE_VISIBLE_RADIUS_M: 165,
  CELL_SIZE_M: 250,
  HEARTBEAT_INTERVAL_MS: 8_000,
  STALE_TIMEOUT_MS: 20_000,
  MAX_CONVOY_MEMBERS: 8,
  MAX_SPEED_MS: 54, // ~194 km/h hard plausibility cap (HiAce max ~135 km/h)
  MAX_STEP_JUMP_M: 95,
  INTERPOLATION_DELAY_MS: 110,
});

export interface MpPeerSnapshot {
  readonly id: string;
  readonly name: string;
  readonly model: MpVehicleModel;
  readonly colorHex: string;
  readonly plate: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly h: number; // headingRad
  readonly spd: number; // speedMs
  readonly pitch: number; // chassisPitchRad
  readonly steer: number; // steerAngleRad
  readonly brk: boolean;
  readonly lights: boolean;
  readonly ind: MpIndicatorState;
  readonly parked: boolean;
  readonly road?: string;
  readonly district?: string;
  readonly convoyId?: string | null;
  readonly t: number; // server timestamp ms
}

export interface MpConvoyMember {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly isLeader: boolean;
}

export interface MpConvoyState {
  readonly id: string;
  readonly leaderId: string;
  readonly leaderName: string;
  readonly members: readonly MpConvoyMember[];
}

export interface MpChallengeState {
  readonly id: string;
  readonly kind: MpChallengeKind;
  readonly status: 'active' | 'completed' | 'cancelled';
  readonly hostId: string;
  readonly hostName: string;
  readonly participants: ReadonlyArray<{ id: string; name: string; finishedAt?: number | null }>;
  readonly destName: string;
  readonly destX: number;
  readonly destZ: number;
  readonly startedAt: number;
  readonly winnerName?: string | null;
}

export interface MpChatMessage {
  readonly id: string;
  readonly scope: MpChatScope;
  readonly fromId: string;
  readonly fromName: string;
  readonly text: string;
  readonly quickId?: string;
  readonly ts: number;
}

export interface MpVehicleEvent {
  readonly type: MpVehicleActionKind;
  readonly fromId: string;
  readonly fromName: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly targetId?: string;
  readonly ts: number;
}

export interface MpPublicProfile {
  readonly playerId: string;
  readonly displayName: string;
  readonly vehicleModel: MpVehicleModel;
  readonly plateText: string;
  readonly district: string;
  readonly roadName: string;
  readonly convoyId: string | null;
  readonly onlineSeconds: number;
}

export type MpClientToServerMessage =
  | {
      type: 'hello';
      displayName?: string;
      vehicleModel?: MpVehicleModel;
      colorHex?: string;
      plateText?: string;
      x: number;
      y: number;
      z: number;
      h: number;
      reconnectToken?: string;
      stealthMode?: boolean;
      district?: string;
      road?: string;
    }
  | {
      type: 'state';
      t: number;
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
    }
  | { type: 'ping'; t: number }
  | { type: 'vehicle_action'; action: MpVehicleActionKind; targetId?: string }
  | { type: 'chat'; scope: MpChatScope; text?: string; quickId?: MpQuickMessageId }
  | {
      type: 'convoy';
      op: 'invite' | 'accept' | 'decline' | 'leave';
      targetId?: string;
      convoyId?: string;
    }
  | {
      type: 'challenge';
      op: 'propose' | 'accept' | 'decline' | 'cancel';
      targetId?: string;
      challengeId?: string;
      kind?: MpChallengeKind;
      destName?: string;
      destX?: number;
      destZ?: number;
    }
  | {
      type: 'social';
      op: 'profile' | 'mute' | 'unmute' | 'block' | 'report' | 'stealth';
      targetId?: string;
      reason?: string;
      stealthMode?: boolean;
    };

export type MpServerToClientMessage =
  | {
      type: 'welcome';
      playerId: string;
      displayName: string;
      reconnectToken: string;
      onlineCount: number;
      serverTime: number;
      tickHz: number;
    }
  | {
      type: 'snapshot';
      onlineCount: number;
      peers: MpPeerSnapshot[];
      convoy: MpConvoyState | null;
      challenge: MpChallengeState | null;
    }
  | {
      type: 'peers';
      onlineCount: number;
      upserts: MpPeerSnapshot[];
      removed: string[];
    }
  | { type: 'event'; event: MpVehicleEvent }
  | { type: 'chat'; message: MpChatMessage }
  | {
      type: 'convoy_update';
      convoy: MpConvoyState | null;
      invite?: { convoyId: string; fromId: string; fromName: string };
    }
  | {
      type: 'challenge_update';
      challenge: MpChallengeState | null;
      invite?: {
        challengeId: string;
        fromId: string;
        fromName: string;
        kind: MpChallengeKind;
        destName: string;
      };
    }
  | { type: 'profile'; profile: MpPublicProfile }
  | { type: 'pong'; t: number; serverTime: number }
  | { type: 'error'; code: string; message: string };
