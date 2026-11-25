import { roundCurrency } from '../economy/finance';
import {
  getRouteById,
  HARARE_ROUTES,
  type RouteDefinition,
} from '../routes/harareRoutes';
import type { RouteRuntimeState } from '../routes/routeManager';
import type { FleetVehicle, RouteDirection } from '../vehicles/types';
import { SeededRng, type SeededRngState } from './prng';
import {
  getCorridorDemandProfile,
  getCorridorPeriodMultiplier,
  TRANSPORT_SIM_CONFIG,
} from './transportConfig';
import type { TimePeriod } from './types';

export type PassengerLifecycleState =
  | 'waiting'
  | 'boarding'
  | 'onboard'
  | 'alighting'
  | 'completed'
  | 'abandoned';

export interface PassengerCohort {
  id: string;
  routeId: string;
  direction: RouteDirection;
  originNodeId: string;
  destinationNodeId: string;
  count: number;
  createdAtTotalSimMin: number;
  waitingSimMinutes: number;
  patienceSimMinutes: number;
  maxWillingFare: number;
  fareLockedPerPax: number;
  state: PassengerLifecycleState;
}

export interface StationQueueState {
  queueKey: string; // `${routeId}:${direction}`
  routeId: string;
  direction: RouteDirection;
  originNodeId: string;
  destinationNodeId: string;
  cohorts: PassengerCohort[];
  demandAccumulator: number;
  generatedToday: number;
  boardedToday: number;
  abandonedToday: number;
  waitSumSimMinutes: number;
  waitSamples: number;
  lastHourlyDemandRate: number;
}

export interface RoutePricingState {
  routeId: string;
  setFare: number;
  effectiveFare: number;
  demandMultiplier: number;
}

export interface VehiclePassengerManifest {
  onboardCohorts: PassengerCohort[];
  boardingQueue: PassengerCohort[];
  alightingQueue: PassengerCohort[];
  transferTimerSimMinutes: number;
  tripRevenueEarned: number;
  leftBehindLastDeparture: number;
}

export interface PassengerAccounting {
  totalGenerated: number;
  totalBoarded: number;
  totalCompleted: number;
  totalAbandoned: number;
  totalFareRevenue: number;
  completedWaitSumSimMin: number;
  completedWaitSamples: number;
}

export interface PassengerSimulationState {
  rngState: SeededRngState;
  nextCohortSeq: number;
  totalSimMinutesElapsed: number;
  generationTimerSimMin: number;
  queues: Record<string, StationQueueState>;
  pricing: Record<string, RoutePricingState>;
  accounting: PassengerAccounting;
}

export interface QueueMetricsSummary {
  queueKey: string;
  routeId: string;
  direction: RouteDirection;
  originNodeId: string;
  destinationNodeId: string;
  waitingPassengers: number;
  cohortCount: number;
  averageWaitSimMin: number;
  longestWaitSimMin: number;
  generatedToday: number;
  boardedToday: number;
  abandonedToday: number;
  hourlyDemandRate: number;
}

export interface ConservationCheckResult {
  valid: boolean;
  totalGenerated: number;
  waitingCount: number;
  boardingCount: number;
  onboardCount: number;
  alightingCount: number;
  completedCount: number;
  abandonedCount: number;
  accountedTotal: number;
  diff: number;
}

export function makeQueueKey(routeId: string, direction: RouteDirection): string {
  return `${routeId}:${direction}`;
}

export function createEmptyManifest(): VehiclePassengerManifest {
  return {
    onboardCohorts: [],
    boardingQueue: [],
    alightingQueue: [],
    transferTimerSimMinutes: 0,
    tripRevenueEarned: 0,
    leftBehindLastDeparture: 0,
  };
}

export function cloneManifest(manifest: VehiclePassengerManifest): VehiclePassengerManifest {
  return {
    onboardCohorts: manifest.onboardCohorts.map((c) => ({ ...c })),
    boardingQueue: manifest.boardingQueue.map((c) => ({ ...c })),
    alightingQueue: manifest.alightingQueue.map((c) => ({ ...c })),
    transferTimerSimMinutes: manifest.transferTimerSimMinutes,
    tripRevenueEarned: manifest.tripRevenueEarned,
    leftBehindLastDeparture: manifest.leftBehindLastDeparture,
  };
}

export function countCohortsPax(cohorts: readonly PassengerCohort[]): number {
  let sum = 0;
  for (const c of cohorts) sum += c.count;
  return sum;
}

export function countManifestOnboard(manifest: VehiclePassengerManifest): number {
  return countCohortsPax(manifest.onboardCohorts);
}

