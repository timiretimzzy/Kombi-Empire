import {
  HARARE_ROUTES,
  resolveRouteDirectionalPath,
  type RouteDefinition,
} from '../routes/harareRoutes';
import type { RoadClass, RoadGraph } from '../routes/roadGraph';
import type { FleetVehicle } from '../vehicles/types';
import { TRANSPORT_SIM_CONFIG } from './transportConfig';
import type { TimePeriod } from './types';

export type CongestionSeverity = 'free' | 'moderate' | 'heavy' | 'severe';

export interface SegmentCongestionEntry {
  segmentId: string;
  roadName: string;
  roadClass: RoadClass;
  activeVehicles: number;
  capacity: number;
  congestionIndex: number; // 0..1
  speedMultiplier: number; // 0.42..1.0
  severity: CongestionSeverity;
}

export interface CorridorCongestionSummary {
  routeId: string;
  congestionIndex: number; // 0..1
  speedMultiplier: number; // 0.42..1.0
  activeVehiclesOnCorridor: number;
  estimatedOneWaySimMinutes: number;
  baselineOneWaySimMinutes: number;
  severity: CongestionSeverity;
}

export interface NetworkCongestionState {
  cityAverageIndex: number; // 0..1
  citySeverity: CongestionSeverity;
  rankCongestionIndex: number; // 0..1
  segments: Record<string, SegmentCongestionEntry>;
  corridors: Record<string, CorridorCongestionSummary>;
}

export function classifyCongestionSeverity(index: number): CongestionSeverity {
  if (index >= 0.72) return 'severe';
  if (index >= 0.46) return 'heavy';
  if (index >= 0.22) return 'moderate';
  return 'free';
}

export function congestionIndexToSpeedMultiplier(index: number): number {
  const clamped = Math.max(0, Math.min(1, index));
  const raw = 1 / (1 + clamped * TRANSPORT_SIM_CONFIG.congestion.maxSlowdownStrength);
  return Math.max(TRANSPORT_SIM_CONFIG.congestion.minSpeedMultiplier, Math.min(1, raw));
}

function getSegmentCapacity(roadClass: RoadClass): number {
  const cfg = TRANSPORT_SIM_CONFIG.congestion;
  if (roadClass === 'major') return cfg.segmentCapacityMajor;
  if (roadClass === 'rank_apron') return cfg.segmentCapacityRankApron;
  return cfg.segmentCapacityMinor;
}

/**
 * Resolves the exact RoadSegment ID a moving kombi currently occupies on its directional path.
 */
export function resolveVehicleCurrentSegmentId(
  vehicle: Pick<FleetVehicle, 'assignedRouteId' | 'routeDirection' | 'waypointIndex' | 'status'>,
  route: RouteDefinition | undefined,
  graph: RoadGraph
): string | null {
  if (!route || vehicle.status !== 'in_transit') return null;
  const path = resolveRouteDirectionalPath(route, vehicle.routeDirection, graph);
  if (!path.reachable || path.edges.length === 0) return null;
  const ratio = vehicle.waypointIndex / Math.max(1, path.polyline.length - 1);
  const edgeIdx = Math.min(
    path.edges.length - 1,
    Math.max(0, Math.floor(ratio * path.edges.length))
  );
  return path.edges[edgeIdx]?.segmentId ?? null;
}

/**
 * Pure, deterministic network congestion calculation (Workstream G).
 * Computes bounded congestion indices [0..1] and speed multipliers [0.42..1.0] per road segment
 * and per Harare corridor from:
 *  - Active vehicles currently occupying each road segment
 *  - Time-of-day ambient Harare arterial demand (morning/evening rush vs midday/night)
 *  - Corridor baseline road friction (`route.trafficFactor`)
 *  - CBD Central Rank boarding/queue saturation
 */
