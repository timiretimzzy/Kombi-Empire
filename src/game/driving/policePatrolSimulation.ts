import type { SpeedEnforcementSource } from './speedEnforcement';
import type { WorldActivityProfile } from './worldActivityTypes';
import type { MetropolitanDistrictId } from '../world/metropolitanHarare';

/**
 * KE-LIFE1 pure-TS police patrol simulation.
 *
 * Bounded, deterministic, visible patrol lifecycles. Patrols are observation
 * sources compatible with Lane A's observeSpeedEnforcement input shape, but this
 * module never creates fines or mutates cash. Spatial pooling keeps allocations
 * bounded by reusing patrol slots.
 */

export interface PolicePatrolAgent {
  id: string;
  slotIndex: number;
  active: boolean;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  headingRad: number;
  speedMs: number;
  /** Remaining life in seconds; patrol despawns when <= 0. */
  lifeSec: number;
  /** Total assigned life for deterministic lifecycle assertions. */
  maxLifeSec: number;
  /** Observation radius in meters for speed checks. */
  observationRadiusM: number;
  source: SpeedEnforcementSource;
}

export interface PolicePatrolSimulationOptions {
  maxPatrols?: number;
  seed?: number;
}

export interface PolicePatrolUpdateInput {
  dt: number;
  playerX: number;
  playerZ: number;
  districtId: MetropolitanDistrictId;
  activity: Pick<WorldActivityProfile, 'enforcementPresence' | 'hourBucket' | 'congestion'>;
  /** Optional road anchor points for deterministic spawn placement. */
  roadAnchors?: ReadonlyArray<{ x: number; z: number; headingRad?: number }>;
}

export interface PolicePatrolObservationCandidate {
  patrol: PolicePatrolAgent;
  distanceM: number;
  source: SpeedEnforcementSource;
  activity: Pick<WorldActivityProfile, 'enforcementPresence'>;
}