export function countManifestBoarding(manifest: VehiclePassengerManifest): number {
  return countCohortsPax(manifest.boardingQueue);
}

export function countManifestAlighting(manifest: VehiclePassengerManifest): number {
  return countCohortsPax(manifest.alightingQueue);
}

export function countManifestTotalOccupied(manifest: VehiclePassengerManifest): number {
  return countManifestOnboard(manifest) + countManifestBoarding(manifest);
}

export function getManifestDestinationBreakdown(
  manifest: VehiclePassengerManifest
): Record<string, number> {
  const breakdown: Record<string, number> = {};
  for (const c of manifest.onboardCohorts) {
    breakdown[c.destinationNodeId] = (breakdown[c.destinationNodeId] ?? 0) + c.count;
  }
  return breakdown;
}

export function clampRouteFare(route: RouteDefinition, proposedFare: number): number {
  const safe = Number.isFinite(proposedFare) ? proposedFare : route.baseFare;
  return roundCurrency(Math.max(route.minFare, Math.min(route.maxFare, safe)));
}

/**
 * Pure corridor-specific fare elasticity multiplier.
 * Higher fares reduce demand proportionally to corridor elasticity exponent;
 * lower fares boost demand up to a bounded saturation ceiling so rock-bottom pricing
 * never guarantees infinite volume or profit.
 */
export function computeFareElasticityMultiplier(
  route: RouteDefinition,
  effectiveFare: number
): number {
  const profile = getCorridorDemandProfile(route.id);
  const safeFare = Math.max(0.25, effectiveFare);
  const ratio = route.baseFare / safeFare;
  const raw = Math.pow(ratio, profile.elasticityExponent);
  return Number(
    Math.max(
      TRANSPORT_SIM_CONFIG.minFareDemandMultiplier,
      Math.min(TRANSPORT_SIM_CONFIG.maxFareDemandMultiplier, raw)
    ).toFixed(4)
  );
}

/**
 * Computes deterministic hourly demand rate for a specific corridor & travel direction.
 */
export function computeCorridorHourlyDemandRate(params: {
  route: RouteDefinition;
  direction: RouteDirection;
  period: TimePeriod;
  effectiveFare: number;
  companyReputation: number;
  routeOwned: boolean;
  operatingVehiclesOnRoute: number;
  averageComfort: number; // 0..1
  averageReliability: number; // 0..1
  currentAvgWaitSimMin: number;
}): number {
  const {
    route,
    direction,
    period,
    effectiveFare,
    companyReputation,
    routeOwned,
    operatingVehiclesOnRoute,
    averageComfort,
    averageReliability,
    currentAvgWaitSimMin,
  } = params;

  if (!routeOwned) return 0;

  const profile = getCorridorDemandProfile(route.id);
  const periodMult = getCorridorPeriodMultiplier(route.id, direction, period);
  const fareMult = computeFareElasticityMultiplier(route, effectiveFare);
  const repNorm = Math.max(0, Math.min(1, companyReputation / 100));
  const qualityScore = averageComfort * 0.5 + averageReliability * 0.5;
  const serviceQualityFactor =
    0.82 +
    repNorm * 0.28 +
    (qualityScore - 0.5) * profile.serviceQualityWeight;

  // Service frequency & operational availability factor
  const frequencyFactor =
    operatingVehiclesOnRoute > 0
      ? 1.0 + Math.min(0.28, (operatingVehiclesOnRoute - 1) * 0.14)
      : TRANSPORT_SIM_CONFIG.unservedCorridorDemandFactor;

  // Long waiting times deter fresh commuters from joining an already-backed-up queue
  const waitRatio = currentAvgWaitSimMin / Math.max(8, profile.basePatienceSimMinutes);
  const waitDeterrence = Math.max(0.45, Math.min(1.0, 1.08 - waitRatio * 0.42));

  const competitionShare = 1 - route.competitionLevel * 0.32;
  // Split corridor baseDemandPerHour cleanly across both travel directions using calibrated share
  const directionalBase =
    route.baseDemandPerHour * TRANSPORT_SIM_CONFIG.directionalBaseDemandShare;

  const hourly =
    directionalBase *
    periodMult *
    fareMult *
    serviceQualityFactor *
    frequencyFactor *
    waitDeterrence *
    competitionShare;

  return Number(Math.max(0, hourly).toFixed(3));
}

