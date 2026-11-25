import type { FleetVehicle } from '../vehicles/types';
import {
  getRouteById,
  HARARE_ROUTES,
  resolveRouteDirectionalPath,
  type RouteDefinition,
} from './harareRoutes';
import { HARARE_ROAD_GRAPH, type RoadGraph } from './roadGraph';

export interface RouteRuntimeState {
  routeId: string;
  owned: boolean;
  acquiredOnDay: number | null;
  tripsCompleted: number;
  /** Active passenger fare in US$ clamped within [minFare, maxFare] (KE-D3) */
  currentFare: number;
  /** Cumulative fare revenue earned on this corridor today (KE-D3) */
  revenueToday: number;
  /** Completed passenger journeys served on this corridor today (KE-D3) */
  passengersServedToday: number;
  /** Waiting passengers who abandoned queues on this corridor today (KE-D3) */
  abandonedToday: number;
}

export interface RouteActionResult<T = undefined> {
  ok: boolean;
  cost: number;
  message: string;
  error?: string;
  data?: T;
}

export interface RouteCoverageSummary {
  totalRoutes: number;
  ownedRoutes: number;
  unownedRoutes: number;
  totalFleet: number;
  operatingVehicles: number;
  awaitingDispatchVehicles: number;
  maintenanceVehicles: number;
  totalAssignedCapacity: number;
  perRoute: Record<
    string,
    {
      routeId: string;
      owned: boolean;
      assignedVehicleIds: string[];
      operatingCount: number;
      awaitingDispatchCount: number;
      totalCapacity: number;
    }
  >;
}

/**
 * Initializes authoritative route ownership records for a fresh Harare game.
 * Optionally accepts custom starter route IDs (useful for testing acquisition of any corridor).
 */
export function createInitialRouteStates(
  starterOwnedRouteIds?: readonly string[]
): RouteRuntimeState[] {
  const starterSet = starterOwnedRouteIds
    ? new Set(starterOwnedRouteIds)
    : new Set(HARARE_ROUTES.filter((r) => r.starterOwned).map((r) => r.id));

  return HARARE_ROUTES.map((route) => {
    const owned = starterSet.has(route.id);
    return {
      routeId: route.id,
      owned,
      acquiredOnDay: owned ? 1 : null,
      tripsCompleted: 0,
      currentFare: route.baseFare,
      revenueToday: 0,
      passengersServedToday: 0,
      abandonedToday: 0,
    };
  });
}

export function isRouteOwned(
  routeStates: readonly RouteRuntimeState[],
  routeId: string
): boolean {
  return routeStates.some((rs) => rs.routeId === routeId && rs.owned);
}

/**
 * Pure commercial route acquisition validation & state update.
 */
