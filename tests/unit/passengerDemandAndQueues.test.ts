import { describe, expect, it } from 'vitest';
import { getRouteById, HARARE_ROUTES } from '../../src/game/routes/harareRoutes';
import { HARARE_ROAD_GRAPH } from '../../src/game/routes/roadGraph';
import { createInitialRouteStates } from '../../src/game/routes/routeManager';
import {
  classifyCongestionSeverity,
  computeNetworkCongestion,
  congestionIndexToSpeedMultiplier,
} from '../../src/game/simulation/congestion';
import {
  advanceVehicleAlightingTransfer,
  advanceVehicleBoardingTransfer,
  beginVehicleAlightingAtStop,
  claimPassengersForBoarding,
  clampRouteFare,
  computeCorridorHourlyDemandRate,
  computeFareElasticityMultiplier,
  countCohortsPax,
  countManifestBoarding,
  countManifestOnboard,
  createEmptyManifest,
  createInitialPassengerSimulationState,
  makeQueueKey,
  tickPassengerDemandAndQueues,
  verifyPassengerConservation,
} from '../../src/game/simulation/passengerSystem';
import { SeededRng } from '../../src/game/simulation/prng';
import { getCorridorPeriodMultiplier } from '../../src/game/simulation/transportConfig';
import { createInitialFleet } from '../../src/game/vehicles/catalog';

describe('KE-D3 Deterministic PRNG, Demand Profiles & Fare Elasticity', () => {
  it('generates identical deterministic sequences for the same seed and preserves serialized state', () => {
    const rngA = new SeededRng(1337);
    const rngB = new SeededRng(1337);

    const seqA = Array.from({ length: 10 }, () => rngA.nextFloat());
    const seqB = Array.from({ length: 10 }, () => rngB.nextFloat());
    expect(seqA).toEqual(seqB);

    const saved = rngA.getState();
    const resumed = new SeededRng(saved);
    expect(resumed.nextInt(1, 100)).toBe(rngA.nextInt(1, 100));
  });

  it('varies demand meaningfully by time of day, travel direction, and corridor character', () => {
    const mbare = getRouteById('mbare-cbd')!;
    const avondale = getRouteById('avondale-cbd')!;
    const chitungwiza = getRouteById('chitungwiza-cbd')!;

    // Morning peak is strongly heavier than night across all corridors
    const mbarePeak = computeCorridorHourlyDemandRate({
      route: mbare,
      direction: 'outbound',
      period: 'morning_peak',
      effectiveFare: mbare.baseFare,
      companyReputation: 65,
      routeOwned: true,
      operatingVehiclesOnRoute: 1,
      averageComfort: 0.6,
      averageReliability: 0.8,
      currentAvgWaitSimMin: 4,
    });
    const mbareNight = computeCorridorHourlyDemandRate({
      route: mbare,
      direction: 'outbound',
      period: 'night',
      effectiveFare: mbare.baseFare,
      companyReputation: 65,
      routeOwned: true,
      operatingVehiclesOnRoute: 1,
      averageComfort: 0.6,
      averageReliability: 0.8,
      currentAvgWaitSimMin: 4,
    });
    expect(mbarePeak).toBeGreaterThan(mbareNight * 3);

    // Chitungwiza shows strong directional commuter swing (inbound morning > outbound morning; outbound evening > inbound evening)
    expect(getCorridorPeriodMultiplier('chitungwiza-cbd', 'return', 'morning_peak')).toBeGreaterThan(
      getCorridorPeriodMultiplier('chitungwiza-cbd', 'outbound', 'morning_peak')
    );
    expect(getCorridorPeriodMultiplier('chitungwiza-cbd', 'outbound', 'evening_peak')).toBeGreaterThan(
      getCorridorPeriodMultiplier('chitungwiza-cbd', 'return', 'evening_peak')
    );

    // Distinct corridors respond differently to identical relative fare hikes (Mbare is more price-sensitive than Avondale)
    const mbareHikeMult = computeFareElasticityMultiplier(mbare, mbare.baseFare * 1.4);
    const avondaleHikeMult = computeFareElasticityMultiplier(avondale, avondale.baseFare * 1.4);
    expect(mbareHikeMult).toBeLessThan(1.0);
    expect(avondaleHikeMult).toBeLessThan(1.0);
    expect(mbareHikeMult).toBeLessThan(avondaleHikeMult);

    // Lower fares boost demand but stay bounded by soft saturation cap
    const cheapMult = computeFareElasticityMultiplier(chitungwiza, chitungwiza.minFare);
    expect(cheapMult).toBeGreaterThan(1.0);
    expect(cheapMult).toBeLessThanOrEqual(1.42);

    // Fare clamping rejects zero, negative, NaN, and infinite values
    expect(clampRouteFare(mbare, -5)).toBe(mbare.minFare);
    expect(clampRouteFare(mbare, 9999)).toBe(mbare.maxFare);
    expect(clampRouteFare(mbare, Number.NaN)).toBe(mbare.baseFare);
  });

  it('produces identical cohort generation given the same seed and handles queue abandonment', () => {
    const routeStates = createInitialRouteStates(['mbare-cbd', 'avondale-cbd']);
    const fleet = createInitialFleet();

    const stateA = createInitialPassengerSimulationState({
      seed: 9001,
      routeStates,
      seedInitialStarterQueues: false,
    });
    const stateB = createInitialPassengerSimulationState({
      seed: 9001,
      routeStates,
      seedInitialStarterQueues: false,
    });

    for (let i = 0; i < 32; i += 1) {
      tickPassengerDemandAndQueues({
        state: stateA,
        dtSimMinutes: 2.0,
        period: 'morning_peak',
        companyReputation: 65,
        routeStates,
        fleet,
        extraQueueCapacityPerRoute: 0,
        patienceBonusMultiplier: 1.0,
      });
      tickPassengerDemandAndQueues({
        state: stateB,
        dtSimMinutes: 2.0,
        period: 'morning_peak',
        companyReputation: 65,
        routeStates,
        fleet,
        extraQueueCapacityPerRoute: 0,
        patienceBonusMultiplier: 1.0,
      });
    }

    expect(stateA.accounting).toEqual(stateB.accounting);
    expect(stateA.queues['mbare-cbd:outbound'].cohorts).toEqual(
      stateB.queues['mbare-cbd:outbound'].cohorts
    );
    expect(stateA.accounting.totalGenerated).toBeGreaterThan(0);

    // Waiting beyond patience triggers tracked abandonment (zero silent loss!)
    expect(stateA.accounting.totalAbandoned).toBeGreaterThan(0);
    expect(verifyPassengerConservation(stateA, []).valid).toBe(true);
  });
});