export function createInitialPassengerSimulationState(params: {
  seed?: number;
  routeStates: readonly RouteRuntimeState[];
  routes?: readonly RouteDefinition[];
  seedInitialStarterQueues?: boolean;
}): PassengerSimulationState {
  const routes = params.routes ?? HARARE_ROUTES;
  const rng = new SeededRng(params.seed);
  const queues: Record<string, StationQueueState> = {};
  const pricing: Record<string, RoutePricingState> = {};
  const accounting: PassengerAccounting = {
    totalGenerated: 0,
    totalBoarded: 0,
    totalCompleted: 0,
    totalAbandoned: 0,
    totalFareRevenue: 0,
    completedWaitSumSimMin: 0,
    completedWaitSamples: 0,
  };

  let nextCohortSeq = 1;

  for (const route of routes) {
    pricing[route.id] = {
      routeId: route.id,
      setFare: route.baseFare,
      effectiveFare: route.baseFare,
      demandMultiplier: 1.0,
    };

    const directions: RouteDirection[] = ['outbound', 'return'];
    for (const dir of directions) {
      const originNodeId = dir === 'outbound' ? route.originNodeId : route.destinationNodeId;
      const destinationNodeId = dir === 'outbound' ? route.destinationNodeId : route.originNodeId;
      const queueKey = makeQueueKey(route.id, dir);
      queues[queueKey] = {
        queueKey,
        routeId: route.id,
        direction: dir,
        originNodeId,
        destinationNodeId,
        cohorts: [],
        demandAccumulator: 0,
        generatedToday: 0,
        boardedToday: 0,
        abandonedToday: 0,
        waitSumSimMinutes: 0,
        waitSamples: 0,
        lastHourlyDemandRate: 0,
      };
    }
  }

  // Seed realistic initial morning-peak waiting cohorts on owned starter corridors so Harare starts alive
  if (params.seedInitialStarterQueues !== false) {
    const ownedSet = new Set(
      params.routeStates.filter((rs) => rs.owned).map((rs) => rs.routeId)
    );
    for (const route of routes) {
      if (!ownedSet.has(route.id)) continue;
      const profile = getCorridorDemandProfile(route.id);

      // Outbound starter cohorts at CBD Central Rank Bays (8–11 pax per starter route)
      const outQueue = queues[makeQueueKey(route.id, 'outbound')];
      const outStarterCounts = route.id === 'mbare-cbd' ? [3, 3, 2, 2] : [3, 2, 2, 1];
      for (const count of outStarterCounts) {
        const cohort: PassengerCohort = {
          id: `pax-${nextCohortSeq++}`,
          routeId: route.id,
          direction: 'outbound',
          originNodeId: route.originNodeId,
          destinationNodeId: route.destinationNodeId,
          count,
          createdAtTotalSimMin: 0,
          waitingSimMinutes: Number((rng.nextFloat() * 4.5).toFixed(2)),
          patienceSimMinutes: profile.basePatienceSimMinutes,
          maxWillingFare: roundCurrency(
            route.baseFare * (1.08 + rng.nextFloat() * (profile.willingnessToPayCeilingRatio - 1.08))
          ),
          fareLockedPerPax: route.baseFare,
          state: 'waiting',
        };
        outQueue.cohorts.push(cohort);
        outQueue.generatedToday += count;
        accounting.totalGenerated += count;
      }

      // Return starter cohorts at Suburban Terminals (6–9 pax waiting for CBD)
      const retQueue = queues[makeQueueKey(route.id, 'return')];
      const retStarterCounts = [3, 2, 2];
      for (const count of retStarterCounts) {
        const cohort: PassengerCohort = {
          id: `pax-${nextCohortSeq++}`,
          routeId: route.id,
          direction: 'return',
          originNodeId: route.destinationNodeId,
          destinationNodeId: route.originNodeId,
          count,
          createdAtTotalSimMin: 0,
          waitingSimMinutes: Number((rng.nextFloat() * 3.5).toFixed(2)),
          patienceSimMinutes: profile.basePatienceSimMinutes,
          maxWillingFare: roundCurrency(
            route.baseFare * (1.08 + rng.nextFloat() * (profile.willingnessToPayCeilingRatio - 1.08))
          ),
          fareLockedPerPax: route.baseFare,
          state: 'waiting',
        };
        retQueue.cohorts.push(cohort);
        retQueue.generatedToday += count;
        accounting.totalGenerated += count;
      }
    }
  }

  return {
    rngState: rng.getState(),
    nextCohortSeq,
    totalSimMinutesElapsed: 0,
    generationTimerSimMin: 0,
    queues,
    pricing,
    accounting,
  };
}

/**
 * Updates smoothed effective fare elasticity, advances waiting timers & abandonment,
 * and generates deterministic commuter cohorts across all owned corridors & directions.
 */
