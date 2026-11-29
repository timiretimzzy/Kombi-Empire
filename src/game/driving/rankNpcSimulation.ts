import { SeededRng, type SeededRngState } from '../simulation/prng';
import {
  HARARE_OPEN_WORLD,
  sampleHarareRoadSurface,
  type HarareWorldPoi,
} from '../world/harareOpenWorldMap';
import type { MetropolitanDistrictId } from '../world/metropolitanHarare';
import type { WorldActivityProfile } from './worldActivityTypes';

/**
 * KE-LIFE1 Lane F — bounded rank / commercial street-life simulation.
 * --------------------------------------------------------------------
 * Pure TypeScript, deterministic, runtime-only NPC presence for Harare ranks,
 * bus stops, ZRP checkpoints and forecourts. This module deliberately:
 *
 *   - has ZERO Three.js / DOM / Canvas / window / document / Math.random usage;
 *   - never reads or mutates SimulationEngine, cash, Save V12 or serializer state;
 *   - never touches traffic AI, vehicle physics, the driving controller or HUD;
 *   - consumes the shared `WorldActivityProfile` contract and read-only POIs;
 *   - reuses a fixed agent pool with stable per-slot ownership, so revisiting a
 *     rank reproduces the same people and no per-frame object churn occurs.
 *
 * The simulation produces explicit poses for a separate presentation module.
 * It does not decide fares, board passengers, levy fines or change any economy.
 */

export type RankNpcRole =
  | 'mahwindi'
  | 'vendor'
  | 'pedestrian'
  | 'zrp_officer'
  | 'council_officer';

export type RankNpcActivity = 'idle' | 'walking' | 'serving' | 'patrolling';
export type RankNpcPose = 'idle' | 'walk';

export const RANK_NPC_ROLES: readonly RankNpcRole[] = [
  'mahwindi',
  'vendor',
  'pedestrian',
  'zrp_officer',
  'council_officer',
];

export interface RankNpcAgent {
  id: string;
  role: RankNpcRole;
  activity: RankNpcActivity;
  pose: RankNpcPose;
  /** Stable POI/slot identity; reused when the player returns to the same rank. */
  anchorId: string;
  anchorX: number;
  anchorZ: number;
  anchorRadiusMeters: number;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  /** Three.js-style world heading: forward = (sin(h), cos(h)). */
  headingRad: number;
  speedMs: number;
  /** 0..1 gait/phase hint for presentation only; never drives gameplay. */
  phase01: number;
  tintHex: string;
  slot: number;
  /** Deterministic per-agent RNG state for wander/phase continuity. */
  rngState: SeededRngState;
}

export interface RankNpcRoadSample {
  onRoad: boolean;
  onShoulder?: boolean;
  oneway: boolean;
  widthMeters: number;
  pointOnCenterline: { x: number; z: number };
  tangent: { x: number; z: number };
  /** Signed offset relative to segment tangent: positive = left of travel. */
  signedLateralOffset?: number;
}

export interface RankNpcPlayerPose {
  x: number;
  z: number;
  headingRad: number;
}

export interface RankNpcSimulationConfig {
  /** Master seed; combined deterministically with each POI/slot key. */
  seed?: number;
  /** Hard global cap on simultaneously active NPCs. */
  maxAgents?: number;
  /** Only rank/POI anchors within this distance of the player are considered. */
  activationRadiusMeters?: number;
  /** Active agents beyond this distance are returned to the pool. */
  retentionRadiusMeters?: number;
  /** No new NPC may appear inside the player's forward cone within this distance. */
  frontClearanceMeters?: number;
  /** Absolute minimum spawn distance from the player, any direction. */
  minPlayerDistanceMeters?: number;
  /** Read-only POI list; defaults to the live HARARE_OPEN_WORLD POIs. */
  pois?: readonly HarareWorldPoi[];
  /** Injectable sampler for tests; defaults to sampleHarareRoadSurface. */
  roadSampler?: (x: number, z: number) => RankNpcRoadSample;
}