export function computeNetworkCongestion(params: {
  graph: RoadGraph;
  fleet: readonly FleetVehicle[];
  period: TimePeriod;
  rankTotalWaiting: number;
  rankTotalCapacity: number;
  routes?: readonly RouteDefinition[];
}): NetworkCongestionState {
  const {
    graph,
    fleet,
    period,
    rankTotalWaiting,
    rankTotalCapacity,
    routes = HARARE_ROUTES,
  } = params;
  const cfg = TRANSPORT_SIM_CONFIG.congestion;
  const ambientLoad = cfg.ambientPeriodLoad[period] ?? 0.25;

  // 1. Count active fleet vehicles occupying each road segment and each corridor
  const segCounts = new Map<string, number>();
  const corridorVehicleCounts = new Map<string, number>();
  const routeById = new Map<string, RouteDefinition>();
  for (const r of routes) routeById.set(r.id, r);
  let boardingAtRankCount = 0;

  for (const v of fleet) {
    if (v.status === 'boarding' && v.routeDirection === 'outbound') {
      boardingAtRankCount += 1;
    }
    if (v.status !== 'in_transit' || v.awaitingDispatch) continue;
    const route = routeById.get(v.assignedRouteId);
    if (!route) continue;
    corridorVehicleCounts.set(
      route.id,
      (corridorVehicleCounts.get(route.id) ?? 0) + 1
    );
    const segId = resolveVehicleCurrentSegmentId(v, route, graph);
    if (segId) {
      segCounts.set(segId, (segCounts.get(segId) ?? 0) + 1);
    }
  }

  const rankQueueRatio = Math.min(
    1,
    rankTotalWaiting / Math.max(1, rankTotalCapacity)
  );
  const rankCongestionIndex = Math.max(
    0,
    Math.min(
      1,
      ambientLoad * 0.45 +
        rankQueueRatio * 0.35 +
        Math.min(1, boardingAtRankCount / 3) * 0.25
    )
  );

  // 2. Compute per-segment congestion
  const segments: Record<string, SegmentCongestionEntry> = {};
  let sumIndex = 0;

  for (const seg of graph.segments) {
    const activeVehicles = segCounts.get(seg.id) ?? 0;
    const capacity = getSegmentCapacity(seg.roadClass);
    const occupancyRatio = activeVehicles / capacity;
    const classAmbient =
      seg.roadClass === 'rank_apron'
        ? rankCongestionIndex
        : seg.roadClass === 'major'
          ? ambientLoad * 0.62
          : ambientLoad * 0.42;

    // Deterministic bounded load: ambient baseline + fleet vehicle density load
    const rawIndex =
      classAmbient +
      occupancyRatio * 0.48 +
      (activeVehicles >= 2 ? (activeVehicles - 1) * 0.14 : 0);
    const congestionIndex = Number(Math.max(0, Math.min(1, rawIndex)).toFixed(3));
    const speedMultiplier = Number(
      congestionIndexToSpeedMultiplier(congestionIndex).toFixed(3)
    );

    segments[seg.id] = {
      segmentId: seg.id,
      roadName: seg.roadName,
      roadClass: seg.roadClass,
      activeVehicles,
      capacity,
      congestionIndex,
      speedMultiplier,
      severity: classifyCongestionSeverity(congestionIndex),
    };
    sumIndex += congestionIndex;
  }

  // 3. Aggregate per-corridor congestion & travel-time impact across outbound + return segments
  const corridors: Record<string, CorridorCongestionSummary> = {};
  const nominalVehicleSpeed = 0.56 * TRANSPORT_SIM_CONFIG.roadSpeedScale; // Reference H200 calibrated cruise tiles/sim-min

  for (const route of routes) {
    const outPath = resolveRouteDirectionalPath(route, 'outbound', graph);
    const retPath = resolveRouteDirectionalPath(route, 'return', graph);
    const uniqueSegIds = new Set<string>([
      ...outPath.edges.map((e) => e.segmentId),
      ...retPath.edges.map((e) => e.segmentId),
    ]);

    let segSum = 0;
    let segCount = 0;
    for (const sid of uniqueSegIds) {
      const entry = segments[sid];
      if (entry) {
        segSum += entry.congestionIndex;
        segCount += 1;
      }
    }

    const avgSegIndex = segCount > 0 ? segSum / segCount : ambientLoad * 0.5;
    const corridorVehicles = corridorVehicleCounts.get(route.id) ?? 0;
    // Blend segment congestion with corridor baseline trafficFactor (>1.0 adds urban arterial friction)
    const baselineFriction = Math.max(0, (route.trafficFactor - 1.0) * 0.65);
    const corridorIndex = Number(
      Math.max(
        0,
        Math.min(1, avgSegIndex * 0.78 + baselineFriction + Math.min(0.24, corridorVehicles * 0.06))
      ).toFixed(3)
    );
    const speedMultiplier = Number(
      congestionIndexToSpeedMultiplier(corridorIndex).toFixed(3)
    );
    const oneWayTiles = Math.max(4, outPath.totalLengthTiles);
    const baselineOneWaySimMinutes = Number((oneWayTiles / nominalVehicleSpeed).toFixed(1));
    const estimatedOneWaySimMinutes = Number(
      (oneWayTiles / (nominalVehicleSpeed * speedMultiplier)).toFixed(1)
    );

    corridors[route.id] = {
      routeId: route.id,
      congestionIndex: corridorIndex,
      speedMultiplier,
      activeVehiclesOnCorridor: corridorVehicles,
      estimatedOneWaySimMinutes,
      baselineOneWaySimMinutes,
      severity: classifyCongestionSeverity(corridorIndex),
    };
  }

  const cityAverageIndex = Number(
    (graph.segments.length > 0 ? sumIndex / graph.segments.length : 0).toFixed(3)
  );

  return {
    cityAverageIndex,
    citySeverity: classifyCongestionSeverity(cityAverageIndex),
    rankCongestionIndex: Number(rankCongestionIndex.toFixed(3)),
    segments,
    corridors,
  };
}