describe('KE-D3 Queue Compatibility, Partial Boarding, Progressive Transfers & Manifests', () => {
  it('enforces destination matching, FIFO partial cohort splitting, capacity limits, and progressive boarding/alighting', () => {
    const routeStates = createInitialRouteStates(HARARE_ROUTES.map((r) => r.id));
    const state = createInitialPassengerSimulationState({
      seed: 555,
      routeStates,
      seedInitialStarterQueues: false,
    });
    const fleet = createInitialFleet();
    const avondaleKombi = fleet[2]; // assigned to avondale-cbd, capacity 19
    avondaleKombi.capacity = 5; // Tight capacity to test exact partial cohort splitting!
    avondaleKombi.passengersOnBoard = 0;
    avondaleKombi.manifest = createEmptyManifest();
    avondaleKombi.routeDirection = 'outbound';

    // Put 4 Chitungwiza commuters in chitungwiza-cbd:outbound AND two Avondale cohorts (3 pax + 4 pax = 7 pax) in avondale-cbd:outbound
    const chitQ = state.queues[makeQueueKey('chitungwiza-cbd', 'outbound')];
    chitQ.cohorts.push({
      id: 'pax-chit-1',
      routeId: 'chitungwiza-cbd',
      direction: 'outbound',
      originNodeId: 'cbd_bay_1',
      destinationNodeId: 'term_chitungwiza',
      count: 4,
      createdAtTotalSimMin: 0,
      waitingSimMinutes: 3,
      patienceSimMinutes: 30,
      maxWillingFare: 3.0,
      fareLockedPerPax: 2.5,
      state: 'waiting',
    });

    const avonQ = state.queues[makeQueueKey('avondale-cbd', 'outbound')];
    avonQ.cohorts.push(
      {
        id: 'pax-avon-1',
        routeId: 'avondale-cbd',
        direction: 'outbound',
        originNodeId: 'cbd_bay_3',
        destinationNodeId: 'term_avondale',
        count: 3,
        createdAtTotalSimMin: 0,
        waitingSimMinutes: 5,
        patienceSimMinutes: 25,
        maxWillingFare: 2.5,
        fareLockedPerPax: 2.0,
        state: 'waiting',
      },
      {
        id: 'pax-avon-2',
        routeId: 'avondale-cbd',
        direction: 'outbound',
        originNodeId: 'cbd_bay_3',
        destinationNodeId: 'term_avondale',
        count: 4,
        createdAtTotalSimMin: 1,
        waitingSimMinutes: 2,
        patienceSimMinutes: 25,
        maxWillingFare: 2.5,
        fareLockedPerPax: 2.0,
        state: 'waiting',
      }
    );
    state.accounting.totalGenerated = 11;

    // 1. Claim boarding for Avondale kombi (capacity 5): must take 3 + split 2 from second cohort, leaving 2 waiting AND 4 Chitungwiza untouched!
    const claimed = claimPassengersForBoarding({
      state,
      vehicle: avondaleKombi,
      currentFare: 2.0,
    });
    expect(claimed.claimedCount).toBe(5);
    expect(countCohortsPax(chitQ.cohorts)).toBe(4); // Incompatible Chitungwiza riders NEVER boarded Avondale kombi!
    expect(countCohortsPax(avonQ.cohorts)).toBe(2); // Exact partial cohort remainder stayed in FIFO front!
    expect(countManifestBoarding(avondaleKombi.manifest)).toBe(5);
    expect(countManifestOnboard(avondaleKombi.manifest)).toBe(0); // Not instantly onboard!

    // 2. Progressive boarding over simulation time (1 sim min boards ~1-2 pax, NOT all 5 instantly)
    const step1 = advanceVehicleBoardingTransfer({
      state,
      vehicle: avondaleKombi,
      dtSimMinutes: 0.6,
      boardingSpeedMultiplier: 1.0,
    });
    expect(step1.newlyOnboardCount).toBe(1);
    expect(step1.stillBoarding).toBe(true);
    expect(avondaleKombi.passengersOnBoard).toBe(1);
    expect(verifyPassengerConservation(state, [avondaleKombi]).valid).toBe(true);

    // Finish remaining boarding
    const step2 = advanceVehicleBoardingTransfer({
      state,
      vehicle: avondaleKombi,
      dtSimMinutes: 4.0,
      boardingSpeedMultiplier: 1.0,
    });
    expect(step2.stillBoarding).toBe(false);
    expect(avondaleKombi.passengersOnBoard).toBe(5);
    expect(avondaleKombi.passengersOnBoard).toBeLessThanOrEqual(avondaleKombi.capacity);

    // 3. Arriving at a WRONG stop does NOT alight passengers bound for term_avondale
    const wrongStop = beginVehicleAlightingAtStop({
      vehicle: avondaleKombi,
      stopNodeId: 'term_mbare',
    });
    expect(wrongStop.alightingCount).toBe(0);
    expect(avondaleKombi.passengersOnBoard).toBe(5);

    // 4. Arriving at term_avondale progressively alights all 5 and credits exact fare revenue ($2.00 * 5 = $10.00) once!
    const rightStop = beginVehicleAlightingAtStop({
      vehicle: avondaleKombi,
      stopNodeId: 'term_avondale',
    });
    expect(rightStop.alightingCount).toBe(5);

    const alight1 = advanceVehicleAlightingTransfer({
      state,
      vehicle: avondaleKombi,
      dtSimMinutes: 0.4,
      revenueMultiplier: 1.0,
    });
    expect(alight1.completedCount).toBe(1);
    expect(alight1.stillAlighting).toBe(true);
    expect(alight1.revenueEarned).toBe(2.0);

    const alight2 = advanceVehicleAlightingTransfer({
      state,
      vehicle: avondaleKombi,
      dtSimMinutes: 4.0,
      revenueMultiplier: 1.0,
    });
    expect(alight2.stillAlighting).toBe(false);
    expect(alight2.completedCount).toBe(4);
    expect(alight2.revenueEarned).toBe(8.0);
    expect(state.accounting.totalCompleted).toBe(5);
    expect(state.accounting.totalFareRevenue).toBe(10.0);
    expect(verifyPassengerConservation(state, [avondaleKombi]).valid).toBe(true);
  });
});

