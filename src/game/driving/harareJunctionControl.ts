import {
  HARARE_OPEN_WORLD,
  isHarareTurnAllowed,
  type OpenWorldRoadSegment,
} from '../world/harareOpenWorldMap';
import { getHarareGeographyRecords } from '../world/harareRoadInfrastructure';
import { getRoadLaneLayout, sampleSegmentLanePose } from '../world/harareLaneGeometry';
import type { WorldHourBucket } from './worldActivityTypes';

/**
 * KE-GEO2 Workstreams B & C — Pure-TS Harare Junction, Turn, Roundabout & Signal Controller
 * -----------------------------------------------------------------------------------------
 * Builds directly on the authoritative KE-GEO1 OSM road graph (`HARARE_OPEN_WORLD`),
 * its 374 mapped turn restrictions (`isHarareTurnAllowed`), and `harare-infrastructure.json`
 * (`trafficSignals`, `crossings`).
 *
 * Provenance separation (non-negotiable):
 *   - `'osm_mapped_signal'`: explicitly mapped OSM `highway=traffic_signals` node.
 *   - `'derived_signal_candidate'`: deterministic major arterial 4-arm intersection
 *     inferred from OSM hierarchy (NEVER reported as verified OSM signal data).
 *   - `'roundabout'`: OSM `junction=roundabout` (Zimbabwean clockwise LHT circulation).
 *   - `'yield'`: minor-meets-arterial T-junction / 3-way merge.
 *   - `'uncontrolled'`: residential / local junction.
 *
 * ZERO Three.js / DOM / Canvas / Math.random() dependencies.
 */

export type JunctionControlType =
  | 'signalized'
  | 'roundabout'
  | 'yield'
  | 'uncontrolled';

export type JunctionControlSource =
  | 'osm_mapped_signal'
  | 'derived_signal_candidate'
  | 'osm_roundabout'
  | 'hierarchy_yield'
  | 'uncontrolled';

export type SignalAspect = 'green' | 'amber' | 'red' | 'yield' | 'free';

export type TurnMovementKind =
  | 'straight'
  | 'left'
  | 'right'
  | 'u_turn'
  | 'roundabout_enter'
  | 'roundabout_exit';

export interface JunctionDescriptor {
  readonly nodeId: string;
  readonly x: number;
  readonly z: number;
  readonly armCount: number;
  readonly controlType: JunctionControlType;
  readonly controlSource: JunctionControlSource;
  /** Deterministic phase offset in seconds so adjacent CBD junctions form a natural green wave. */
  readonly phaseOffsetSec: number;
  readonly isMajorArterial: boolean;
}

export interface JunctionSignalState {
  readonly nodeId: string;
  readonly controlType: JunctionControlType;
  readonly controlSource: JunctionControlSource;
  readonly aspect: SignalAspect;
  readonly approachGroup: 'ns' | 'ew';
  readonly timeRemainingSec: number;
  readonly cycleDurationSec: number;
  /** True when pedestrians crossing perpendicular to the stopped arms have a walk window. */
  readonly pedestrianWalk: boolean;
}

export interface LegalJunctionMove {
  readonly segmentId: string;
  readonly reverse: boolean;
  readonly targetLaneIndex: number;
  readonly turnKind: TurnMovementKind;
  readonly turnAngleRad: number;
  readonly weight: number;
}

export interface SmoothTurnCurve {
  readonly p0x: number;
  readonly p0z: number;
  readonly c1x: number;
  readonly c1z: number;
  readonly p2x: number;
  readonly p2z: number;
  readonly lengthMeters: number;
  readonly targetSegmentId: string;
  readonly targetReverse: boolean;
  readonly targetLaneIndex: number;
  readonly targetEntryDistanceM: number;
  readonly turnKind: TurnMovementKind;
}

export interface SignalTimingConfig {
  readonly greenSec: number;
  readonly amberSec: number;
  readonly allRedSec: number;
}

const DEFAULT_TIMING: SignalTimingConfig = {
  greenSec: 20,
  amberSec: 3.5,
  allRedSec: 1.5,
};

const PEAK_TIMING: SignalTimingConfig = {
  greenSec: 24,
  amberSec: 3.5,
  allRedSec: 1.5,
};

const NIGHT_TIMING: SignalTimingConfig = {
  greenSec: 14,
  amberSec: 3.0,
  allRedSec: 1.2,
};

let cachedDataVersion = -1;
let cachedInfraHydrated = false;
let junctionCache = new Map<string, JunctionDescriptor>();
let osmSignalSegmentSet = new Set<string>();