export function tickPassengerDemandAndQueues(params: {
  state: PassengerSimulationState;
  dtSimMinutes: number;
  period: TimePeriod;
  companyReputation: number;
  routeStates: readonly RouteRuntimeState[];
  fleet: readonly FleetVehicle[];
  extraQueueCapacityPerRoute: number;
  patienceBonusMultiplier: number;
  routeDemandMultipliers?: Record<string, number>;
  globalDemandMultiplier?: number;
  routes?: readonly RouteDefinition[];
}): {
  newlyGenerated: number;
  newlyAbandoned: number;
  abandonedByRoute: Record<string, number>;
} {
  const {
    state,
    dtSimMinutes,
    period,
    companyReputation,
    routeStates,
    fleet,
    extraQueueCapacityPerRoute,
    patienceBonusMultiplier,
    routeDemandMultipliers,
    globalDemandMultiplier = 1.0,
    routes = HARARE_ROUTES,
  } = params;

  if (dtSimMinutes <= 0) {
    return { newlyGenerated: 0, newlyAbandoned: 0, abandonedByRoute: {} };
  }

  state.totalSimMinutesElapsed += dtSimMinutes;
  const rng = new SeededRng(state.rngState);

  const ownedMap = new Map<string, boolean>();
  for (const rs of routeStates) {
    ownedMap.set(rs.routeId, rs.owned);
  }

  // 1. Smooth effective corridor fares toward player setFare (exponential decay -> stable, non-oscillating elasticity)
  const alpha =
    1 - Math.exp(-dtSimMinutes / TRANSPORT_SIM_CONFIG.fareElasticityResponseSimMinutes);
  for (const route of routes) {
    let p = state.pricing[route.id];
    if (!p) {
      p = {
        routeId: route.id,
        setFare: route.baseFare,
        effectiveFare: route.baseFare,
        demandMultiplier: 1.0,
      };
      state.pricing[route.id] = p;
    }
    p.setFare = clampRouteFare(route, p.setFare);
    p.effectiveFare = Number((p.effectiveFare + (p.setFare - p.effectiveFare) * alpha).toFixed(4));
    p.demandMultiplier = computeFareElasticityMultiplier(route, p.effectiveFare);
  }

  // 2. Advance waiting durations & process patience abandonment
  let newlyAbandoned = 0;
  const abandonedByRoute: Record<string, number> = {};

  for (const queue of Object.values(state.queues)) {
    const pricing = state.pricing[queue.routeId];
    const currentSetFare = pricing?.setFare ?? getRouteById(queue.routeId)?.baseFare ?? 1;
    const surviving: PassengerCohort[] = [];

    for (const cohort of queue.cohorts) {
      // Price-shocked passengers waiting while fare exceeds willingness-to-pay lose patience faster
      const priceStress = currentSetFare > cohort.maxWillingFare + 0.001 ? 1.35 : 1.0;
      cohort.waitingSimMinutes += dtSimMinutes * priceStress;

      if (cohort.waitingSimMinutes >= cohort.patienceSimMinutes) {
        cohort.state = 'abandoned';
        queue.abandonedToday += cohort.count;
        state.accounting.totalAbandoned += cohort.count;
        newlyAbandoned += cohort.count;
        abandonedByRoute[queue.routeId] =
          (abandonedByRoute[queue.routeId] ?? 0) + cohort.count;
      } else {
        surviving.push(cohort);
      }
    }
    queue.cohorts = surviving;
  }

  // 3. Accumulate deterministic expected demand per owned corridor & direction
  for (const route of routes) {
    const owned = ownedMap.get(route.id) ?? false;
    const routeVehicles = fleet.filter(
      (v) =>
        v.assignedRouteId === route.id &&
        v.status !== 'maintenance' &&
        v.status !== 'broken_down' &&
        !v.awaitingDispatch
    );
    const avgComfort =
      routeVehicles.length > 0
        ? routeVehicles.reduce((s, v) => s + v.comfort, 0) / routeVehicles.length
        : 0.5;
    const avgReliability =
      routeVehicles.length > 0
        ? routeVehicles.reduce((s, v) => s + v.reliability, 0) / routeVehicles.length
        : 0.72;
    const effectiveFare = state.pricing[route.id]?.effectiveFare ?? route.baseFare;

    for (const dir of ['outbound', 'return'] as RouteDirection[]) {
      const queue = state.queues[makeQueueKey(route.id, dir)];
      if (!queue) continue;

      const avgWait = getQueueAverageWaitSimMin(queue);
      const baseHourlyRate = computeCorridorHourlyDemandRate({
        route,
        direction: dir,
        period,
        effectiveFare,
        companyReputation,
        routeOwned: owned,
        operatingVehiclesOnRoute: routeVehicles.length,
        averageComfort: avgComfort,
        averageReliability: avgReliability,
        currentAvgWaitSimMin: avgWait,
      });
      const routeExtMult = routeDemandMultipliers?.[route.id] ?? 1.0;
      const hourlyRate = Number(
        Math.max(0, baseHourlyRate * routeExtMult * globalDemandMultiplier).toFixed(3)
      );
      queue.lastHourlyDemandRate = hourlyRate;
      queue.demandAccumulator += hourlyRate * (dtSimMinutes / 60);
    }
  }

  // 4. Spawn integer passenger cohorts on fixed deterministic simulation cadence
  let newlyGenerated = 0;
  const interval = TRANSPORT_SIM_CONFIG.demandGenerationIntervalSimMinutes;
  state.generationTimerSimMin += dtSimMinutes;

  while (state.generationTimerSimMin >= interval) {
    state.generationTimerSimMin -= interval;

    for (const route of routes) {
      if (!(ownedMap.get(route.id) ?? false)) continue;
      const profile = getCorridorDemandProfile(route.id);
      const effectiveFare = state.pricing[route.id]?.effectiveFare ?? route.baseFare;
      const setFare = state.pricing[route.id]?.setFare ?? route.baseFare;
      const maxCap = profile.baseQueueCap + extraQueueCapacityPerRoute;

      for (const dir of ['outbound', 'return'] as RouteDirection[]) {
        const queue = state.queues[makeQueueKey(route.id, dir)];
        if (!queue) continue;

        let waitingNow = countCohortsPax(queue.cohorts);
        let safety = 0;
        while (queue.demandAccumulator >= 1 && waitingNow < maxCap && safety < 8) {
          safety += 1;
          const rolledSize = rng.pickWeighted(profile.cohortSizeWeights);
          const count = Math.max(
            1,
            Math.min(rolledSize, Math.floor(queue.demandAccumulator), maxCap - waitingNow)
          );
          queue.demandAccumulator -= count;

          // Deterministic willingness-to-pay drawn around baseFare up to corridor ceiling
          const wtpMinRatio = 0.94;
          const wtpSpread = Math.max(0.15, profile.willingnessToPayCeilingRatio - wtpMinRatio);
          const wtpRoll = wtpMinRatio + rng.nextFloat() * wtpSpread;
          const maxWillingFare = roundCurrency(route.baseFare * wtpRoll);

          // If current perceived fare exceeds this commuter group's willingness to pay, they choose not to queue
          if (effectiveFare > maxWillingFare + 0.08 && rng.nextFloat() < 0.72) {
            continue;
          }

          const patienceJitter = 0.88 + rng.nextFloat() * 0.24;
          const patienceSimMinutes = Number(
            (profile.basePatienceSimMinutes * patienceBonusMultiplier * patienceJitter).toFixed(2)
          );

          const cohort: PassengerCohort = {
            id: `pax-${state.nextCohortSeq++}`,
            routeId: route.id,
            direction: dir,
            originNodeId: queue.originNodeId,
            destinationNodeId: queue.destinationNodeId,
            count,
            createdAtTotalSimMin: Number(state.totalSimMinutesElapsed.toFixed(3)),
            waitingSimMinutes: 0,
            patienceSimMinutes,
            maxWillingFare,
            fareLockedPerPax: setFare,
            state: 'waiting',
          };

          queue.cohorts.push(cohort);
          queue.generatedToday += count;
          state.accounting.totalGenerated += count;
          waitingNow += count;
          newlyGenerated += count;
        }

        // Prevent unbounded backlog accumulator if station queue is completely full
        if (waitingNow >= maxCap && queue.demandAccumulator > 4) {
          queue.demandAccumulator = 4;
        }
      }
    }
  }

  state.rngState = rng.getState();
  return { newlyGenerated, newlyAbandoned, abandonedByRoute };
}

