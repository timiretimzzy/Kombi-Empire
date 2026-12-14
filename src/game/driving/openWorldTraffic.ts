import {
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
  type OpenWorldRoadSegment,
} from '../world/harareOpenWorldMap';
import {
  getRoadLaneLayout,
  sampleSegmentLanePose,
} from '../world/harareLaneGeometry';
import {
  sampleHarareElevationMeters,
  sampleHarareSurfacePitchRad,
} from '../world/harareElevation';
import {
  buildSmoothJunctionTurn,
  evaluateJunctionSignal,
  getJunctionDescriptor,
  getLegalOutgoingMoves,
  sampleSmoothTurnCurve,
  type SignalAspect,
  type SmoothTurnCurve,
  type TurnMovementKind,
} from './harareJunctionControl';
import type { ObstacleCircle } from './vehiclePhysics';
import type { WorldActivityProfile } from './worldActivityTypes';
import {
  isHeavyTrafficKind,
  pickTrafficKind,
  resolveTrafficProfile,
  type TrafficProfile,
  type TrafficProfileInput,
} from './trafficProfiles';

/**
 * Pure-TS Open-World Greater Harare Left-Hand Traffic Simulation (KE-GEO2 / ADR-027)
 * ----------------------------------------------------------------------------------
 * Single authoritative Harare traffic engine operating directly on the 1:1 KE-GEO1
 * OpenStreetMap road graph (59,486 segments, 374 mapped turn restrictions, 328 sectors).
 *
 * Capabilities:
 *   - Multi-lane Zimbabwean Left-Hand Traffic (`harareLaneGeometry.ts`)
 *   - Deterministic signalized junctions, clockwise LHT roundabouts & smooth Bézier turns
 *   - IDM-inspired car-following with per-driver pace variation (100% deterministic)
 *   - Harare-specific commuter kombi / ZUPCO bus kerbside boarding at ranks & bus stops
 *   - Pedestrian crossing yielding & blockage recovery (no permanent deadlocks)
 *   - Spatial hash grid (`60 m`) + Simulation LOD (`full` <= 220 m, `reduced` <= 560 m)
 *   - Pause / single-step / deterministic reseed diagnostics for the F8 inspector
 *
 * ZERO Three.js / DOM / Canvas / Math.random() imports.
 */

export type CivilianVehicleKind =
  | 'civ_honda_fit'
  | 'civ_corolla_sedan'
  | 'civ_hilux_bakkie'
  | 'civ_isuzu_truck'
  | 'civ_toyota_vitz'
  | 'civ_toyota_wish'
  | 'civ_zupco_bus';

export type TrafficAgentRole = 'commuter_kombi' | 'zupco_bus' | 'commercial' | 'private';

export type TrafficAgentState =
  | 'cruising'
  | 'turning'
  | 'yielding_signal'
  | 'yielding_roundabout'
  | 'yielding_vehicle'
  | 'yielding_pedestrian'
  | 'rank_boarding'
  | 'recovering_blockage';

export type TrafficSimLod = 'full' | 'reduced';

export interface CivilianTrafficAgent {
  id: string;
  kind: CivilianVehicleKind;
  role: TrafficAgentRole;
  colorHex: string;
  segmentId: string;
  reverse: boolean; // false = from->to, true = to->from (never true on oneway!)
  laneIndex: number;
  laneCount: number;
  distanceAlongSeg: number;
  x: number;
  y: number;
  z: number;
  headingRad: number;
  pitchRad: number;
  isBridgeDeck: boolean;
  speedMs: number;
  targetSpeedMs: number;
  driverPaceFactor: number;
  braking: boolean;
  collisionRadius: number;
  halfWidthMeters: number;
  state: TrafficAgentState;
  simLod: TrafficSimLod;
  followingDistanceM: number;
  lastSignalAspect: SignalAspect;
  plannedTurnKind: TurnMovementKind | null;
  blockedSeconds: number;
  boardingRemainingSec: number;
  boardingCooldownSec: number;
  /** Active smooth Bézier intersection transition (null while cruising along a segment). */
  turnCurve: SmoothTurnCurve | null;
  turnDistanceM: number;
}

export interface TrafficPedestrianHazard {
  readonly x: number;
  readonly z: number;
}

export interface OpenWorldTrafficUpdateOptions {
  profile?: TrafficProfileInput | WorldActivityProfile | TrafficProfile | null;
  pedestrians?: readonly TrafficPedestrianHazard[];
  playerHeadingRad?: number;
  /** Force step even while paused (used by F8 single-step debugger). */
  forceStep?: boolean;
}

export interface TrafficSimulationDiagnostics {
  readonly seed: number;
  readonly paused: boolean;
  readonly simTimeSeconds: number;
  readonly activeAgents: number;
  readonly fullLodCount: number;
  readonly reducedLodCount: number;
  readonly queuedAtSignalCount: number;
  readonly yieldingRoundaboutCount: number;
  readonly rankBoardingCount: number;
  readonly turningCount: number;
  readonly averageSpeedKmh: number;
  readonly districtId: string;
  readonly hourBucket: string;
}

