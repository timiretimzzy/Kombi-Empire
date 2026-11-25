import type { GridPoint } from '../simulation/types';
import type { RouteDirection } from '../vehicles/types';
import {
  findOptimalRoadPath,
  type RoadPathResult,
} from './pathfinding';
import {
  HARARE_ROAD_GRAPH,
  type HarareDistrictId,
  type RoadGraph,
} from './roadGraph';

export type DemandTier = 'Very High' | 'High' | 'Medium-High' | 'Medium';

export interface RouteDefinition {
  id: string;
  name: string;
  originName: string;
  destinationName: string;
  district: HarareDistrictId;
  corridorCharacter: string;
  demandTier: DemandTier;
  distanceKm: number;
  baseFare: number;
  minFare: number;
  maxFare: number;
  baseDemandPerHour: number;
  trafficFactor: number; // 1.0 = free flow, >1.0 = congested
  competitionLevel: number; // 0..1
  rankFeePerDay: number;
  /** Commercial license / corridor acquisition fee in US$ (KE-D2) */
  acquisitionCost: number;
  /** Whether the player starts a fresh game already licensed on this corridor */
  starterOwned: boolean;
  /** Semantic corridor highlight color for the 3D route overlay */
  corridorColor: string;
  /** Kept true for all 5 interconnected KE-D2 corridors (legacy compatibility flag) */
  activeInPrototype: boolean;
  assignedBayNumber: number;
  /** Road graph interchange origin (CBD Central Rank bay) & suburban destination terminal */
  originNodeId: string;
  destinationNodeId: string;
  /** Optional intermediate intersection nodes guiding outbound / return arterial routing */
  outboundViaNodeIds: readonly string[];
  returnViaNodeIds: readonly string[];
  /** Waypoint index corresponding to the rank loading bay stop in full closed loop */
  rankStopWaypointIndex: number;
  /** Full graph-computed loop waypoints (outbound + return) */
  waypoints: GridPoint[];
}

type RouteBaseSpec = Omit<RouteDefinition, 'waypoints' | 'rankStopWaypointIndex'>;

const ROUTE_BASE_SPECS: readonly RouteBaseSpec[] = [
  {
    id: 'mbare-cbd',
    name: 'Mbare ↔ CBD',
    originName: 'Harare CBD (Bay 1)',
    destinationName: 'Mbare Musika',
    district: 'mbare',
    corridorCharacter: 'Short, very high demand market corridor with rapid turnaround and fierce competition',
    demandTier: 'Very High',
    distanceKm: 4.5,
    baseFare: 1.0,
    minFare: 0.5,
    maxFare: 1.5,
    baseDemandPerHour: 76,
    trafficFactor: 1.28,
    competitionLevel: 0.78,
    rankFeePerDay: 14,
    acquisitionCost: 1200,
    starterOwned: true,
    corridorColor: '#E9A13B',
    activeInPrototype: true,
    assignedBayNumber: 1,
    originNodeId: 'cbd_bay_1',
    destinationNodeId: 'term_mbare',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_mazorodze'],
    returnViaNodeIds: ['int_chinhoyi_mazorodze', 'int_chinhoyi_rank'],
  },
  {
    id: 'glen-view-cbd',
    name: 'Glen View ↔ CBD',
    originName: 'Harare CBD (Bay 2)',
    destinationName: 'Glen View Area 8',
    district: 'glen_view',
    corridorCharacter: 'Medium-distance southwestern residential and industrial corridor with strong peak demand',
    demandTier: 'High',
    distanceKm: 11.5,
    baseFare: 1.5,
    minFare: 1.0,
    maxFare: 2.25,
    baseDemandPerHour: 62,
    trafficFactor: 1.18,
    competitionLevel: 0.55,
    rankFeePerDay: 12,
    acquisitionCost: 1800,
    starterOwned: true,
    corridorColor: '#579B4B',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_glen_view',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_mazorodze', 'int_chinhoyi_mazorodze'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'chitungwiza-cbd',
    name: 'Chitungwiza ↔ CBD',
    originName: 'Harare CBD (Bay 1)',
    destinationName: 'Chitungwiza Makoni',
    district: 'chitungwiza',
    corridorCharacter: 'Long suburban Seke Highway corridor with very high commuter volume and higher fuel burn',
    demandTier: 'Very High',
    distanceKm: 24.0,
    baseFare: 2.5,
    minFare: 1.75,
    maxFare: 3.5,
    baseDemandPerHour: 84,
    trafficFactor: 1.35,
    competitionLevel: 0.68,
    rankFeePerDay: 18,
    acquisitionCost: 2800,
    starterOwned: false,
    corridorColor: '#A95637',
    activeInPrototype: true,
    assignedBayNumber: 1,
    originNodeId: 'cbd_bay_1',
    destinationNodeId: 'term_chitungwiza',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_rank', 'int_seke_north'],
    returnViaNodeIds: ['int_seke_south', 'int_nyerere_south', 'int_nyerere_mazorodze', 'int_chinhoyi_mazorodze', 'int_chinhoyi_rank'],
  },
  {
    id: 'warren-park-cbd',
    name: 'Warren Park ↔ CBD',
    originName: 'Harare CBD (Bay 2)',
    destinationName: 'Warren Park D',
    district: 'warren_park',
    corridorCharacter: 'Short-medium western residential commuter corridor via Samora Machel and Bulawayo Rd',
    demandTier: 'Medium-High',
    distanceKm: 8.5,
    baseFare: 1.25,
    minFare: 0.75,
    maxFare: 1.75,
    baseDemandPerHour: 56,
    trafficFactor: 1.15,
    competitionLevel: 0.5,
    rankFeePerDay: 11,
    acquisitionCost: 1600,
    starterOwned: false,
    corridorColor: '#3E84A8',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_warren_park',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_chinhoyi_samora', 'int_warren_north'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'avondale-cbd',
    name: 'Avondale ↔ CBD',
    originName: 'Harare CBD (Bay 3)',
    destinationName: 'Avondale Plaza',
    district: 'avondale',
    corridorCharacter: 'Short-medium northern commercial corridor with higher fare tolerance and comfort sensitivity',
    demandTier: 'Medium',
    distanceKm: 6.2,
    baseFare: 2.0,
    minFare: 1.25,
    maxFare: 3.0,
    baseDemandPerHour: 44,
    trafficFactor: 1.1,
    competitionLevel: 0.38,
    rankFeePerDay: 16,
    acquisitionCost: 2200,
    starterOwned: true,
    corridorColor: '#8B5CF6',
    activeInPrototype: true,
    assignedBayNumber: 3,
    originNodeId: 'cbd_bay_3',
    destinationNodeId: 'term_avondale',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_avondale_east'],
    returnViaNodeIds: ['int_avondale_samora', 'int_chinhoyi_samora', 'int_chinhoyi_rank'],
  },
];