/**
 * Claims FIFO-eligible waiting cohorts from the matching (routeId, direction) station queue
 * into `vehicle.manifest.boardingQueue`, supporting exact partial cohort splitting and
 * strict capacity enforcement (`0 <= onboard + boarding <= capacity`).
 */
export function claimPassengersForBoarding(params: {
  state: PassengerSimulationState;
  vehicle: FleetVehicle;
  currentFare: number;
}): { claimedCount: number } {
  const { state, vehicle, currentFare } = params;
  const queue = state.queues[makeQueueKey(vehicle.assignedRouteId, vehicle.routeDirection)];
  if (!queue || queue.cohorts.length === 0) {
    return { claimedCount: 0 };
  }

  const occupied = countManifestTotalOccupied(vehicle.manifest);
  let seatsRemaining = Math.max(0, vehicle.capacity - occupied);
  if (seatsRemaining <= 0) {
    return { claimedCount: 0 };
  }

  let claimedCount = 0;
  const remainingCohorts: PassengerCohort[] = [];

  for (let i = 0; i < queue.cohorts.length; i += 1) {
    const cohort = queue.cohorts[i];
    // Strict destination & route compatibility check
    const expectedDest =
      vehicle.routeDirection === 'outbound'
        ? queue.destinationNodeId
        : queue.destinationNodeId;
    const compatible =
      cohort.routeId === vehicle.assignedRouteId &&
      cohort.direction === vehicle.routeDirection &&
      cohort.destinationNodeId === expectedDest &&
      cohort.state === 'waiting';

    // Passengers refuse to board if player hiked fare significantly beyond their willingness to pay
    const willingToBoard = currentFare <= cohort.maxWillingFare + 0.15;

    if (!compatible || !willingToBoard || seatsRemaining <= 0) {
      remainingCohorts.push(cohort);
      continue;
    }

    if (cohort.count <= seatsRemaining) {
      cohort.state = 'boarding';
      cohort.fareLockedPerPax = currentFare;
      vehicle.manifest.boardingQueue.push(cohort);
      seatsRemaining -= cohort.count;
      claimedCount += cohort.count;
      queue.boardedToday += cohort.count;
      queue.waitSumSimMinutes += cohort.waitingSimMinutes * cohort.count;
      queue.waitSamples += cohort.count;
      state.accounting.totalBoarded += cohort.count;
      state.accounting.completedWaitSumSimMin += cohort.waitingSimMinutes * cohort.count;
      state.accounting.completedWaitSamples += cohort.count;
    } else {
      // Partial cohort boarding: split exact `seatsRemaining` into boarding slice, keep remainder waiting at front!
      const slice: PassengerCohort = {
        ...cohort,
        id: `pax-${state.nextCohortSeq++}`,
        count: seatsRemaining,
        fareLockedPerPax: currentFare,
        state: 'boarding',
      };
      cohort.count -= seatsRemaining;
      remainingCohorts.push(cohort);

      vehicle.manifest.boardingQueue.push(slice);
      claimedCount += slice.count;
      queue.boardedToday += slice.count;
      queue.waitSumSimMinutes += slice.waitingSimMinutes * slice.count;
      queue.waitSamples += slice.count;
      state.accounting.totalBoarded += slice.count;
      state.accounting.completedWaitSumSimMin += slice.waitingSimMinutes * slice.count;
      state.accounting.completedWaitSamples += slice.count;
      seatsRemaining = 0;
    }
  }

  queue.cohorts = remainingCohorts;
  return { claimedCount };
}