interface SlotSpec {
  anchor: HarareWorldPoi;
  role: RankNpcRole;
  slot: number;
  x: number;
  z: number;
  headingRad: number;
}

const DEFAULT_NEUTRAL_PROFILE: WorldActivityProfile = {
  districtId: 'cbd',
  minuteOfDay: 720,
  hourBucket: 'midday',
  weather: 'dry',
  congestion: 'moderate',
  rankActivity: 0.4,
  streetActivity: 0.45,
  enforcementPresence: 0.25,
};

const HOUR_FACTORS: Record<WorldActivityProfile['hourBucket'], number> = {
  dawn: 0.72,
  morning_peak: 1.15,
  midday: 0.95,
  afternoon: 1.05,
  evening_peak: 1.12,
  night: 0.32,
};

const WEATHER_FACTORS: Record<WorldActivityProfile['weather'], number> = {
  dry: 1,
  light_rain: 0.78,
  heavy_rain: 0.52,
};

const CONGESTION_FACTORS: Record<WorldActivityProfile['congestion'], number> = {
  quiet: 0.86,
  moderate: 1,
  heavy: 1.1,
};

const ROLE_TINTS: Record<RankNpcRole, string> = {
  mahwindi: '#FFE7C2',
  vendor: '#F3DFA8',
  pedestrian: '#FFFFFF',
  zrp_officer: '#C6D9EA',
  council_officer: '#D8E6C8',
};

const ROLE_CAPS: Record<RankNpcRole, number> = {
  mahwindi: 4,
  vendor: 3,
  pedestrian: 6,
  zrp_officer: 3,
  council_officer: 2,
};