const DEFAULT_MAX_PATROLS = 6;
const ABSOLUTE_MAX_PATROLS = 12;
const MIN_SPAWN_DISTANCE_M = 70;
const MAX_SPAWN_DISTANCE_M = 260;
const DESPAWN_DISTANCE_M = 420;
const MIN_LIFE_SEC = 18;
const MAX_LIFE_SEC = 45;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function createDeterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function hashString(value: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function presenceTargetCount(presence: number, maxPatrols: number): number {
  const p = clamp01(presence);
  if (p < 0.15) return 0;
  if (p < 0.35) return Math.min(1, maxPatrols);
  if (p < 0.6) return Math.min(2, maxPatrols);
  if (p < 0.8) return Math.min(3, maxPatrols);
  return Math.min(maxPatrols, 4);
}

function lifecycleForPresence(presence: number, rand: () => number): number {
  const p = clamp01(presence);
  const base = MIN_LIFE_SEC + (MAX_LIFE_SEC - MIN_LIFE_SEC) * (0.35 + p * 0.45);
  const jitter = (rand() - 0.5) * 8;
  return clamp(base + jitter, MIN_LIFE_SEC, MAX_LIFE_SEC);
}

function speedForCongestion(congestion: WorldActivityProfile['congestion'], rand: () => number): number {
  const base = congestion === 'heavy' ? 8 : congestion === 'moderate' ? 12 : 15;
  return clamp(base + (rand() - 0.5) * 3, 5, 18);
}

function patrolName(districtId: MetropolitanDistrictId, slot: number): string {
  const label = districtId.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  return `ZRP Patrol — ${label} Unit ${slot + 1}`;
}

export class PolicePatrolSimulation {
  public readonly agents: PolicePatrolAgent[];
  private readonly maxPatrols: number;
  private rand: () => number;
  private spawnSerial = 0;
  private lastDistrictId: MetropolitanDistrictId | null = null;

  constructor(options: PolicePatrolSimulationOptions = {}) {
    this.maxPatrols = clamp(Math.floor(options.maxPatrols ?? DEFAULT_MAX_PATROLS), 1, ABSOLUTE_MAX_PATROLS);
    this.rand = createDeterministicRand(options.seed ?? 20260429);
    this.agents = Array.from({ length: this.maxPatrols }, (_, slotIndex) => this.createEmptySlot(slotIndex));
  }

  public reset(seed?: number): void {
    const rand = createDeterministicRand(seed ?? 20260429);
    this.spawnSerial = 0;
    this.lastDistrictId = null;
    for (let i = 0; i < this.agents.length; i += 1) {
      this.agents[i] = this.createEmptySlot(i);
    }
    // Replace RNG state by advancing a local copy? Simpler to recreate via closure; keep deterministic by storing new rand.
    (this as unknown as { rand: () => number }).rand = rand;
  }

  public getActivePatrols(): readonly PolicePatrolAgent[] {
    return this.agents.filter((a) => a.active);
  }

  public getObservationCandidates(
    playerX: number,
    playerZ: number,
    activity: Pick<WorldActivityProfile, 'enforcementPresence'>
  ): PolicePatrolObservationCandidate[] {
    const presence = clamp01(activity.enforcementPresence);
    if (presence <= 0) return [];
    const out: PolicePatrolObservationCandidate[] = [];
    for (const patrol of this.agents) {
      if (!patrol.active) continue;
      const distanceM = Math.hypot(patrol.x - playerX, patrol.z - playerZ);
      if (distanceM <= patrol.observationRadiusM) {
        out.push({
          patrol,
          distanceM,
          source: patrol.source,
          activity: { enforcementPresence: presence },
        });
      }
    }
    out.sort((a, b) => a.distanceM - b.distanceM || a.patrol.slotIndex - b.patrol.slotIndex);
    return out;
  }

  public update(input: PolicePatrolUpdateInput): void {
    const dt = clamp(Number.isFinite(input.dt) ? input.dt : 0, 0, 0.25);
    const presence = clamp01(input.activity.enforcementPresence);
    const districtId = input.districtId;
    if (this.lastDistrictId !== districtId) {
      // District transition: retire patrols that are too far/old to avoid cross-district ghosts.
      for (const patrol of this.agents) {
        if (!patrol.active) continue;
        if (patrol.districtId !== districtId) {
          patrol.lifeSec = Math.min(patrol.lifeSec, 4);
        }
      }
      this.lastDistrictId = districtId;
    }

    // Lifecycle + movement
    for (const patrol of this.agents) {
      if (!patrol.active) continue;
      patrol.lifeSec -= dt;
      const distToPlayer = Math.hypot(patrol.x - input.playerX, patrol.z - input.playerZ);
      if (patrol.lifeSec <= 0 || distToPlayer > DESPAWN_DISTANCE_M) {
        this.deactivate(patrol);
        continue;
      }
      patrol.x += Math.sin(patrol.headingRad) * patrol.speedMs * dt;
      patrol.z += Math.cos(patrol.headingRad) * patrol.speedMs * dt;
      // Gentle deterministic drift to avoid static points.
      patrol.headingRad += (this.rand() - 0.5) * 0.12 * dt;
    }

    const target = presenceTargetCount(presence, this.maxPatrols);
    let activeCount = 0;
    for (const patrol of this.agents) if (patrol.active) activeCount += 1;

    // Despawn excess patrols deterministically (oldest remaining life first among farthest).
    if (activeCount > target) {
      const active = this.agents.filter((p) => p.active);
      active.sort((a, b) => a.lifeSec - b.lifeSec || b.slotIndex - a.slotIndex);
      for (const patrol of active) {
        if (activeCount <= target) break;
        this.deactivate(patrol);
        activeCount -= 1;
      }
    }

    // Spawn missing patrols into pooled slots.
    for (let i = 0; i < this.agents.length && activeCount < target; i += 1) {
      const slot = this.agents[i];
      if (slot.active) continue;
      if (this.activateSlot(slot, input, presence)) {
        activeCount += 1;
      }
    }
  }

  private createEmptySlot(slotIndex: number): PolicePatrolAgent {
    return {
      id: `zrp_patrol_slot_${slotIndex}`,
      slotIndex,
      active: false,
      districtId: 'cbd',
      x: 0,
      z: 0,
      headingRad: 0,
      speedMs: 0,
      lifeSec: 0,
      maxLifeSec: 0,
      observationRadiusM: 34,
      source: {
        id: `zrp_patrol_slot_${slotIndex}`,
        name: patrolName('cbd', slotIndex),
        kind: 'mobile_patrol',
      },
    };
  }

  private deactivate(patrol: PolicePatrolAgent): void {
    patrol.active = false;
    patrol.lifeSec = 0;
    patrol.maxLifeSec = 0;
    patrol.speedMs = 0;
  }

  private activateSlot(
    slot: PolicePatrolAgent,
    input: PolicePatrolUpdateInput,
    presence: number
  ): boolean {
    const spawn = this.pickSpawnPoint(input);
    if (!spawn) return false;
    const lifeSec = lifecycleForPresence(presence, this.rand);
    slot.active = true;
    slot.districtId = input.districtId;
    slot.x = spawn.x;
    slot.z = spawn.z;
    slot.headingRad = spawn.headingRad;
    slot.speedMs = speedForCongestion(input.activity.congestion, this.rand);
    slot.lifeSec = lifeSec;
    slot.maxLifeSec = lifeSec;
    slot.observationRadiusM = 30 + clamp01(presence) * 10;
    this.spawnSerial += 1;
    slot.source = {
      id: `zrp_mobile_${input.districtId}_${slot.slotIndex}_${this.spawnSerial}`,
      name: patrolName(input.districtId, slot.slotIndex),
      kind: 'mobile_patrol',
    };
    slot.id = slot.source.id;
    return true;
  }

  private pickSpawnPoint(input: PolicePatrolUpdateInput): { x: number; z: number; headingRad: number } | null {
    const anchors = input.roadAnchors ?? [];
    for (let i = 0; i < anchors.length; i += 1) {
      const idx = Math.floor(this.rand() * anchors.length);
      const anchor = anchors[idx];
      const dx = anchor.x - input.playerX;
      const dz = anchor.z - input.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < MIN_SPAWN_DISTANCE_M || dist > MAX_SPAWN_DISTANCE_M) continue;
      const heading = typeof anchor.headingRad === 'number' ? anchor.headingRad : this.rand() * Math.PI * 2;
      return { x: anchor.x, z: anchor.z, headingRad: heading };
    }

    for (let tries = 0; tries < 12; tries += 1) {
      const angle = this.rand() * Math.PI * 2;
      const radius = MIN_SPAWN_DISTANCE_M + this.rand() * (MAX_SPAWN_DISTANCE_M - MIN_SPAWN_DISTANCE_M);
      const x = input.playerX + Math.cos(angle) * radius;
      const z = input.playerZ + Math.sin(angle) * radius;
      const heading = angle + Math.PI + (this.rand() - 0.5) * 0.7;
      const dist = Math.hypot(x - input.playerX, z - input.playerZ);
      if (dist >= MIN_SPAWN_DISTANCE_M) {
        return { x, z, headingRad: heading };
      }
    }
    return null;
  }
}

export function getPatrolSources(patrols: readonly PolicePatrolAgent[]): SpeedEnforcementSource[] {
  return patrols.filter((p) => p.active).map((p) => p.source);
}

export function deterministicPatrolSeed(districtId: MetropolitanDistrictId, minuteOfDay: number, salt = 0): number {
  const minute = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  let seed = hashString(districtId) ^ Math.imul(minute + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  seed ^= seed >>> 16;
  seed = Math.imul(seed, 0x7feb352d) >>> 0;
  seed ^= seed >>> 15;
  seed = Math.imul(seed, 0x846ca68b) >>> 0;
  seed ^= seed >>> 16;
  return seed >>> 0;
}