/**
 * Progressively transfers claimed passengers from `boardingQueue` -> `onboardCohorts`
 * based on simulation time and boarding speed multiplier (rank + shelter + conductor skill).
 */
export function advanceVehicleBoardingTransfer(params: {
  state: PassengerSimulationState;
  vehicle: FleetVehicle;
  dtSimMinutes: number;
  boardingSpeedMultiplier: number;
}): {
  newlyOnboardCount: number;
  stillBoarding: boolean;
} {
  const { state, vehicle, dtSimMinutes, boardingSpeedMultiplier } = params;
  const manifest = vehicle.manifest;
  if (manifest.boardingQueue.length === 0) {
    manifest.transferTimerSimMinutes = 0;
    vehicle.passengersOnBoard = countManifestOnboard(manifest);
    return { newlyOnboardCount: 0, stillBoarding: false };
  }

  const timePerPax =
    TRANSPORT_SIM_CONFIG.baseBoardingSimMinutesPerPax /
    Math.max(0.4, boardingSpeedMultiplier);
  manifest.transferTimerSimMinutes += Math.max(0, dtSimMinutes);

  let newlyOnboardCount = 0;

  while (
    manifest.boardingQueue.length > 0 &&
    manifest.transferTimerSimMinutes >= timePerPax
  ) {
    const front = manifest.boardingQueue[0];
    const currentOnboard = countManifestOnboard(manifest);
    if (currentOnboard >= vehicle.capacity) {
      // Safety invariant guard: never exceed capacity; return overflow to waiting queue
      const overflow = manifest.boardingQueue.shift()!;
      overflow.state = 'waiting';
      const q = state.queues[makeQueueKey(overflow.routeId, overflow.direction)];
      if (q) q.cohorts.unshift(overflow);
      break;
    }

    manifest.transferTimerSimMinutes -= timePerPax;

    if (front.count === 1) {
      manifest.boardingQueue.shift();
      front.state = 'onboard';
      manifest.onboardCohorts.push(front);
      newlyOnboardCount += 1;
    } else {
      // Transfer 1 passenger from this cohort onto the kombi (progressive count increase!)
      front.count -= 1;
      const existing = manifest.onboardCohorts.find(
        (c) =>
          c.routeId === front.routeId &&
          c.direction === front.direction &&
          c.destinationNodeId === front.destinationNodeId &&
          c.fareLockedPerPax === front.fareLockedPerPax
      );
      if (existing) {
        existing.count += 1;
      } else {
        manifest.onboardCohorts.push({
          ...front,
          id: `pax-${state.nextCohortSeq++}`,
          count: 1,
          state: 'onboard',
        });
      }
      newlyOnboardCount += 1;
    }
  }

  vehicle.passengersOnBoard = countManifestOnboard(manifest);
  return {
    newlyOnboardCount,
    stillBoarding: manifest.boardingQueue.length > 0,
  };
}