const HARARE_PAINT_PALETTE: readonly string[] = [
  '#D6DCE3', // Silver metallic
  '#F1EFEA', // Pearl white
  '#3A424E', // Charcoal grey
  '#9E2F2B', // Deep crimson Fit/Vitz
  '#224C86', // Cobalt blue Corolla/Wish
  '#B88A44', // Champagne gold Hilux
  '#28593E', // Forest green
  '#5A6572', // Slate blue-grey
  '#7C462A', // Terracotta bronze
  '#1F2937', // Obsidian black
];

const VEHICLE_KINDS: readonly CivilianVehicleKind[] = [
  'civ_honda_fit',
  'civ_toyota_vitz',
  'civ_corolla_sedan',
  'civ_toyota_wish',
  'civ_hilux_bakkie',
  'civ_honda_fit',
  'civ_toyota_wish',
  'civ_isuzu_truck',
  'civ_zupco_bus',
];

const SPATIAL_CELL_M = 60;
const FULL_LOD_RADIUS_M = 220;
const RECYCLE_RADIUS_M = 760;

function createLcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function collisionRadiusForKind(kind: CivilianVehicleKind): number {
  switch (kind) {
    case 'civ_zupco_bus':
      return 2.65;
    case 'civ_isuzu_truck':
      return 2.25;
    case 'civ_hilux_bakkie':
      return 1.9;
    case 'civ_toyota_wish':
      return 1.75;
    default:
      return 1.6;
  }
}

function halfWidthForKind(kind: CivilianVehicleKind): number {
  switch (kind) {
    case 'civ_zupco_bus':
      return 1.25;
    case 'civ_isuzu_truck':
      return 1.15;
    case 'civ_hilux_bakkie':
      return 0.96;
    case 'civ_toyota_wish':
      return 0.9;
    default:
      return 0.86;
  }
}

function roleForKind(kind: CivilianVehicleKind): TrafficAgentRole {
  switch (kind) {
    case 'civ_zupco_bus':
      return 'zupco_bus';
    case 'civ_toyota_wish':
      return 'commuter_kombi';
    case 'civ_isuzu_truck':
      return 'commercial';
    default:
      return 'private';
  }
}

function speedMultiplierForKind(kind: CivilianVehicleKind): number {
  switch (kind) {
    case 'civ_zupco_bus':
      return 0.72;
    case 'civ_isuzu_truck':
      return 0.75;
    case 'civ_toyota_wish':
      return 0.94; // Harare commuter mushikashika / kombi pace
    default:
      return 0.86;
  }
}

function accelRateForKind(kind: CivilianVehicleKind): number {
  switch (kind) {
    case 'civ_zupco_bus':
      return 2.2;
    case 'civ_isuzu_truck':
      return 2.5;
    case 'civ_toyota_wish':
      return 4.4;
    default:
      return 4.0;
  }
}

function spatialKey(cx: number, cz: number): number {
  return ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
}

export class HarareOpenWorldTrafficAI {
  public readonly agents: CivilianTrafficAgent[] = [];
  private seedValue = 20260418;
  private rng = createLcg(20260418);
  private readonly baseMaxAgents: number;
  private maxAgents: number;
  private activeProfile: TrafficProfile | null = null;
  private lastHydratedVersion = -1;
  private simTimeSeconds = 0;
  private paused = false;
  private tickCounter = 0;
  private readonly spatialGrid = new Map<number, CivilianTrafficAgent[]>();

  constructor(maxAgents = 42, seed = 20260418) {
    this.baseMaxAgents = maxAgents;
    this.maxAgents = this.baseMaxAgents;
    this.seedValue = seed >>> 0;
    this.rng = createLcg(this.seedValue);
    this.seedInitialTraffic(0, 0);
  }

  public getSeed(): number {
    return this.seedValue;
  }