export function attemptAcquireRoute(params: {
  routeId: string;
  routeStates: RouteRuntimeState[];
  availableCash: number;
  currentDay: number;
}): RouteActionResult<{ route: RouteDefinition }> {
  const route = getRouteById(params.routeId);
  if (!route) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Unknown Harare route: ${params.routeId}.`,
    };
  }

  const state = params.routeStates.find((rs) => rs.routeId === route.id);
  if (!state) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Route state not initialized for ${route.name}.`,
    };
  }

  if (state.owned) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `${route.name} is already owned by your company.`,
    };
  }

  if (params.availableCash < route.acquisitionCost) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Insufficient funds to acquire ${route.name}: need US$${route.acquisitionCost.toLocaleString()}, have US$${params.availableCash.toFixed(0)}.`,
    };
  }

  state.owned = true;
  state.acquiredOnDay = params.currentDay;

  return {
    ok: true,
    cost: route.acquisitionCost,
    message: `Acquired operating license for ${route.name} (-US$${route.acquisitionCost.toLocaleString()}).`,
    data: { route },
  };
}

/**
 * Pure fleet-to-route assignment validation & state transition.
 * Enforces:
 *  - Target route must exist and be owned
 *  - Vehicle must exist and not be undergoing maintenance or broken down
 *  - Prevents redundant duplicate assignment to the same route
 *  - Updates authoritative `assignedRouteId`, `assignedBayNumber`, destination board,
 *    and stages vehicle at its CBD Rank Bay awaiting dispatch (or ready for immediate dispatch).
 */
export function assignVehicleToOwnedRoute(params: {
  vehicle: FleetVehicle | undefined;
  routeId: string;
  routeStates: readonly RouteRuntimeState[];
  graph?: RoadGraph;
  dispatchImmediately?: boolean;
}): RouteActionResult<{ vehicleId: string; routeId: string }> {
  const { vehicle, routeId, routeStates } = params;
  const graph = params.graph ?? HARARE_ROAD_GRAPH;

  if (!vehicle) {
    return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
  }

  const route = getRouteById(routeId);
  if (!route) {
    return { ok: false, cost: 0, message: '', error: `Unknown route: ${routeId}.` };
  }

  if (!isRouteOwned(routeStates, route.id)) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Cannot assign ${vehicle.name}: acquire ${route.name} first.`,
    };
  }

  if (vehicle.status === 'maintenance' || vehicle.status === 'broken_down') {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `${vehicle.name} cannot be assigned while in ${vehicle.status.replace('_', ' ')}.`,
    };
  }

  if (vehicle.assignedRouteId === route.id && !vehicle.awaitingDispatch) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `${vehicle.name} is already assigned to ${route.name}.`,
    };
  }

  const outbound = resolveRouteDirectionalPath(route, 'outbound', graph);
  if (!outbound.reachable || outbound.polyline.length < 2) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Road graph path unavailable for ${route.name}.`,
    };
  }

  vehicle.assignedRouteId = route.id;
  vehicle.assignedBayNumber = route.assignedBayNumber;
  vehicle.customization.destinationBoardText = route.name.toUpperCase();
  vehicle.routeDirection = 'outbound';
  vehicle.waypointIndex = 0;
  vehicle.segmentProgress = 0;
  vehicle.position = { ...outbound.polyline[0] };
  vehicle.currentRoadName = outbound.edges[0]?.roadName ?? 'Central Rank Apron';
  vehicle.dwellTimerSimMinutes = 0;

  if (params.dispatchImmediately) {
    vehicle.status = 'in_transit';
    vehicle.awaitingDispatch = false;
    return {
      ok: true,
      cost: 0,
      message: `Assigned and dispatched ${vehicle.name} onto ${route.name}.`,
      data: { vehicleId: vehicle.id, routeId: route.id },
    };
  }

  vehicle.status = 'idle';
  vehicle.awaitingDispatch = true;
  return {
    ok: true,
    cost: 0,
    message: `Assigned ${vehicle.name} to ${route.name} (awaiting dispatch at Bay ${route.assignedBayNumber}).`,
    data: { vehicleId: vehicle.id, routeId: route.id },
  };
}

/**
 * Pure vehicle dispatch validation & transition from idle / boarding into active road-graph transit.
 */
export function dispatchAssignedVehicle(params: {
  vehicle: FleetVehicle | undefined;
  routeStates: readonly RouteRuntimeState[];
  graph?: RoadGraph;
}): RouteActionResult<{ vehicleId: string; routeId: string }> {
  const { vehicle, routeStates } = params;
  const graph = params.graph ?? HARARE_ROAD_GRAPH;

  if (!vehicle) {
    return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
  }
  if (vehicle.status === 'maintenance' || vehicle.status === 'broken_down') {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `${vehicle.name} cannot be dispatched while undergoing ${vehicle.status.replace('_', ' ')}.`,
    };
  }
  const route = getRouteById(vehicle.assignedRouteId);
  if (!route) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `${vehicle.name} has no valid assigned route.`,
    };
  }
  if (!isRouteOwned(routeStates, route.id)) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Cannot dispatch onto unowned route ${route.name}.`,
    };
  }

  const activePath = resolveRouteDirectionalPath(route, vehicle.routeDirection, graph);
  if (!activePath.reachable || activePath.polyline.length < 2) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `No traversable road path found for ${route.name}.`,
    };
  }

  if (vehicle.status === 'idle' || vehicle.awaitingDispatch) {
    vehicle.routeDirection = 'outbound';
    vehicle.waypointIndex = 0;
    vehicle.segmentProgress = 0;
    vehicle.position = { ...activePath.polyline[0] };
    vehicle.currentRoadName = activePath.edges[0]?.roadName ?? 'Central Rank Apron';
  }

  vehicle.status = 'in_transit';
  vehicle.awaitingDispatch = false;
  vehicle.dwellTimerSimMinutes = 0;

  return {
    ok: true,
    cost: 0,
    message: `Dispatched ${vehicle.name} on ${route.name} (${vehicle.routeDirection === 'outbound' ? `toward ${route.destinationName}` : 'returning to CBD'}).`,
    data: { vehicleId: vehicle.id, routeId: route.id },
  };
}

/**
 * Computes authoritative route network coverage & fleet allocation summary (zero fabricated revenue/demand).
 */
export function computeRouteCoverageSummary(
  fleet: readonly FleetVehicle[],
  routeStates: readonly RouteRuntimeState[]
): RouteCoverageSummary {
  const perRoute: RouteCoverageSummary['perRoute'] = {};
  for (const route of HARARE_ROUTES) {
    perRoute[route.id] = {
      routeId: route.id,
      owned: isRouteOwned(routeStates, route.id),
      assignedVehicleIds: [],
      operatingCount: 0,
      awaitingDispatchCount: 0,
      totalCapacity: 0,
    };
  }

  let operatingVehicles = 0;
  let awaitingDispatchVehicles = 0;
  let maintenanceVehicles = 0;
  let totalAssignedCapacity = 0;

  for (const v of fleet) {
    if (v.status === 'maintenance' || v.status === 'broken_down') {
      maintenanceVehicles += 1;
    } else if (v.awaitingDispatch || v.status === 'idle') {
      awaitingDispatchVehicles += 1;
    } else {
      operatingVehicles += 1;
    }

    const bucket = perRoute[v.assignedRouteId];
    if (bucket) {
      bucket.assignedVehicleIds.push(v.id);
      bucket.totalCapacity += v.capacity;
      totalAssignedCapacity += v.capacity;
      if (v.awaitingDispatch || v.status === 'idle') {
        bucket.awaitingDispatchCount += 1;
      } else if (v.status !== 'maintenance' && v.status !== 'broken_down') {
        bucket.operatingCount += 1;
      }
    }
  }

  const ownedRoutes = routeStates.filter((rs) => rs.owned).length;
  return {
    totalRoutes: HARARE_ROUTES.length,
    ownedRoutes,
    unownedRoutes: HARARE_ROUTES.length - ownedRoutes,
    totalFleet: fleet.length,
    operatingVehicles,
    awaitingDispatchVehicles,
    maintenanceVehicles,
    totalAssignedCapacity,
    perRoute,
  };
}