/**
 * Initiates alighting at `stopNodeId`: only onboard passengers whose destination matches
 * `stopNodeId` transition to `'alighting'`; others remain onboard.
 */
export function beginVehicleAlightingAtStop(params: {
  vehicle: FleetVehicle;
  stopNodeId: string;
}): { alightingCount: number } {
  const { vehicle, stopNodeId } = params;
  const manifest = vehicle.manifest;
  const staying: PassengerCohort[] = [];
  let alightingCount = 0;

  for (const cohort of manifest.onboardCohorts) {
    if (cohort.destinationNodeId === stopNodeId) {
      cohort.state = 'alighting';
      manifest.alightingQueue.push(cohort);
      alightingCount += cohort.count;
    } else {
      staying.push(cohort);
    }
  }

  manifest.onboardCohorts = staying;
  manifest.transferTimerSimMinutes = 0;
  vehicle.passengersOnBoard = countManifestOnboard(manifest);
  return { alightingCount };
}

/**
 * Progressively alights passengers from `alightingQueue` -> `'completed'` over simulation time,
 * crediting each passenger's locked fare EXACTLY ONCE upon completion.
 */
export function advanceVehicleAlightingTransfer(params: {
  state: PassengerSimulationState;
  vehicle: FleetVehicle;
  dtSimMinutes: number;
  revenueMultiplier: number;
}): {
  completedCount: number;
  revenueEarned: number;
  stillAlighting: boolean;
} {
  const { state, vehicle, dtSimMinutes, revenueMultiplier } = params;
  const manifest = vehicle.manifest;
  if (manifest.alightingQueue.length === 0) {
    manifest.transferTimerSimMinutes = 0;
    vehicle.passengersOnBoard = countManifestOnboard(manifest);
    return { completedCount: 0, revenueEarned: 0, stillAlighting: false };
  }

  const timePerPax = TRANSPORT_SIM_CONFIG.baseAlightingSimMinutesPerPax;
  manifest.transferTimerSimMinutes += Math.max(0, dtSimMinutes);

  let completedCount = 0;
  let revenueEarned = 0;

  while (
    manifest.alightingQueue.length > 0 &&
    manifest.transferTimerSimMinutes >= timePerPax
  ) {
    const front = manifest.alightingQueue[0];
    manifest.transferTimerSimMinutes -= timePerPax;

    const paxFare = roundCurrency(front.fareLockedPerPax * revenueMultiplier);
    if (front.count === 1) {
      manifest.alightingQueue.shift();
      front.state = 'completed';
    } else {
      front.count -= 1;
    }

    completedCount += 1;
    revenueEarned = roundCurrency(revenueEarned + paxFare);
    manifest.tripRevenueEarned = roundCurrency(manifest.tripRevenueEarned + paxFare);
    state.accounting.totalCompleted += 1;
    state.accounting.totalFareRevenue = roundCurrency(
      state.accounting.totalFareRevenue + paxFare
    );
  }

  vehicle.passengersOnBoard = countManifestOnboard(manifest);
  return {
    completedCount,
    revenueEarned,
    stillAlighting: manifest.alightingQueue.length > 0,
  };
}

/**
 * Safely returns any boarding/onboard/alighting passengers on a vehicle back to their origin
 * waiting queue when a vehicle is reassigned, sold, or pulled into maintenance, preserving
 * 100% passenger conservation.
 */