function hashNodeId(nodeId: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < nodeId.length; i += 1) {
    h ^= nodeId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function isMajorRoadClass(seg: OpenWorldRoadSegment): boolean {
  return (
    seg.roadClass === 'highway' ||
    seg.roadClass === 'arterial' ||
    seg.roadClass === 'cbd_avenue'
  );
}

function ensureJunctionCacheFresh(): void {
  const infra = getHarareGeographyRecords();
  if (cachedDataVersion === HARARE_OPEN_WORLD.dataVersion && cachedInfraHydrated === infra.osmHydrated) {
    return;
  }
  cachedDataVersion = HARARE_OPEN_WORLD.dataVersion;
  cachedInfraHydrated = infra.osmHydrated;
  junctionCache = new Map();
  osmSignalSegmentSet = new Set();

  for (const sig of infra.trafficSignals) {
    for (const segId of sig.roadSegmentIds) {
      osmSignalSegmentSet.add(segId);
    }
  }
}

function getNodeCoords(nodeId: string, fallbackSeg?: OpenWorldRoadSegment): { x: number; z: number } {
  const node = HARARE_OPEN_WORLD.nodesById.get(nodeId);
  if (node) return { x: node.x, z: node.z };
  if (fallbackSeg) {
    if (fallbackSeg.fromNodeId === nodeId) return fallbackSeg.points[0];
    if (fallbackSeg.toNodeId === nodeId) return fallbackSeg.points[fallbackSeg.points.length - 1];
  }
  return { x: 0, z: 0 };
}

/**
 * Resolves (and caches) the authoritative control classification of an OSM junction node.
 */
export function getJunctionDescriptor(nodeId: string): JunctionDescriptor {
  ensureJunctionCacheFresh();
  const existing = junctionCache.get(nodeId);
  if (existing) return existing;

  const outgoing = HARARE_OPEN_WORLD.adjacency.get(nodeId) ?? [];
  const uniqueSegIds = new Set<string>();
  let hasRoundabout = false;
  let majorCount = 0;
  let hasMappedOsmSignal = false;
  let sampleSeg: OpenWorldRoadSegment | undefined;

  for (const edge of outgoing) {
    uniqueSegIds.add(edge.segmentId);
    const seg = HARARE_OPEN_WORLD.segmentsById.get(edge.segmentId);
    if (!seg) continue;
    if (!sampleSeg) sampleSeg = seg;
    if (seg.isRoundabout) hasRoundabout = true;
    if (isMajorRoadClass(seg)) majorCount += 1;
    if (osmSignalSegmentSet.has(seg.id)) hasMappedOsmSignal = true;
  }

  const node = HARARE_OPEN_WORLD.nodesById.get(nodeId);
  const coords = getNodeCoords(nodeId, sampleSeg);
  const armCount = uniqueSegIds.size;

  // True OSM mapped signal provenance comes EXCLUSIVELY from HARARE_OPEN_WORLD.osmSignals
  // (explicit OSM highway=traffic_signals nodes). Topology-derived records in
  // harare-infrastructure.json (`osmSignalSegmentSet`) and heuristic `node?.hasTrafficRobot`
  // are strictly classified as `derived_signal_candidate` so provenance is never conflated.
  let isTrueOsmMappedSignal = false;
  for (let i = 0; i < HARARE_OPEN_WORLD.osmSignals.length; i += 1) {
    const s = HARARE_OPEN_WORLD.osmSignals[i];
    if (Math.hypot(s.x - coords.x, s.z - coords.z) <= 26) {
      isTrueOsmMappedSignal = true;
      break;
    }
  }

  let controlType: JunctionControlType = 'uncontrolled';
  let controlSource: JunctionControlSource = 'uncontrolled';

  if (hasRoundabout || node?.isRoundabout) {
    controlType = 'roundabout';
    controlSource = 'osm_roundabout';
  } else if (isTrueOsmMappedSignal) {
    controlType = 'signalized';
    controlSource = 'osm_mapped_signal';
  } else if (hasMappedOsmSignal || node?.hasTrafficRobot || (armCount >= 4 && majorCount >= 2)) {
    // Topology-derived / major 4-arm arterial intersections are tagged as derived candidates
    controlType = 'signalized';
    controlSource = 'derived_signal_candidate';
  } else if (armCount >= 3 && majorCount >= 1) {
    controlType = 'yield';
    controlSource = 'hierarchy_yield';
  }

  // Quantize phase offset to a 24 m x 24 m intersection cluster so paired dual-carriageway
  // nodes (e.g. Mbare n_3950412275 & n_6092826511, 9 m apart) share the EXACT same phase!
  const clusterKey = `${Math.round(coords.x / 24)}_${Math.round(coords.z / 24)}`;
  const desc: JunctionDescriptor = {
    nodeId,
    x: coords.x,
    z: coords.z,
    armCount,
    controlType,
    controlSource,
    phaseOffsetSec: (hashNodeId(clusterKey) % 24),
    isMajorArterial: majorCount >= 2,
  };

  junctionCache.set(nodeId, desc);
  return desc;
}

export function getSignalTimingForHourBucket(hourBucket?: WorldHourBucket): SignalTimingConfig {
  if (hourBucket === 'morning_peak' || hourBucket === 'evening_peak') return PEAK_TIMING;
  if (hourBucket === 'night' || hourBucket === 'dawn') return NIGHT_TIMING;
  return DEFAULT_TIMING;
}

/**
 * Deterministic, deadlock-free two-phase orthogonal signal evaluation.
 * Group 'ns' = approaches aligned predominantly North-South (|cos(heading)| >= 0.7071).
 * Group 'ew' = approaches aligned predominantly East-West.
 */
export function evaluateJunctionSignal(
  nodeId: string,
  approachHeadingRad: number,
  simTimeSeconds: number,
  hourBucket?: WorldHourBucket
): JunctionSignalState {
  const desc = getJunctionDescriptor(nodeId);
  const approachGroup: 'ns' | 'ew' =
    Math.abs(Math.cos(approachHeadingRad)) >= Math.SQRT1_2 ? 'ns' : 'ew';

  if (desc.controlType === 'roundabout' || desc.controlType === 'yield') {
    return {
      nodeId,
      controlType: desc.controlType,
      controlSource: desc.controlSource,
      aspect: 'yield',
      approachGroup,
      timeRemainingSec: 0,
      cycleDurationSec: 0,
      pedestrianWalk: false,
    };
  }

  if (desc.controlType !== 'signalized') {
    return {
      nodeId,
      controlType: 'uncontrolled',
      controlSource: 'uncontrolled',
      aspect: 'free',
      approachGroup,
      timeRemainingSec: 0,
      cycleDurationSec: 0,
      pedestrianWalk: false,
    };
  }

  const timing = getSignalTimingForHourBucket(hourBucket);
  const halfCycle = timing.greenSec + timing.amberSec + timing.allRedSec;
  const fullCycle = halfCycle * 2;
  const safeTime = Number.isFinite(simTimeSeconds) ? Math.max(0, simTimeSeconds) : 0;
  const cyclePos = (safeTime + desc.phaseOffsetSec) % fullCycle;

  const nsActive = cyclePos < halfCycle;
  const localPos = nsActive ? cyclePos : cyclePos - halfCycle;
  const isMyGroup = (approachGroup === 'ns' && nsActive) || (approachGroup === 'ew' && !nsActive);

  let aspect: SignalAspect;
  let timeRemainingSec: number;
  if (isMyGroup) {
    if (localPos < timing.greenSec) {
      aspect = 'green';
      timeRemainingSec = timing.greenSec - localPos;
    } else if (localPos < timing.greenSec + timing.amberSec) {
      aspect = 'amber';
      timeRemainingSec = timing.greenSec + timing.amberSec - localPos;
    } else {
      aspect = 'red';
      timeRemainingSec = halfCycle - localPos + halfCycle;
    }
  } else {
    aspect = 'red';
    timeRemainingSec = halfCycle - localPos;
  }

  // Pedestrians crossing across the STOPPED phase have a safe walk window during the active green
  const pedestrianWalk = !isMyGroup && localPos < Math.max(4, timing.greenSec - 3);

  return {
    nodeId,
    controlType: 'signalized',
    controlSource: desc.controlSource,
    aspect,
    approachGroup,
    timeRemainingSec: Number(timeRemainingSec.toFixed(1)),
    cycleDurationSec: Number(fullCycle.toFixed(1)),
    pedestrianWalk,
  };
}

function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Classifies turn direction in Three.js Y-up (`heading = atan2(tx, tz)`).
 * Positive delta = turning LEFT (counter-clockwise in XZ? Let's verify!):
 *   North = (0, -1) -> atan2(0, -1) = +PI.
 *   West  = (-1, 0) -> atan2(-1, 0) = -PI/2. delta = -PI/2 - PI = -3PI/2 -> +PI/2 (+90° = LEFT!)
 *   East  = (+1, 0) -> atan2(+1, 0) = +PI/2. delta = +PI/2 - PI = -PI/2 (-90° = RIGHT!)
 * Confirmed: positive normalized delta = LEFT turn; negative normalized delta = RIGHT turn!
 */
export function classifyTurnAngle(
  incomingHeadingRad: number,
  outgoingHeadingRad: number,
  fromRoundabout: boolean,
  toRoundabout: boolean
): { turnKind: TurnMovementKind; turnAngleRad: number } {
  const delta = normalizeAngleRad(outgoingHeadingRad - incomingHeadingRad);
  if (!fromRoundabout && toRoundabout) {
    return { turnKind: 'roundabout_enter', turnAngleRad: delta };
  }
  if (fromRoundabout && !toRoundabout) {
    return { turnKind: 'roundabout_exit', turnAngleRad: delta };
  }
  const absDelta = Math.abs(delta);
  if (absDelta < 0.42) return { turnKind: 'straight', turnAngleRad: delta };
  if (absDelta > 2.55) return { turnKind: 'u_turn', turnAngleRad: delta };
  return { turnKind: delta > 0 ? 'left' : 'right', turnAngleRad: delta };
}

/**
 * Computes all legal outgoing moves from `arrivedNodeId`, strictly honoring:
 *   1. OSM one-way rules (already encoded in `HARARE_OPEN_WORLD.adjacency`)
 *   2. All 374 mapped OSM turn restrictions (`isHarareTurnAllowed`)
 *   3. Heavy vehicle road-width clearances
 *   4. Lane-appropriate turning weights (prefers continuing on same arterial / non-U-turn)
 */
export function getLegalOutgoingMoves(
  arrivedNodeId: string,
  prevSegment: OpenWorldRoadSegment,
  prevReverse: boolean,
  prevLaneIndex: number,
  isHeavyVehicle: boolean
): LegalJunctionMove[] {
  const outgoing = HARARE_OPEN_WORLD.adjacency.get(arrivedNodeId) ?? [];
  if (outgoing.length === 0) return [];

  const inPose = sampleSegmentLanePose(
    prevSegment,
    Math.max(0, prevSegment.lengthMeters - 1),
    prevReverse,
    prevLaneIndex
  );

  const moves: LegalJunctionMove[] = [];
  for (const edge of outgoing) {
    if (edge.segmentId === prevSegment.id) continue;
    const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(edge.segmentId);
    if (!nextSeg) continue;
    if (nextSeg.oneway && edge.reverse) continue;
    if (isHeavyVehicle && nextSeg.widthMeters < 7.8) continue;

    // Enforce all 374 mapped Harare OSM turn restrictions!
    if (!isHarareTurnAllowed(prevSegment.id, arrivedNodeId, nextSeg.id)) {
      continue;
    }

    const nextLayout = getRoadLaneLayout(nextSeg);
    const nextLaneCount = edge.reverse ? nextLayout.reverseLanes : nextLayout.forwardLanes;
    const clampedLane = Math.max(0, Math.min(Math.max(0, nextLaneCount - 1), prevLaneIndex));
    const outPose = sampleSegmentLanePose(nextSeg, Math.min(2, nextSeg.lengthMeters * 0.25), edge.reverse, clampedLane);
    const { turnKind, turnAngleRad } = classifyTurnAngle(
      inPose.headingRad,
      outPose.headingRad,
      prevSegment.isRoundabout,
      nextSeg.isRoundabout
    );

    // Choose destination lane matching turn type on multi-lane roads
    let targetLaneIndex = clampedLane;
    if (nextLaneCount >= 2) {
      if (turnKind === 'left' || turnKind === 'roundabout_exit') targetLaneIndex = 0;
      else if (turnKind === 'right') targetLaneIndex = nextLaneCount - 1;
    }

    let weight = 1.0;
    if (turnKind === 'straight') weight = 2.6;
    else if (turnKind === 'roundabout_enter' || turnKind === 'roundabout_exit') weight = 1.8;
    else if (turnKind === 'left' || turnKind === 'right') weight = 1.1;
    else if (turnKind === 'u_turn') weight = 0.08;

    // Prefer staying on same road name or arterial class
    if (nextSeg.name && prevSegment.name && nextSeg.name === prevSegment.name) {
      weight *= 1.65;
    }
    if (isMajorRoadClass(prevSegment) && isMajorRoadClass(nextSeg)) {
      weight *= 1.35;
    }

    moves.push({
      segmentId: nextSeg.id,
      reverse: edge.reverse,
      targetLaneIndex,
      turnKind,
      turnAngleRad,
      weight,
    });
  }

  return moves;
}

/**
 * Generates a smooth quadratic Bézier turning curve from the end of `prevSeg`
 * into the start of `nextSeg` using the actual road geometry & junction node.
 */
export function buildSmoothJunctionTurn(
  prevSeg: OpenWorldRoadSegment,
  prevReverse: boolean,
  prevLaneIndex: number,
  move: LegalJunctionMove,
  junctionNodeId: string
): SmoothTurnCurve | null {
  const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(move.segmentId);
  if (!nextSeg) return null;

  const entrySetback = Math.min(6.0, prevSeg.lengthMeters * 0.28);
  const exitSetback = Math.min(6.5, nextSeg.lengthMeters * 0.28);

  const p0 = sampleSegmentLanePose(
    prevSeg,
    Math.max(0, prevSeg.lengthMeters - entrySetback),
    prevReverse,
    prevLaneIndex
  );
  const p2 = sampleSegmentLanePose(
    nextSeg,
    exitSetback,
    move.reverse,
    move.targetLaneIndex
  );

  // Intersect incoming & outgoing tangent rays for a physically natural Bézier control point,
  // falling back cleanly to the midpoint / junction node when parallel or obtuse.
  const denom = p0.tangentX * p2.tangentZ - p0.tangentZ * p2.tangentX;
  const nodePos = getNodeCoords(junctionNodeId, prevSeg);
  let c1x = (p0.x + p2.x) * 0.5;
  let c1z = (p0.z + p2.z) * 0.5;

  if (Math.abs(denom) > 0.18) {
    const dx = p2.x - p0.x;
    const dz = p2.z - p0.z;
    const t = (dx * p2.tangentZ - dz * p2.tangentX) / denom;
    if (t > 0.5 && t < 18) {
      c1x = p0.x + p0.tangentX * t;
      c1z = p0.z + p0.tangentZ * t;
    } else {
      c1x = nodePos.x;
      c1z = nodePos.z;
    }
  }

  const chord = Math.hypot(p2.x - p0.x, p2.z - p0.z);
  const poly = Math.hypot(c1x - p0.x, c1z - p0.z) + Math.hypot(p2.x - c1x, p2.z - c1z);
  const lengthMeters = Math.max(2.5, (chord + poly) * 0.5);

  return {
    p0x: p0.x,
    p0z: p0.z,
    c1x,
    c1z,
    p2x: p2.x,
    p2z: p2.z,
    lengthMeters,
    targetSegmentId: move.segmentId,
    targetReverse: move.reverse,
    targetLaneIndex: move.targetLaneIndex,
    targetEntryDistanceM: exitSetback,
    turnKind: move.turnKind,
  };
}

/**
 * Evaluates position and heading along a `SmoothTurnCurve` at normalized parameter `t ∈ [0, 1]`.
 */
export function sampleSmoothTurnCurve(
  curve: SmoothTurnCurve,
  t01: number
): { x: number; z: number; headingRad: number } {
  const t = Math.max(0, Math.min(1, t01));
  const inv = 1 - t;
  const x = inv * inv * curve.p0x + 2 * inv * t * curve.c1x + t * t * curve.p2x;
  const z = inv * inv * curve.p0z + 2 * inv * t * curve.c1z + t * t * curve.p2z;
  const dxdt = 2 * inv * (curve.c1x - curve.p0x) + 2 * t * (curve.p2x - curve.c1x);
  const dzdt = 2 * inv * (curve.c1z - curve.p0z) + 2 * t * (curve.p2z - curve.c1z);
  const headingRad = Math.atan2(dxdt, dzdt);
  return { x, z, headingRad };
}

/**
 * Lists signalized junctions within a world rectangle (for 3D signal head rendering & F8 inspector).
 */
export function getSignalizedJunctionsInRect(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): JunctionDescriptor[] {
  ensureJunctionCacheFresh();
  const out: JunctionDescriptor[] = [];
  for (const node of HARARE_OPEN_WORLD.nodes) {
    if (node.x < minX || node.x > maxX || node.z < minZ || node.z > maxZ) continue;
    const desc = getJunctionDescriptor(node.id);
    if (desc.controlType === 'signalized') {
      out.push(desc);
    }
  }
  return out;
}