describe('KE-D3 Deterministic Road Congestion Model', () => {
  it('increases congestion during peak periods and slows vehicles when multiple kombis share a corridor', () => {
    const fleet = createInitialFleet();

    const nightFree = computeNetworkCongestion({
      graph: HARARE_ROAD_GRAPH,
      fleet,
      period: 'night',
      rankTotalWaiting: 4,
      rankTotalCapacity: 60,
    });

    const peakBusy = computeNetworkCongestion({
      graph: HARARE_ROAD_GRAPH,
      fleet,
      period: 'evening_peak',
      rankTotalWaiting: 50,
      rankTotalCapacity: 60,
    });

    expect(peakBusy.cityAverageIndex).toBeGreaterThan(nightFree.cityAverageIndex);
    expect(peakBusy.corridors['mbare-cbd'].speedMultiplier).toBeLessThan(
      nightFree.corridors['mbare-cbd'].speedMultiplier
    );
    expect(peakBusy.corridors['mbare-cbd'].estimatedOneWaySimMinutes).toBeGreaterThan(
      nightFree.corridors['mbare-cbd'].estimatedOneWaySimMinutes
    );

    // Stacking all 3 kombis onto Mbare corridor raises Mbare congestion further
    const stackedFleet = createInitialFleet().map((v) => ({
      ...v,
      assignedRouteId: 'mbare-cbd',
      status: 'in_transit' as const,
      waypointIndex: 2,
    }));
    const stackedCong = computeNetworkCongestion({
      graph: HARARE_ROAD_GRAPH,
      fleet: stackedFleet,
      period: 'evening_peak',
      rankTotalWaiting: 50,
      rankTotalCapacity: 60,
    });
    expect(stackedCong.corridors['mbare-cbd'].congestionIndex).toBeGreaterThan(
      peakBusy.corridors['mbare-cbd'].congestionIndex
    );

    // Speed multiplier remains strictly bounded
    expect(congestionIndexToSpeedMultiplier(0)).toBe(1);
    expect(congestionIndexToSpeedMultiplier(1)).toBeGreaterThanOrEqual(0.42);
    expect(classifyCongestionSeverity(0.8)).toBe('severe');
  });
});