export function returnVehiclePassengersToOriginQueues(
  state: PassengerSimulationState,
  vehicle: FleetVehicle
): number {
  const manifest = vehicle.manifest;
  let returnedCount = 0;
  const toReturn: PassengerCohort[] = [
    ...manifest.boardingQueue,
    ...manifest.onboardCohorts,
    ...manifest.alightingQueue,
  ];
  manifest.boardingQueue = [];
  manifest.onboardCohorts = [];
  manifest.alightingQueue = [];
  manifest.transferTimerSimMinutes = 0;
  vehicle.passengersOnBoard = 0;

  for (const cohort of toReturn) {
    cohort.state = 'waiting';
    const queue = state.queues[makeQueueKey(cohort.routeId, cohort.direction)];
    if (queue) {
      queue.cohorts.unshift(cohort);
    } else {
      state.accounting.totalAbandoned += cohort.count;
    }
    returnedCount += cohort.count;
  }

  return returnedCount;
}

export function getQueueAverageWaitSimMin(queue: StationQueueState): number {
  let totalWait = queue.waitSumSimMinutes;
  let totalSamples = queue.waitSamples;
  for (const c of queue.cohorts) {
    totalWait += c.waitingSimMinutes * c.count;
    totalSamples += c.count;
  }
  if (totalSamples <= 0) return 0;
  return Number((totalWait / totalSamples).toFixed(1));
}

export function getQueueLongestWaitSimMin(queue: StationQueueState): number {
  let maxWait = 0;
  for (const c of queue.cohorts) {
    if (c.waitingSimMinutes > maxWait) {
      maxWait = c.waitingSimMinutes;
    }
  }
  return Number(maxWait.toFixed(1));
}

export function summarizeQueue(queue: StationQueueState): QueueMetricsSummary {
  return {
    queueKey: queue.queueKey,
    routeId: queue.routeId,
    direction: queue.direction,
    originNodeId: queue.originNodeId,
    destinationNodeId: queue.destinationNodeId,
    waitingPassengers: countCohortsPax(queue.cohorts),
    cohortCount: queue.cohorts.length,
    averageWaitSimMin: getQueueAverageWaitSimMin(queue),
    longestWaitSimMin: getQueueLongestWaitSimMin(queue),
    generatedToday: queue.generatedToday,
    boardedToday: queue.boardedToday,
    abandonedToday: queue.abandonedToday,
    hourlyDemandRate: queue.lastHourlyDemandRate,
  };
}

/**
 * Verifies strict passenger conservation across the entire Harare transport simulation:
 * totalGenerated === waiting + boarding + onboard + alighting + completed + abandoned
 */
export function verifyPassengerConservation(
  state: PassengerSimulationState,
  fleet: readonly FleetVehicle[]
): ConservationCheckResult {
  let waitingCount = 0;
  for (const q of Object.values(state.queues)) {
    waitingCount += countCohortsPax(q.cohorts);
  }

  let boardingCount = 0;
  let onboardCount = 0;
  let alightingCount = 0;
  for (const v of fleet) {
    boardingCount += countManifestBoarding(v.manifest);
    onboardCount += countManifestOnboard(v.manifest);
    alightingCount += countManifestAlighting(v.manifest);
  }

  const completedCount = state.accounting.totalCompleted;
  const abandonedCount = state.accounting.totalAbandoned;
  const accountedTotal =
    waitingCount + boardingCount + onboardCount + alightingCount + completedCount + abandonedCount;
  const diff = accountedTotal - state.accounting.totalGenerated;

  return {
    valid: diff === 0,
    totalGenerated: state.accounting.totalGenerated,
    waitingCount,
    boardingCount,
    onboardCount,
    alightingCount,
    completedCount,
    abandonedCount,
    accountedTotal,
    diff,
  };
}

export function clonePassengerSimulationState(
  state: PassengerSimulationState
): PassengerSimulationState {
  const queues: Record<string, StationQueueState> = {};
  for (const [k, q] of Object.entries(state.queues)) {
    queues[k] = {
      ...q,
      cohorts: q.cohorts.map((c) => ({ ...c })),
    };
  }
  const pricing: Record<string, RoutePricingState> = {};
  for (const [k, p] of Object.entries(state.pricing)) {
    pricing[k] = { ...p };
  }
  return {
    rngState: { ...state.rngState },
    nextCohortSeq: state.nextCohortSeq,
    totalSimMinutesElapsed: state.totalSimMinutesElapsed,
    generationTimerSimMin: state.generationTimerSimMin,
    queues,
    pricing,
    accounting: { ...state.accounting },
  };
}

export function resetDailyQueueStats(state: PassengerSimulationState): void {
  for (const q of Object.values(state.queues)) {
    q.generatedToday = 0;
    q.boardedToday = 0;
    q.abandonedToday = 0;
    q.waitSumSimMinutes = 0;
    q.waitSamples = 0;
  }
}
