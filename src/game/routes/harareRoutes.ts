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
  // --- KE-D10 GREATER HARARE METROPOLITAN EXPANSION CORRIDORS (Zones 2-4) ---
  {
    id: 'southerton-cbd',
    name: 'Southerton Industrial ↔ CBD',
    originName: 'Harare CBD (Bay 1)',
    destinationName: 'Southerton Factories',
    district: 'southerton',
    corridorCharacter: 'Early-morning industrial shift belt along Simon Mazorodze & Highfield Rd',
    demandTier: 'High',
    distanceKm: 6.8,
    baseFare: 1.25,
    minFare: 0.75,
    maxFare: 1.75,
    baseDemandPerHour: 60,
    trafficFactor: 1.2,
    competitionLevel: 0.52,
    rankFeePerDay: 13,
    acquisitionCost: 1500,
    starterOwned: false,
    corridorColor: '#64748B',
    activeInPrototype: true,
    assignedBayNumber: 1,
    originNodeId: 'cbd_bay_1',
    destinationNodeId: 'term_mbare',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_mazorodze'],
    returnViaNodeIds: ['int_chinhoyi_mazorodze', 'int_chinhoyi_rank'],
  },
  {
    id: 'highfield-cbd',
    name: 'Highfield (Machipisa) ↔ CBD',
    originName: 'Harare CBD (Bay 2)',
    destinationName: 'Machipisa Rank · Highfield',
    district: 'highfield',
    corridorCharacter: 'Dense historic township corridor anchored by bustling Machipisa shopping centre',
    demandTier: 'Very High',
    distanceKm: 9.5,
    baseFare: 1.25,
    minFare: 0.75,
    maxFare: 2.0,
    baseDemandPerHour: 74,
    trafficFactor: 1.24,
    competitionLevel: 0.64,
    rankFeePerDay: 14,
    acquisitionCost: 1900,
    starterOwned: false,
    corridorColor: '#B45309',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_glen_view',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_mazorodze', 'int_chinhoyi_mazorodze'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'westgate-cbd',
    name: 'Westgate ↔ CBD',
    originName: 'Harare CBD (Bay 3)',
    destinationName: 'Westgate Mall',
    district: 'westgate',
    corridorCharacter: 'North-western retail & office express corridor along Lomagundi Road',
    demandTier: 'Medium-High',
    distanceKm: 14.5,
    baseFare: 2.0,
    minFare: 1.25,
    maxFare: 2.75,
    baseDemandPerHour: 52,
    trafficFactor: 1.16,
    competitionLevel: 0.44,
    rankFeePerDay: 15,
    acquisitionCost: 2100,
    starterOwned: false,
    corridorColor: '#0D9488',
    activeInPrototype: true,
    assignedBayNumber: 3,
    originNodeId: 'cbd_bay_3',
    destinationNodeId: 'term_warren_park',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_chinhoyi_samora', 'int_warren_north'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'budiriro-cbd',
    name: 'Budiriro ↔ CBD',
    originName: 'Harare CBD (Bay 2)',
    destinationName: 'Budiriro 5 Terminus',
    district: 'budiriro',
    corridorCharacter: 'Long outer south-western high-density run along High Glen & Patrenda Way',
    demandTier: 'Very High',
    distanceKm: 16.5,
    baseFare: 1.75,
    minFare: 1.25,
    maxFare: 2.5,
    baseDemandPerHour: 72,
    trafficFactor: 1.26,
    competitionLevel: 0.6,
    rankFeePerDay: 15,
    acquisitionCost: 2300,
    starterOwned: false,
    corridorColor: '#15803D',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_glen_view',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_mazorodze', 'int_chinhoyi_mazorodze'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'kuwadzana-cbd',
    name: 'Kuwadzana ↔ CBD',
    originName: 'Harare CBD (Bay 2)',
    destinationName: 'Kuwadzana Extension',
    district: 'kuwadzana',
    corridorCharacter: 'Major Bulawayo Road (A5) arterial serving Harare’s western residential belt',
    demandTier: 'Very High',
    distanceKm: 15.8,
    baseFare: 1.75,
    minFare: 1.25,
    maxFare: 2.5,
    baseDemandPerHour: 75,
    trafficFactor: 1.28,
    competitionLevel: 0.62,
    rankFeePerDay: 16,
    acquisitionCost: 2400,
    starterOwned: false,
    corridorColor: '#2563EB',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_warren_park',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_chinhoyi_samora', 'int_warren_north'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'dzivarasekwa-cbd',
    name: 'Dzivarasekwa ↔ CBD',
    originName: 'Harare CBD (Bay 2)',
    destinationName: 'Dzivarasekwa 3',
    district: 'dzivarasekwa',
    corridorCharacter: 'Western residential loop linking Kirkman & Bulawayo Road into CBD',
    demandTier: 'High',
    distanceKm: 15.2,
    baseFare: 1.75,
    minFare: 1.0,
    maxFare: 2.5,
    baseDemandPerHour: 64,
    trafficFactor: 1.2,
    competitionLevel: 0.56,
    rankFeePerDay: 14,
    acquisitionCost: 2150,
    starterOwned: false,
    corridorColor: '#4F46E5',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_warren_park',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_chinhoyi_samora', 'int_warren_north'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_rank'],
  },
  {
    id: 'mount-pleasant-cbd',
    name: 'Mount Pleasant (UZ) ↔ CBD',
    originName: 'Harare CBD (Bay 3)',
    destinationName: 'University of Zimbabwe Gate',
    district: 'mount_pleasant',
    corridorCharacter: 'Steady academic & professional corridor along Second Street Extension',
    demandTier: 'Medium-High',
    distanceKm: 10.2,
    baseFare: 2.0,
    minFare: 1.25,
    maxFare: 3.0,
    baseDemandPerHour: 58,
    trafficFactor: 1.12,
    competitionLevel: 0.42,
    rankFeePerDay: 16,
    acquisitionCost: 2350,
    starterOwned: false,
    corridorColor: '#7C3AED',
    activeInPrototype: true,
    assignedBayNumber: 3,
    originNodeId: 'cbd_bay_3',
    destinationNodeId: 'term_avondale',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_avondale_east'],
    returnViaNodeIds: ['int_avondale_samora', 'int_chinhoyi_samora', 'int_chinhoyi_rank'],
  },
  {
    id: 'mabvuku-cbd',
    name: 'Mabvuku–Tafara ↔ CBD',
    originName: 'Harare CBD (Bay 1)',
    destinationName: 'Mabvuku & Tafara Terminus',
    district: 'mabvuku',
    corridorCharacter: 'Long-range eastern Mutare Road (A3) trunk corridor with high commuter loyalty',
    demandTier: 'Very High',
    distanceKm: 20.5,
    baseFare: 2.25,
    minFare: 1.5,
    maxFare: 3.25,
    baseDemandPerHour: 78,
    trafficFactor: 1.3,
    competitionLevel: 0.58,
    rankFeePerDay: 18,
    acquisitionCost: 2950,
    starterOwned: false,
    corridorColor: '#C2410C',
    activeInPrototype: true,
    assignedBayNumber: 1,
    originNodeId: 'cbd_bay_1',
    destinationNodeId: 'term_chitungwiza',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_rank', 'int_seke_north'],
    returnViaNodeIds: ['int_seke_south', 'int_nyerere_south', 'int_nyerere_mazorodze', 'int_chinhoyi_mazorodze', 'int_chinhoyi_rank'],
  },
  {
    id: 'borrowdale-express',
    name: 'Borrowdale Village Express ↔ CBD',
    originName: 'Harare CBD (Bay 3)',
    destinationName: 'Sam Levy’s Village · Borrowdale',
    district: 'borrowdale',
    corridorCharacter: 'Executive northern corridor rewarding clean Quantum shuttles with top-tier fares',
    demandTier: 'Medium-High',
    distanceKm: 14.8,
    baseFare: 2.75,
    minFare: 1.75,
    maxFare: 4.0,
    baseDemandPerHour: 54,
    trafficFactor: 1.14,
    competitionLevel: 0.36,
    rankFeePerDay: 20,
    acquisitionCost: 3400,
    starterOwned: false,
    corridorColor: '#0F766E',
    activeInPrototype: true,
    assignedBayNumber: 3,
    originNodeId: 'cbd_bay_3',
    destinationNodeId: 'term_avondale',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_avondale_east'],
    returnViaNodeIds: ['int_avondale_samora', 'int_chinhoyi_samora', 'int_chinhoyi_rank'],
  },
  {
    id: 'mufakose-cbd',
    name: 'Mufakose ↔ Rezende',
    originName: 'Rezende Bus Stop (Bay 2)',
    destinationName: 'Mufakose Terminus',
    district: 'mufakose',
    corridorCharacter: 'High-volume south-western commuter corridor via Samora Machel Ave, Bulawayo Rd & Crowborough Way',
    demandTier: 'Very High',
    distanceKm: 16.22,
    baseFare: 1.75,
    minFare: 1.0,
    maxFare: 2.75,
    baseDemandPerHour: 76,
    trafficFactor: 1.28,
    competitionLevel: 0.56,
    rankFeePerDay: 14,
    acquisitionCost: 1950,
    starterOwned: false,
    corridorColor: '#D97706',
    activeInPrototype: true,
    assignedBayNumber: 2,
    originNodeId: 'cbd_bay_2',
    destinationNodeId: 'term_warren_park',
    outboundViaNodeIds: ['cbd_rank_east', 'int_nyerere_samora', 'int_chinhoyi_samora', 'int_warren_north'],
    returnViaNodeIds: ['int_warren_south', 'int_chinhoyi_samora', 'int_chinhoyi_rank'],
  },
  {
    id: 'vainona-cbd',
    name: 'Vainona ↔ Rezende',
    originName: 'Rezende Bus Stop (Bay 3)',
    destinationName: 'Vainona Shops · Alpes Rd',
    district: 'vainona',
    corridorCharacter: 'Steady northern commuter & school corridor via Second Street Ext, Alpes Rd & Harare Drive',
    demandTier: 'Medium-High',
    distanceKm: 11.78,
    baseFare: 2.25,
    minFare: 1.5,
    maxFare: 3.5,
    baseDemandPerHour: 56,
    trafficFactor: 1.15,
    competitionLevel: 0.4,
    rankFeePerDay: 16,
    acquisitionCost: 2450,
    starterOwned: false,
    corridorColor: '#0D9488',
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
  const useCache = graph === HARARE_ROAD_GRAPH;
  const cacheKey = hasDisruptions
    ? `${route.id}:${direction}:d:${disruptedSegmentIds!.join(',')}`
    : `${route.id}:${direction}`;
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