  public getSimTimeSeconds(): number {
    return this.simTimeSeconds;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public reseed(
    seed: number,
    focusX: number,
    focusZ: number,
    profileInput?: TrafficProfileInput | WorldActivityProfile | TrafficProfile | null
  ): void {
    this.seedValue = seed >>> 0;
    this.rng = createLcg(this.seedValue);
    this.simTimeSeconds = 0;
    this.tickCounter = 0;
    this.seedInitialTraffic(focusX, focusZ, profileInput);
  }

  public stepOnce(
    dt: number,
    playerX: number,
    playerZ: number,
    congestionFactor = 1.0,
    options?: OpenWorldTrafficUpdateOptions
  ): void {
    this.update(dt, playerX, playerZ, congestionFactor, options?.profile, {
      ...options,
      forceStep: true,
    });
  }

  public getActiveProfile(): TrafficProfile | null {
    return this.activeProfile ? { ...this.activeProfile, mix: { ...this.activeProfile.mix } } : null;
  }

  public setTrafficProfile(
    profile: TrafficProfileInput | WorldActivityProfile | TrafficProfile | null
  ): TrafficProfile | null {
    if (!profile) {
      this.activeProfile = null;
      this.maxAgents = this.baseMaxAgents;
      return null;
    }
    const resolved = this.resolveProfile(profile);
    this.activeProfile = resolved;
    this.maxAgents = Math.min(this.baseMaxAgents, resolved.maxAgents);
    this.trimToMaxAgents();
    return this.getActiveProfile();
  }

  private resolveProfile(
    profile: TrafficProfileInput | WorldActivityProfile | TrafficProfile
  ): TrafficProfile {
    const maybe = profile as TrafficProfile;
    if (
      typeof maybe.maxAgents === 'number' &&
      typeof maybe.targetAgents === 'number' &&
      typeof maybe.speedFactor === 'number' &&
      maybe.mix &&
      typeof maybe.minSpawnClearanceM === 'number'
    ) {
      return {
        ...maybe,
        maxAgents: Math.max(8, Math.min(72, Math.floor(maybe.maxAgents))),
        targetAgents: Math.max(6, Math.min(72, Math.floor(maybe.targetAgents))),
        speedFactor: Math.max(0.55, Math.min(1.12, maybe.speedFactor)),
        minSpawnClearanceM: Math.max(55, maybe.minSpawnClearanceM),
        minSpawnSpacingM: Math.max(12, maybe.minSpawnSpacingM),
        mix: { ...maybe.mix },
      };
    }
    return resolveTrafficProfile({
      ...(profile as TrafficProfileInput),
      baseMaxAgents: this.baseMaxAgents,
    });
  }

  private trimToMaxAgents(): void {
    if (this.agents.length <= this.maxAgents) return;
    this.agents.length = this.maxAgents;
  }

  public seedInitialTraffic(
    focusX: number,
    focusZ: number,
    profileInput?: TrafficProfileInput | WorldActivityProfile | TrafficProfile | null
  ): void {
    if (profileInput !== undefined) {
      this.setTrafficProfile(profileInput);
    }
    this.agents.length = 0;
    this.lastHydratedVersion = HARARE_OPEN_WORLD.dataVersion;
    const rawPool = this.getDrivableSegmentsNear(focusX, focusZ, 420);
    if (rawPool.length === 0) return;

    // Stratify deterministically by distance from focus so nearby full-LOD streets (<= 220 m)
    // always receive lively Harare traffic instead of clustering in the NW spatial-grid corner.
    const nearPool: OpenWorldRoadSegment[] = [];
    const outerPool: OpenWorldRoadSegment[] = [];
    for (let i = 0; i < rawPool.length; i += 1) {
      const s = rawPool[i];
      const mid = s.points[Math.floor(s.points.length * 0.5)];
      const d = Math.hypot(mid.x - focusX, mid.z - focusZ);
      if (d <= FULL_LOD_RADIUS_M) nearPool.push(s);
      else outerPool.push(s);
    }
    const shuffleDeterministic = (arr: OpenWorldRoadSegment[]): void => {
      for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(this.rng() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    };
    shuffleDeterministic(nearPool);
    shuffleDeterministic(outerPool);

    const pool: OpenWorldRoadSegment[] = [];
    const maxLen = Math.max(nearPool.length, outerPool.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i < nearPool.length) pool.push(nearPool[i]);
      if (i < outerPool.length) pool.push(outerPool[i]);
    }

    const minSpawnClearanceM = this.activeProfile?.minSpawnClearanceM ?? 55;
    const minSpawnSpacingM = this.activeProfile?.minSpawnSpacingM ?? 16;
    const speedFactor = this.activeProfile?.speedFactor ?? 1;
    const targetAgentCount = Math.min(
      this.maxAgents,
      this.activeProfile?.targetAgents ?? this.maxAgents
    );
    const attemptBudget = this.activeProfile ? targetAgentCount * 8 : this.maxAgents * 6;

    let attempts = 0;
    let idx = 0;
    while (this.agents.length < targetAgentCount && attempts < attemptBudget) {
      attempts += 1;
      const seg = pool[attempts % pool.length];
      if (seg.lengthMeters < 14) continue;
      const layout = getRoadLaneLayout(seg);
      const reverse = layout.isOneWay ? false : idx % 2 === 1;
      const dirLaneCount = reverse ? layout.reverseLanes : layout.forwardLanes;
      let kind = this.pickKindForSegment(seg, idx);
      if (isHeavyTrafficKind(kind) && seg.widthMeters < 8.0) {
        kind = 'civ_toyota_vitz';
      }
      const role = roleForKind(kind);
      // Heavy vehicles & commuter kombis prefer outer/leftmost lane (index 0)
      const laneIndex =
        dirLaneCount > 1 && role === 'private' ? Math.floor(this.rng() * dirLaneCount) : 0;

      const dist = (0.15 + this.rng() * 0.7) * seg.lengthMeters;
      const halfWidth = halfWidthForKind(kind);
      const pose = sampleSegmentLanePose(seg, dist, reverse, laneIndex, halfWidth);

      if (Math.hypot(pose.x - focusX, pose.z - focusZ) < minSpawnClearanceM) continue;
      let overlapsOther = false;
      for (const existing of this.agents) {
        if (Math.hypot(existing.x - pose.x, existing.z - pose.z) < minSpawnSpacingM) {
          overlapsOther = true;
          break;
        }
      }
      if (overlapsOther) continue;

      const driverPaceFactor = Number((0.88 + this.rng() * 0.24).toFixed(3));
      const targetSpeedMs =
        ((seg.speedLimitKmh * speedMultiplierForKind(kind)) / 3.6) *
        driverPaceFactor *
        speedFactor;

      this.agents.push({
        id: `civ_${idx}`,
        kind,
        role,
        colorHex:
          kind === 'civ_zupco_bus'
            ? '#EAE5D8'
            : HARARE_PAINT_PALETTE[idx % HARARE_PAINT_PALETTE.length],
        segmentId: seg.id,
        reverse,
        laneIndex: pose.laneIndex,
        laneCount: pose.laneCount,
        distanceAlongSeg: dist,
        x: pose.x,
        y: pose.y,
        z: pose.z,
        headingRad: pose.headingRad,
        pitchRad: pose.pitchRad,
        isBridgeDeck: pose.isBridgeDeck,
        speedMs: targetSpeedMs * 0.72,
        targetSpeedMs,
        driverPaceFactor,
        braking: false,
        collisionRadius: collisionRadiusForKind(kind),
        halfWidthMeters: halfWidth,
        state: 'cruising',
        simLod: Math.hypot(pose.x - focusX, pose.z - focusZ) <= FULL_LOD_RADIUS_M ? 'full' : 'reduced',
        followingDistanceM: 99,
        lastSignalAspect: 'free',
        plannedTurnKind: null,
        blockedSeconds: 0,
        boardingRemainingSec: 0,
        boardingCooldownSec: 8 + this.rng() * 14,
        turnCurve: null,
        turnDistanceM: 0,
      });
      idx += 1;
    }
  }

  private pickKindForSegment(seg: OpenWorldRoadSegment, idx: number): CivilianVehicleKind {
    if (this.activeProfile) {
      const kind = pickTrafficKind(this.rng(), this.activeProfile);
      if (seg.districtId === 'southerton' && isHeavyTrafficKind(kind)) return kind;
      if (seg.districtId === 'southerton' && this.rng() < 0.18) return 'civ_isuzu_truck';
      return kind;
    }
    let kind = VEHICLE_KINDS[idx % VEHICLE_KINDS.length];
    if (seg.districtId === 'southerton' && idx % 3 === 0) kind = 'civ_isuzu_truck';
    return kind;
  }

  private rebuildSpatialGrid(): void {
    this.spatialGrid.clear();
    for (let i = 0; i < this.agents.length; i += 1) {
      const a = this.agents[i];
      const cx = Math.floor(a.x / SPATIAL_CELL_M);
      const cz = Math.floor(a.z / SPATIAL_CELL_M);
      const key = spatialKey(cx, cz);
      let bucket = this.spatialGrid.get(key);
      if (!bucket) {
        bucket = [];
        this.spatialGrid.set(key, bucket);
      }
      bucket.push(a);
    }
  }

  private forEachNearbyAgent(
    x: number,
    z: number,
    callback: (other: CivilianTrafficAgent) => void
  ): void {
    const cx = Math.floor(x / SPATIAL_CELL_M);
    const cz = Math.floor(z / SPATIAL_CELL_M);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const bucket = this.spatialGrid.get(spatialKey(cx + dx, cz + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          callback(bucket[i]);
        }
      }
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    congestionFactor = 1.0,
    profileInput?: TrafficProfileInput | WorldActivityProfile | TrafficProfile | null,
    options?: OpenWorldTrafficUpdateOptions
  ): void {
    if (profileInput !== undefined) {
      this.setTrafficProfile(profileInput);
    } else if (options?.profile !== undefined) {
      this.setTrafficProfile(options.profile);
    }

    if (this.paused && !options?.forceStep) {
      return;
    }

    if (
      this.agents.length === 0 ||
      (this.lastHydratedVersion === 1 && HARARE_OPEN_WORLD.dataVersion > 1)
    ) {
      this.seedInitialTraffic(playerX, playerZ);
    }

    const clampedDt = Math.max(0.001, Math.min(0.05, dt));
    this.simTimeSeconds += clampedDt;
    this.tickCounter += 1;

    const profileSpeedFactor = this.activeProfile?.speedFactor ?? 1;
    const speedScale =
      Math.max(0.45, Math.min(1.15, 1.0 / Math.max(0.85, congestionFactor))) * profileSpeedFactor;
    const hourBucket = this.activeProfile?.hourBucket;
    const pedestrians = options?.pedestrians;

    this.rebuildSpatialGrid();

    for (let i = 0; i < this.agents.length; i += 1) {
      const car = this.agents[i];
      const distToPlayer = Math.hypot(car.x - playerX, car.z - playerZ);
      if (distToPlayer > RECYCLE_RADIUS_M) {
        this.relocateCarNear(car, playerX, playerZ, options?.playerHeadingRad);
        continue;
      }

      car.simLod = distToPlayer <= FULL_LOD_RADIUS_M ? 'full' : 'reduced';
      const seg = HARARE_OPEN_WORLD.segmentsById.get(car.segmentId);
      if (!seg) {
        this.relocateCarNear(car, playerX, playerZ, options?.playerHeadingRad);
        continue;
      }

      if (car.boardingCooldownSec > 0) {
        car.boardingCooldownSec = Math.max(0, car.boardingCooldownSec - clampedDt);
      }

      // 1. Active smooth Bézier intersection turn
      if (car.turnCurve) {
        const turnSpeedLimit = Math.min(car.targetSpeedMs * speedScale, 8.2);
        const blocked = this.checkForwardGap(car, playerX, playerZ, pedestrians).gapM < 7.5;
        const desired = blocked ? 0 : turnSpeedLimit;
        this.integrateSpeed(car, desired, clampedDt, blocked);
        car.state = blocked ? 'yielding_vehicle' : 'turning';
        car.turnDistanceM += car.speedMs * clampedDt;

        if (car.turnDistanceM >= car.turnCurve.lengthMeters) {
          const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(car.turnCurve.targetSegmentId);
          if (nextSeg) {
            car.segmentId = nextSeg.id;
            car.reverse = car.turnCurve.targetReverse;
            car.laneIndex = car.turnCurve.targetLaneIndex;
            car.distanceAlongSeg = Math.min(
              nextSeg.lengthMeters - 0.5,
              car.turnCurve.targetEntryDistanceM
            );
            car.targetSpeedMs =
              ((nextSeg.speedLimitKmh * speedMultiplierForKind(car.kind)) / 3.6) *
              car.driverPaceFactor *
              profileSpeedFactor;
          }
          car.turnCurve = null;
          car.turnDistanceM = 0;
          car.plannedTurnKind = null;
        } else {
          const t01 = car.turnDistanceM / Math.max(0.5, car.turnCurve.lengthMeters);
          const pose = sampleSmoothTurnCurve(car.turnCurve, t01);
          car.x = pose.x;
          car.z = pose.z;
          car.headingRad = pose.headingRad;
          car.y = sampleHarareElevationMeters(pose.x, pose.z);
          car.pitchRad = sampleHarareSurfacePitchRad(pose.x, pose.z, pose.headingRad);
          car.isBridgeDeck = false;
          continue;
        }
      }

      // 2. Harare commuter kombi / ZUPCO bus kerbside rank & bus-stop boarding
      if (car.boardingRemainingSec > 0) {
        car.boardingRemainingSec = Math.max(0, car.boardingRemainingSec - clampedDt);
        this.integrateSpeed(car, 0, clampedDt, true);
        car.state = 'rank_boarding';
        if (car.boardingRemainingSec <= 0) {
          car.boardingCooldownSec = 26 + this.rng() * 18;
        }
        continue;
      }

      if (
        car.simLod === 'full' &&
        (car.role === 'commuter_kombi' || car.role === 'zupco_bus') &&
        car.laneIndex === 0 &&
        car.boardingCooldownSec <= 0 &&
        !seg.isRoundabout &&
        seg.lengthMeters > 35 &&
        car.distanceAlongSeg > 12 &&
        car.distanceAlongSeg < seg.lengthMeters - 16
      ) {
        // Pull over briefly when passing a legal Harare rank bay or bus stop
        for (let p = 0; p < HARARE_OPEN_WORLD.pois.length; p += 1) {
          const poi = HARARE_OPEN_WORLD.pois[p];
          if (poi.kind !== 'rank_bay' && poi.kind !== 'bus_stop') continue;
          if (Math.hypot(poi.x - car.x, poi.z - car.z) <= Math.max(14, poi.radiusMeters)) {
            car.boardingRemainingSec = 3.2 + this.rng() * 2.6;
            car.state = 'rank_boarding';
            break;
          }
        }
        if (car.boardingRemainingSec > 0) {
          this.integrateSpeed(car, 0, clampedDt, true);
          continue;
        }
      }

      // 3. Evaluate ahead: lead vehicle / player / pedestrian / junction signal / roundabout yield
      const distToEnd = Math.max(0, seg.lengthMeters - car.distanceAlongSeg);
      const arrivedNodeId = car.reverse ? seg.fromNodeId : seg.toNodeId;
      let desiredSpeed = car.targetSpeedMs * speedScale;
      let state: TrafficAgentState = 'cruising';
      let hardBrake = false;

      // Forward gap check (IDM-style progressive headway)
      const gapInfo = this.checkForwardGap(car, playerX, playerZ, car.simLod === 'full' ? pedestrians : undefined);
      car.followingDistanceM = Number(gapInfo.gapM.toFixed(1));
      const safeHeadwayM = Math.max(
        car.collisionRadius + 4.8,
        car.collisionRadius + 3.0 + car.speedMs * 1.45
      );
      if (gapInfo.pedestrianAhead && gapInfo.gapM < 12.5) {
        desiredSpeed = 0;
        state = 'yielding_pedestrian';
        hardBrake = true;
      } else if (gapInfo.gapM < safeHeadwayM) {
        const ratio = Math.max(0, (gapInfo.gapM - (car.collisionRadius + 3.2)) / Math.max(1, safeHeadwayM));
        desiredSpeed = Math.min(desiredSpeed, gapInfo.leadSpeedMs * 0.9 + desiredSpeed * ratio * 0.5);
        if (gapInfo.gapM < car.collisionRadius + 5.2) {
          desiredSpeed = 0;
          hardBrake = true;
        }
        state = 'yielding_vehicle';
      }

      // Junction control check when approaching stop line (within 26 m of end of segment)
      if (distToEnd < 26 && seg.lengthMeters >= 14) {
        const sigState = evaluateJunctionSignal(
          arrivedNodeId,
          car.headingRad,
          this.simTimeSeconds,
          hourBucket
        );
        car.lastSignalAspect = sigState.aspect;

        if (sigState.controlType === 'signalized') {
          const stopLineDist = distToEnd - 7.0;
          if (sigState.aspect === 'red' && stopLineDist > -1.0 && stopLineDist < 20) {
            desiredSpeed = Math.min(desiredSpeed, Math.max(0, stopLineDist * 0.7));
            if (stopLineDist <= 2.4) {
              desiredSpeed = 0;
              hardBrake = true;
            }
            state = 'yielding_signal';
          } else if (sigState.aspect === 'amber' && stopLineDist > 4.0 && stopLineDist < 18) {
            desiredSpeed = Math.min(desiredSpeed, Math.max(0, stopLineDist * 0.65));
            state = 'yielding_signal';
          }
        } else if (
          sigState.controlType === 'roundabout' &&
          !seg.isRoundabout &&
          distToEnd < 18 &&
          car.simLod === 'full'
        ) {
          // Zimbabwean LHT roundabout: yield to circulating traffic approaching on the right
          if (this.hasCirculatingRoundaboutTraffic(car, arrivedNodeId)) {
            desiredSpeed = distToEnd <= 9 ? 0 : Math.min(desiredSpeed, 3.0);
            hardBrake = distToEnd <= 9;
            state = 'yielding_roundabout';
          } else {
            desiredSpeed = Math.min(desiredSpeed, 7.5);
          }
        } else if (distToEnd < 14 && getJunctionDescriptor(arrivedNodeId).armCount >= 3) {
          // Gentle deceleration approaching intersections
          desiredSpeed = Math.min(desiredSpeed, 10.5);
        }
      } else {
        car.lastSignalAspect = 'free';
      }

      // Safe blockage recovery (never freeze permanently in a tight CBD deadlock)
      if (state === 'yielding_vehicle' && car.speedMs < 0.35) {
        car.blockedSeconds += clampedDt;
        if (car.blockedSeconds > 14) {
          car.state = 'recovering_blockage';
          car.blockedSeconds = 0;
          this.relocateCarNear(car, playerX, playerZ, options?.playerHeadingRad);
          continue;
        }
      } else {
        car.blockedSeconds = Math.max(0, car.blockedSeconds - clampedDt * 2);
      }

      this.integrateSpeed(car, desiredSpeed, clampedDt, hardBrake);
      car.state = state;
      car.distanceAlongSeg += car.speedMs * clampedDt;

      // 4. Junction transition: honor OSM one-way + 374 turn restrictions + smooth Bézier turn
      const turnTriggerDist = Math.max(4, seg.lengthMeters - Math.min(6.0, seg.lengthMeters * 0.25));
      if (car.distanceAlongSeg >= turnTriggerDist) {
        const moves = getLegalOutgoingMoves(
          arrivedNodeId,
          seg,
          car.reverse,
          car.laneIndex,
          isHeavyTrafficKind(car.kind)
        );
        if (moves.length > 0) {
          const chosen = this.pickWeightedMove(moves);
          car.plannedTurnKind = chosen.turnKind;
          if (car.simLod === 'full' && chosen.turnKind !== 'straight') {
            const curve = buildSmoothJunctionTurn(
              seg,
              car.reverse,
              car.laneIndex,
              chosen,
              arrivedNodeId
            );
            if (curve) {
              car.turnCurve = curve;
              car.turnDistanceM = 0;
              car.state = 'turning';
              continue;
            }
          }
          // Straight-through or reduced-LOD seamless transition
          if (car.distanceAlongSeg >= seg.lengthMeters) {
            const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(chosen.segmentId);
            if (nextSeg) {
              car.segmentId = nextSeg.id;
              car.reverse = chosen.reverse;
              car.laneIndex = chosen.targetLaneIndex;
              car.distanceAlongSeg = Math.min(1.4, nextSeg.lengthMeters * 0.2);
              car.targetSpeedMs =
                ((nextSeg.speedLimitKmh * speedMultiplierForKind(car.kind)) / 3.6) *
                car.driverPaceFactor *
                profileSpeedFactor;
            }
          }
        } else if (car.distanceAlongSeg >= seg.lengthMeters) {
          if (!seg.oneway && !seg.isRoundabout) {
            car.reverse = !car.reverse;
            car.distanceAlongSeg = 1.2;
          } else {
            this.relocateCarNear(car, playerX, playerZ, options?.playerHeadingRad);
            continue;
          }
        }
      }

      const activeSeg = HARARE_OPEN_WORLD.segmentsById.get(car.segmentId);
      if (!activeSeg) continue;
      const pose = sampleSegmentLanePose(
        activeSeg,
        car.distanceAlongSeg,
        car.reverse,
        car.laneIndex,
        car.halfWidthMeters
      );
      car.x = pose.x;
      car.y = pose.y;
      car.z = pose.z;
      car.headingRad = pose.headingRad;
      car.pitchRad = pose.pitchRad;
      car.laneIndex = pose.laneIndex;
      car.laneCount = pose.laneCount;
      car.isBridgeDeck = pose.isBridgeDeck;
    }
  }

  private integrateSpeed(
    car: CivilianTrafficAgent,
    desiredSpeed: number,
    dt: number,
    hardBrake: boolean
  ): void {
    car.braking = desiredSpeed < car.speedMs - 0.6 && car.speedMs > 1.0;
    if (car.speedMs < desiredSpeed) {
      car.speedMs = Math.min(desiredSpeed, car.speedMs + accelRateForKind(car.kind) * dt);
    } else {
      const decel = hardBrake ? 10.5 : 4.2;
      car.speedMs = Math.max(desiredSpeed, car.speedMs - decel * dt);
    }
  }

  private checkForwardGap(
    car: CivilianTrafficAgent,
    playerX: number,
    playerZ: number,
    pedestrians?: readonly TrafficPedestrianHazard[]
  ): { gapM: number; leadSpeedMs: number; pedestrianAhead: boolean } {
    const fx = Math.sin(car.headingRad);
    const fz = Math.cos(car.headingRad);
    const lx = fz;
    const lz = -fx;

    let minGap = 99;
    let leadSpeedMs = car.targetSpeedMs;
    let pedestrianAhead = false;

    // 1. Check player kombi ahead in corridor
    const pdx = playerX - car.x;
    const pdz = playerZ - car.z;
    const pFwd = pdx * fx + pdz * fz;
    if (pFwd > 0 && pFwd < 28) {
      const pLat = Math.abs(pdx * lx + pdz * lz);
      if (pLat < car.halfWidthMeters + 1.85) {
        minGap = pFwd;
        leadSpeedMs = 0;
      }
    }

    // 2. Check nearby traffic agents via spatial hash grid
    this.forEachNearbyAgent(car.x, car.z, (other) => {
      if (other === car) return;
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const fwd = dx * fx + dz * fz;
      if (fwd <= 0 || fwd >= minGap || fwd > 32) return;
      const lat = Math.abs(dx * lx + dz * lz);
      if (lat > car.halfWidthMeters + other.halfWidthMeters + 0.75) return;
      const headingDot = fx * Math.sin(other.headingRad) + fz * Math.cos(other.headingRad);
      if (headingDot > 0.35 || fwd < 10) {
        minGap = fwd;
        leadSpeedMs = other.speedMs;
      }
    });

    // 3. Check crossing pedestrians directly ahead
    if (pedestrians && pedestrians.length > 0) {
      for (let i = 0; i < pedestrians.length; i += 1) {
        const ped = pedestrians[i];
        const dx = ped.x - car.x;
        const dz = ped.z - car.z;
        const fwd = dx * fx + dz * fz;
        if (fwd <= 1.0 || fwd >= minGap || fwd > 14) continue;
        const lat = Math.abs(dx * lx + dz * lz);
        if (lat < car.halfWidthMeters + 1.45) {
          minGap = fwd;
          leadSpeedMs = 0;
          pedestrianAhead = true;
        }
      }
    }

    return { gapM: minGap, leadSpeedMs, pedestrianAhead };
  }

  private hasCirculatingRoundaboutTraffic(
    car: CivilianTrafficAgent,
    roundaboutNodeId: string
  ): boolean {
    const desc = getJunctionDescriptor(roundaboutNodeId);
    let occupied = false;
    this.forEachNearbyAgent(desc.x, desc.z, (other) => {
      if (occupied || other === car) return;
      const otherSeg = HARARE_OPEN_WORLD.segmentsById.get(other.segmentId);
      if (!otherSeg?.isRoundabout) return;
      if (Math.hypot(other.x - desc.x, other.z - desc.z) <= 22) {
        occupied = true;
      }
    });
    return occupied;
  }

  private pickWeightedMove<T extends { weight: number }>(moves: readonly T[]): T {
    let total = 0;
    for (let i = 0; i < moves.length; i += 1) total += Math.max(0.01, moves[i].weight);
    let r = this.rng() * total;
    for (let i = 0; i < moves.length; i += 1) {
      r -= Math.max(0.01, moves[i].weight);
      if (r <= 0) return moves[i];
    }
    return moves[moves.length - 1];
  }

  public getNearbyObstacles(x: number, z: number, radius = 85): ObstacleCircle[] {
    const out: ObstacleCircle[] = [];
    for (const car of this.agents) {
      if (Math.hypot(car.x - x, car.z - z) <= radius) {
        out.push({ x: car.x, z: car.z, radius: car.collisionRadius });
      }
    }
    return out;
  }

  public getDiagnostics(): TrafficSimulationDiagnostics {
    let fullLodCount = 0;
    let reducedLodCount = 0;
    let queuedAtSignalCount = 0;
    let yieldingRoundaboutCount = 0;
    let rankBoardingCount = 0;
    let turningCount = 0;
    let speedSumKmh = 0;

    for (const car of this.agents) {
      if (car.simLod === 'full') fullLodCount += 1;
      else reducedLodCount += 1;
      if (car.state === 'yielding_signal') queuedAtSignalCount += 1;
      else if (car.state === 'yielding_roundabout') yieldingRoundaboutCount += 1;
      else if (car.state === 'rank_boarding') rankBoardingCount += 1;
      else if (car.state === 'turning') turningCount += 1;
      speedSumKmh += car.speedMs * 3.6;
    }

    return {
      seed: this.seedValue,
      paused: this.paused,
      simTimeSeconds: Number(this.simTimeSeconds.toFixed(2)),
      activeAgents: this.agents.length,
      fullLodCount,
      reducedLodCount,
      queuedAtSignalCount,
      yieldingRoundaboutCount,
      rankBoardingCount,
      turningCount,
      averageSpeedKmh:
        this.agents.length > 0 ? Number((speedSumKmh / this.agents.length).toFixed(1)) : 0,
      districtId: this.activeProfile?.districtId ?? 'cbd',
      hourBucket: this.activeProfile?.hourBucket ?? 'midday',
    };
  }

  private getDrivableSegmentsNear(x: number, z: number, radius: number): OpenWorldRoadSegment[] {
    const segs = getHarareRoadSegmentsInRect(x - radius, x + radius, z - radius, z + radius);
    const preferred = segs.filter((s) => s.lengthMeters >= 24 && s.roadClass !== 'rank_access');
    return preferred.length >= 6 ? preferred : segs;
  }

  private relocateCarNear(
    car: CivilianTrafficAgent,
    px: number,
    pz: number,
    playerHeadingRad?: number
  ): void {
    const segs = this.getDrivableSegmentsNear(px, pz, 580);
    if (segs.length === 0) return;
    const minClearanceM = Math.max(85, this.activeProfile?.minSpawnClearanceM ?? 85);
    const speedFactor = this.activeProfile?.speedFactor ?? 1;
    const pfx = playerHeadingRad !== undefined ? Math.sin(playerHeadingRad) : 0;
    const pfz = playerHeadingRad !== undefined ? Math.cos(playerHeadingRad) : 0;

    for (let tries = 0; tries < 10; tries += 1) {
      const seg = segs[Math.floor(this.rng() * segs.length)];
      if (isHeavyTrafficKind(car.kind) && seg.widthMeters < 7.8) {
        continue;
      }
      const layout = getRoadLaneLayout(seg);
      const reverse = layout.isOneWay ? false : this.rng() > 0.5;
      const dirLanes = reverse ? layout.reverseLanes : layout.forwardLanes;
      const laneIndex = dirLanes > 1 && car.role === 'private' ? Math.floor(this.rng() * dirLanes) : 0;
      const dist = (0.15 + this.rng() * 0.7) * seg.lengthMeters;
      const pose = sampleSegmentLanePose(seg, dist, reverse, laneIndex, car.halfWidthMeters);

      const dx = pose.x - px;
      const dz = pose.z - pz;
      const d = Math.hypot(dx, dz);
      if (d < minClearanceM) continue;
      // Avoid popping visibly directly inside the player's close forward sightline (< 150 m)
      if (playerHeadingRad !== undefined && d < 150 && (dx * pfx + dz * pfz) / d > 0.55) {
        continue;
      }

      car.segmentId = seg.id;
      car.reverse = reverse;
      car.laneIndex = pose.laneIndex;
      car.laneCount = pose.laneCount;
      car.distanceAlongSeg = dist;
      car.x = pose.x;
      car.y = pose.y;
      car.z = pose.z;
      car.headingRad = pose.headingRad;
      car.pitchRad = pose.pitchRad;
      car.isBridgeDeck = pose.isBridgeDeck;
      car.turnCurve = null;
      car.turnDistanceM = 0;
      car.state = 'cruising';
      car.blockedSeconds = 0;
      car.boardingRemainingSec = 0;

      if (this.activeProfile) {
        car.targetSpeedMs =
          ((seg.speedLimitKmh * speedMultiplierForKind(car.kind)) / 3.6) *
          car.driverPaceFactor *
          speedFactor;
        car.speedMs = car.targetSpeedMs * 0.72;
      } else {
        car.speedMs = (seg.speedLimitKmh * 0.72) / 3.6;
      }
      return;
    }
  }
}