const directionalPathCache = new Map<string, RoadPathResult>();

/**
 * Resolves and caches the deterministic road-graph path for a route in either direction:
 * - 'outbound': CBD Central Rank Bay -> Intersections -> Suburban Destination Terminal
 * - 'return':   Suburban Destination Terminal -> Intersections -> CBD Central Rank Bay
 */
export function resolveRouteDirectionalPath(
  route: Pick<
    RouteDefinition,
    'id' | 'originNodeId' | 'destinationNodeId' | 'outboundViaNodeIds' | 'returnViaNodeIds'
  >,
  direction: RouteDirection,
  graph: RoadGraph = HARARE_ROAD_GRAPH,
  disruptedSegmentIds?: readonly string[]
): RoadPathResult {
  const hasDisruptions = Boolean(disruptedSegmentIds && disruptedSegmentIds.length > 0);
  const useCache = graph === HARARE_ROAD_GRAPH && !hasDisruptions;
  const cacheKey = `${route.id}:${direction}`;
  if (useCache) {
    const hit = directionalPathCache.get(cacheKey);
    if (hit) return hit;
  }

  const start = direction === 'outbound' ? route.originNodeId : route.destinationNodeId;
  const goal = direction === 'outbound' ? route.destinationNodeId : route.originNodeId;
  // When active road disruptions exist, release fixed viaNodeIds so Dijkstra genuinely reroutes around blocked streets!
  const via = hasDisruptions
    ? undefined
    : direction === 'outbound'
      ? route.outboundViaNodeIds
      : route.returnViaNodeIds;

  const result = findOptimalRoadPath(graph, start, goal, {
    viaNodeIds: via,
    disruptedSegmentIds: hasDisruptions ? new Set(disruptedSegmentIds) : undefined,
    laneOffsetTiles: 0.16,
    turnFilletTiles: 0.24,
  });

  if (useCache) {
    directionalPathCache.set(cacheKey, result);
  }
  return result;
}

function buildGraphBackedRoutes(): RouteDefinition[] {
  return ROUTE_BASE_SPECS.map((spec) => {
    const outPath = resolveRouteDirectionalPath(spec, 'outbound', HARARE_ROAD_GRAPH);
    const retPath = resolveRouteDirectionalPath(spec, 'return', HARARE_ROAD_GRAPH);
    const loopWaypoints: GridPoint[] = [
      ...outPath.polyline,
      ...retPath.polyline.slice(1, Math.max(1, retPath.polyline.length - 1)),
    ];

    return {
      ...spec,
      rankStopWaypointIndex: 0,
      waypoints: loopWaypoints,
    };
  });
}

export const HARARE_ROUTES: RouteDefinition[] = buildGraphBackedRoutes();

export function getRouteById(id: string): RouteDefinition | undefined {
  return HARARE_ROUTES.find((route) => route.id === id);
}

/**
 * Computes total geometric loop length in grid tiles.
 */
export function computeRouteLoopLengthTiles(waypoints: readonly GridPoint[]): number {
  if (waypoints.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < waypoints.length; i += 1) {
    const a = waypoints[i];
    const b = waypoints[(i + 1) % waypoints.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}