const CELL_SIZE_METERS = 32;
const FORWARD_CONE_COS = 0.4; // ~66 degrees either side of player forward
const MAX_AGENTS_PER_ANCHOR = 18; // Sum of ROLE_CAPS; keeps all five roles available at a busy rank.

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function stableHash(text: string, seed: number): number {
  let h = (2166136261 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function defaultRoadSampler(x: number, z: number): RankNpcRoadSample {
  const s = sampleHarareRoadSurface(x, z, false);
  return {
    onRoad: s.onRoad,
    onShoulder: s.onShoulder,
    oneway: s.oneway,
    widthMeters: s.segment.widthMeters,
    pointOnCenterline: s.pointOnCenterline,
    tangent: s.tangent,
    signedLateralOffset: s.signedLateralOffset,
  };
}

function lateralOffsetOf(sample: RankNpcRoadSample, x: number, z: number): number {
  if (typeof sample.signedLateralOffset === 'number' && Number.isFinite(sample.signedLateralOffset)) {
    return sample.signedLateralOffset;
  }
  const dx = x - sample.pointOnCenterline.x;
  const dz = z - sample.pointOnCenterline.z;
  return dx * sample.tangent.z - dz * sample.tangent.x;
}

/**
 * A placement is one-way-safe when the NPC is off the legal single-direction
 * carriageway. On a one-way street every NPC is pushed onto a footpath at least
 * 1.2 m beyond the paved half-width; two-way streets use the same footpath test.
 */
export function isRankNpcOneWaySafe(
  x: number,
  z: number,
  sampler?: (x: number, z: number) => RankNpcRoadSample
): boolean {
  const sample = (sampler ?? defaultRoadSampler)(x, z);
  const halfWidth = Math.max(0.5, sample.widthMeters) * 0.5;
  return Math.abs(lateralOffsetOf(sample, x, z)) >= halfWidth + 1.2;
}

function isForwardOfPlayer(pose: RankNpcPlayerPose, x: number, z: number): boolean {
  const dx = x - pose.x;
  const dz = z - pose.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return false;
  const dot = dx * Math.sin(pose.headingRad) + dz * Math.cos(pose.headingRad);
  return dot / d > FORWARD_CONE_COS;
}

function activityFactor(profile: WorldActivityProfile): number {
  const hour = HOUR_FACTORS[profile.hourBucket] ?? 1;
  const weather = WEATHER_FACTORS[profile.weather] ?? 1;
  const congestion = CONGESTION_FACTORS[profile.congestion] ?? 1;
  return hour * weather * congestion;
}

function desiredCount(
  role: RankNpcRole,
  poi: HarareWorldPoi,
  profile: WorldActivityProfile,
  scale: number
): number {
  const rank = clamp01(profile.rankActivity);
  const street = clamp01(profile.streetActivity);
  const enforcement = clamp01(profile.enforcementPresence);
  const commercial =
    poi.kind === 'rank_bay'
      ? 1.25
      : poi.kind === 'bus_stop'
        ? 0.95
        : poi.kind === 'zrp_checkpoint'
          ? 0.35
          : 0.45;

  let raw: number;
  switch (role) {
    case 'mahwindi':
      raw = rank * 3.1 * commercial;
      break;
    case 'vendor':
      raw = street * 2.3 * commercial;
      break;
    case 'pedestrian':
      raw = (street * 0.8 + rank * 0.35) * 3.4 * commercial;
      break;
    case 'zrp_officer':
      raw = enforcement * (poi.kind === 'zrp_checkpoint' ? 3.2 : poi.kind === 'rank_bay' ? 0.9 : 0.25);
      break;
    case 'council_officer':
      raw =
        enforcement *
        street *
        (poi.kind === 'rank_bay' || poi.kind === 'bus_stop' ? 1.45 : 0.35);
      break;
  }
  const count = Math.round(raw * activityFactor(profile) * scale);
  return Math.max(0, Math.min(ROLE_CAPS[role], count));
}

function isRankPoi(poi: HarareWorldPoi): boolean {
  return (
    poi.kind === 'rank_bay' ||
    poi.kind === 'bus_stop' ||
    poi.kind === 'zrp_checkpoint' ||
    poi.kind === 'fuel_station' ||
    poi.kind === 'workshop'
  );
}

function cellKey(x: number, z: number): string {
  return `${Math.floor(x / CELL_SIZE_METERS)}_${Math.floor(z / CELL_SIZE_METERS)}`;
}

export class RankNpcSimulation {
  /** Dense, immutable-by-convention live view of active agents. */
  public readonly active: RankNpcAgent[] = [];
  private readonly pool: RankNpcAgent[] = [];
  private readonly free: number[] = [];
  private readonly slotOwners = new Map<string, RankNpcAgent>();
  /** Stable slot -> pool index binding, so revisiting a rank reuses the same object. */
  private readonly slotBindings = new Map<string, number>();
  private readonly grid = new Map<string, Set<RankNpcAgent>>();
  private readonly seed: number;
  private readonly maxAgents: number;
  private readonly activationRadius: number;
  private readonly retentionRadius: number;
  private readonly frontClearance: number;
  private readonly minPlayerDistance: number;
  private readonly fixedPois: readonly HarareWorldPoi[] | null;
  private readonly roadSampler: (x: number, z: number) => RankNpcRoadSample;
  private disposed = false;

  constructor(config: RankNpcSimulationConfig = {}) {
    this.seed = (config.seed ?? 20261129) >>> 0;
    this.maxAgents = Math.max(1, Math.min(96, config.maxAgents ?? 48));
    this.activationRadius = Math.max(20, config.activationRadiusMeters ?? 150);
    this.retentionRadius = Math.max(
      this.activationRadius,
      config.retentionRadiusMeters ?? 220
    );
    this.frontClearance = Math.max(4, config.frontClearanceMeters ?? 32);
    this.minPlayerDistance = Math.max(2, config.minPlayerDistanceMeters ?? 14);
    this.fixedPois = config.pois ?? null;
    this.roadSampler = config.roadSampler ?? defaultRoadSampler;

    for (let i = 0; i < this.maxAgents; i += 1) {
      this.pool.push({
        id: `rank_npc_${i}`,
        role: 'pedestrian',
        activity: 'idle',
        pose: 'idle',
        anchorId: '',
        anchorX: 0,
        anchorZ: 0,
        anchorRadiusMeters: 0,
        districtId: 'cbd',
        x: 0,
        z: 0,
        headingRad: 0,
        speedMs: 0,
        phase01: 0,
        tintHex: ROLE_TINTS.pedestrian,
        slot: 0,
        rngState: { seed: this.seed, state: this.seed },
      });
      this.free.push(i);
    }
  }

  public get activeCount(): number {
    return this.active.length;
  }

  public get poolSize(): number {
    return this.pool.length;
  }

  /** Advances deterministic activation, pooling and local wander. */
  public update(
    dt: number,
    player: RankNpcPlayerPose,
    profile?: WorldActivityProfile,
    pois?: readonly HarareWorldPoi[]
  ): void {
    if (this.disposed) return;
    const step = Math.max(0, Math.min(0.12, Number.isFinite(dt) ? dt : 0));
    const allPois = pois ?? this.fixedPois ?? HARARE_OPEN_WORLD.pois;

    const anchors = allPois
      .filter(isRankPoi)
      .map((poi) => ({ poi, distance: Math.hypot(poi.x - player.x, poi.z - player.z) }))
      .filter((entry) => entry.distance <= this.retentionRadius)
      .sort((a, b) => a.distance - b.distance);

    const wanted = new Map<string, SlotSpec>();
    for (const { poi } of anchors) {
      const anchorProfile = profile
        ? poi.districtId === profile.districtId
          ? profile
          : {
              ...profile,
              rankActivity: clamp01(profile.rankActivity) * 0.65,
              streetActivity: clamp01(profile.streetActivity) * 0.65,
              enforcementPresence: clamp01(profile.enforcementPresence) * 0.65,
            }
        : DEFAULT_NEUTRAL_PROFILE;

      let usedAtAnchor = 0;
      for (const role of RANK_NPC_ROLES) {
        const count = desiredCount(role, poi, anchorProfile, 1);
        for (let slot = 0; slot < count; slot += 1) {
          if (wanted.size >= this.maxAgents || usedAtAnchor >= MAX_AGENTS_PER_ANCHOR) break;
          const key = `${poi.id}|${role}|${slot}`;
          const pose = this.computeSlotPose(key, poi, role, slot);
          // Hard rule: never materialise a person inside the player's forward cone.
          if (this.isForbiddenSpawn(pose.x, pose.z, player)) continue;
          wanted.set(key, { anchor: poi, role, slot, ...pose });
          usedAtAnchor += 1;
        }
      }
    }

    // Release stale slots first so their objects return to the free list.
    for (const [key, agent] of [...this.slotOwners]) {
      const stillWanted = wanted.get(key);
      const tooFar = Math.hypot(agent.x - player.x, agent.z - player.z) > this.retentionRadius + 12;
      if (!stillWanted || tooFar) this.releaseSlot(key, agent);
    }

    // Activate desired slots using the fixed pool (identical object identities on return).
    for (const [key, spec] of wanted) {
      if (this.slotOwners.has(key) || this.free.length === 0) continue;
      const bound = this.slotBindings.get(key);
      const boundAt = bound === undefined ? -1 : this.free.indexOf(bound);
      const index = boundAt >= 0 ? this.free.splice(boundAt, 1)[0] : this.free.pop()!;
      if (bound === undefined) this.slotBindings.set(key, index);
      const agent = this.pool[index];
      agent.role = spec.role;
      agent.anchorId = spec.anchor.id;
      agent.anchorX = spec.anchor.x;
      agent.anchorZ = spec.anchor.z;
      agent.anchorRadiusMeters = spec.anchor.radiusMeters;
      agent.districtId = spec.anchor.districtId;
      agent.x = spec.x;
      agent.z = spec.z;
      agent.headingRad = spec.headingRad;
      agent.slot = spec.slot;
      agent.phase01 = (stableHash(key, this.seed) % 1000) / 1000;
      agent.tintHex = ROLE_TINTS[spec.role];

      const rng = new SeededRng(stableHash(`${key}|activity`, this.seed));
      const roll = rng.nextFloat();
      switch (spec.role) {
        case 'mahwindi':
          agent.activity = roll < 0.55 ? 'serving' : roll < 0.82 ? 'idle' : 'walking';
          break;
        case 'vendor':
          agent.activity = roll < 0.7 ? 'serving' : roll < 0.9 ? 'idle' : 'walking';
          break;
        case 'pedestrian':
          agent.activity = roll < 0.82 ? 'walking' : 'idle';
          break;
        case 'zrp_officer':
        case 'council_officer':
          agent.activity = roll < 0.75 ? 'patrolling' : 'idle';
          break;
      }
      agent.pose = agent.activity === 'walking' || agent.activity === 'patrolling' ? 'walk' : 'idle';
      agent.speedMs =
        agent.pose === 'walk'
          ? spec.role === 'pedestrian'
            ? 0.85 + rng.nextFloat() * 0.55
            : 0.5 + rng.nextFloat() * 0.45
          : 0;
      agent.rngState = rng.getState();

      this.slotOwners.set(key, agent);
      this.active.push(agent);
      this.gridAdd(agent);
    }

    for (const agent of this.active) {
      this.advance(agent, step, player);
    }
  }

  /** Agents in a world-space rectangle; used by callers for local culling/debug. */
  public getAgentsInRect(minX: number, maxX: number, minZ: number, maxZ: number): RankNpcAgent[] {
    const cx0 = Math.floor(minX / CELL_SIZE_METERS);
    const cx1 = Math.floor(maxX / CELL_SIZE_METERS);
    const cz0 = Math.floor(minZ / CELL_SIZE_METERS);
    const cz1 = Math.floor(maxZ / CELL_SIZE_METERS);
    const seen = new Set<RankNpcAgent>();
    const out: RankNpcAgent[] = [];
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get(`${cx}_${cz}`);
        if (!bucket) continue;
        for (const agent of bucket) {
          if (seen.has(agent)) continue;
          if (agent.x < minX || agent.x > maxX || agent.z < minZ || agent.z > maxZ) continue;
          seen.add(agent);
          out.push(agent);
        }
      }
    }
    return out;
  }

  /** Idempotent: returns every pooled object, clears all spatial indexes. */
  public dispose(): void {
    if (this.disposed) return;
    for (const [key, agent] of [...this.slotOwners]) this.releaseSlot(key, agent);
    this.active.length = 0;
    this.slotOwners.clear();
    this.slotBindings.clear();
    this.grid.clear();
    this.free.length = 0;
    for (let i = 0; i < this.pool.length; i += 1) this.free.push(i);
    this.disposed = true;
  }

  private computeSlotPose(
    key: string,
    poi: HarareWorldPoi,
    role: RankNpcRole,
    slot: number
  ): { x: number; z: number; headingRad: number } {
    const rng = new SeededRng(stableHash(`${key}|placement`, this.seed));
    const angle = rng.nextFloat() * Math.PI * 2;
    const radialFactor =
      role === 'vendor' || role === 'zrp_officer' || role === 'council_officer'
        ? 0.25 + rng.nextFloat() * 0.45
        : 0.35 + rng.nextFloat() * 0.65;
    const radius = Math.max(2.5, poi.radiusMeters * radialFactor) + slot * 0.35;
    let x = poi.x + Math.cos(angle) * radius;
    let z = poi.z + Math.sin(angle) * radius;
    let headingRad = angle + Math.PI + (rng.nextFloat() - 0.5) * 0.8;

    const sample = this.roadSampler(x, z);
    const lateral = lateralOffsetOf(sample, x, z);
    const halfWidth = Math.max(0.5, sample.widthMeters) * 0.5;
    if (
      sample.onRoad ||
      sample.onShoulder ||
      Math.abs(lateral) < halfWidth + 1.2 ||
      (sample.oneway && lateral > 0)
    ) {
      // One-way streets: use the RIGHT footpath (negative left-normal offset),
      // never the legal single-direction traffic lane. Two-way streets pick the
      // nearest footpath deterministically.
      const side = sample.oneway ? -1 : lateral < 0 ? -1 : 1;
      const target = side * (halfWidth + 1.6 + rng.nextFloat() * 0.6);
      const leftX = sample.tangent.z;
      const leftZ = -sample.tangent.x;
      const along = (rng.nextFloat() - 0.5) * 3;
      x = sample.pointOnCenterline.x + leftX * target + sample.tangent.x * along;
      z = sample.pointOnCenterline.z + leftZ * target + sample.tangent.z * along;
      headingRad =
        Math.atan2(sample.tangent.x * side, sample.tangent.z * side) +
        (rng.nextFloat() - 0.5) * 0.7;
    }
    return { x, z, headingRad };
  }

  private isForbiddenSpawn(x: number, z: number, player: RankNpcPlayerPose): boolean {
    const distance = Math.hypot(x - player.x, z - player.z);
    if (distance < this.minPlayerDistance) return true;
    return distance < this.frontClearance && isForwardOfPlayer(player, x, z);
  }

  private advance(agent: RankNpcAgent, dt: number, player: RankNpcPlayerPose): void {
    const rng = new SeededRng(agent.rngState);
    if (dt > 0 && (agent.activity === 'walking' || agent.activity === 'patrolling')) {
      if (rng.nextFloat() < dt * 0.55) {
        agent.headingRad += (rng.nextFloat() - 0.5) * 0.9;
      }
      const nx = agent.x + Math.sin(agent.headingRad) * agent.speedMs * dt;
      const nz = agent.z + Math.cos(agent.headingRad) * agent.speedMs * dt;
      const withinAnchor =
        Math.hypot(nx - agent.anchorX, nz - agent.anchorZ) <= agent.anchorRadiusMeters + 8;
      if (
        withinAnchor &&
        !this.isForbiddenSpawn(nx, nz, player) &&
        isRankNpcOneWaySafe(nx, nz, this.roadSampler)
      ) {
        this.gridRemove(agent);
        agent.x = nx;
        agent.z = nz;
        this.gridAdd(agent);
      } else {
        // Turn away from the rank edge / one-way carriageway / player front cone.
        agent.headingRad += Math.PI;
      }
    }
    const phaseSpeed = agent.pose === 'walk' ? 1.35 : 0.32;
    agent.phase01 = (agent.phase01 + dt * phaseSpeed) % 1;
    agent.rngState = rng.getState();
  }

  private releaseSlot(key: string, agent: RankNpcAgent): void {
    this.slotOwners.delete(key);
    this.gridRemove(agent);
    const at = this.active.indexOf(agent);
    if (at >= 0) this.active.splice(at, 1);
    agent.activity = 'idle';
    agent.pose = 'idle';
    agent.speedMs = 0;
    agent.anchorId = '';
    this.free.push(this.pool.indexOf(agent));
  }

  private gridAdd(agent: RankNpcAgent): void {
    const key = cellKey(agent.x, agent.z);
    let bucket = this.grid.get(key);
    if (!bucket) {
      bucket = new Set();
      this.grid.set(key, bucket);
    }
    bucket.add(agent);
  }

  private gridRemove(agent: RankNpcAgent): void {
    const bucket = this.grid.get(cellKey(agent.x, agent.z));
    if (!bucket) return;
    bucket.delete(agent);
    if (bucket.size === 0) this.grid.delete(cellKey(agent.x, agent.z));
  }
}
