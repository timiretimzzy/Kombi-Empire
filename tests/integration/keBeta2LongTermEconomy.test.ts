import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import { createSaveSnapshot, deserializeSnapshot } from '../../src/game/persistence/serializer';

type ArchetypeId =
  | 'poor_decision_maker'
  | 'average_operator'
  | 'careful_efficient'
  | 'aggressive_expansion'
  | 'driving_focused'
  | 'management_focused'
  | 'early_vehicle_buyer'
  | 'debt_heavy_operator'
  | 'staff_maint_first'
  | 'skilled_route_optimizer';

interface DayCheckpoint {
  day: number;
  cash: number;
  debt: number;
  lifetimeRevenue: number;
  fleet: number;
  routes: number;
  staff: number;
  rep: number;
  tier: string;
}

interface Sim180Result {
  archetype: ArchetypeId;
  seed: number;
  checkpoints: DayCheckpoint[];
  firstSurplusDay: number | null;
  secondRouteDay: number | null;
  secondKombiDay: number | null;
  distressDays: number;
  emergencyBridgesUsed: number;
  drivingContractsRun: number;
  conservationDiff: number;
  ledgerDiff: number;
  finalCash: number;
  finalNetWorth: number;
  finalDebt: number;
  finalFleet: number;
  finalRoutes: number;
  finalRep: number;
  finalLifetimeRevenue: number;
}

/**
 * Deterministic 180-day headless player-archetype simulator for KE-BETA2 long-term balance analysis.
 * Drives the REAL SimulationEngine (zero mocks, zero skipped costs, zero shortcuts) for 180 full days.
 */
async function run180DayArchetype(archetype: ArchetypeId, seed: number, days = 180): Promise<Sim180Result> {
  const engine = new SimulationEngine({
    seed,
    campaignMode: 'fresh_beta',
    companyName: `Sim-${archetype}`,
    operatorOriginId:
      archetype === 'staff_maint_first'
        ? 'mechanic_protege'
        : archetype === 'aggressive_expansion' || archetype === 'early_vehicle_buyer'
          ? 'savings_hustler'
          : 'rank_protege',
  });
  engine.setSpeed(4);

  const startCash = engine.getSnapshot().company.finances.cash;
  const checkpointDays = new Set([1, 7, 14, 30, 60, 90, 120, 150, 180]);
  const checkpoints: DayCheckpoint[] = [];

  let firstSurplusDay: number | null = null;
  let secondRouteDay: number | null = null;
  let secondKombiDay: number | null = null;
  let distressDays = 0;
  let emergencyBridgesUsed = 0;
  let drivingContractsRun = 0;

  // Resolve Day 1 opening stance per archetype
  if (archetype === 'poor_decision_maker') {
    engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_hustle_margin');
    // Overprice Mbare corridor aggressively
    engine.adjustRouteFareByStep('mbare-cbd', 'up');
    engine.adjustRouteFareByStep('mbare-cbd', 'up');
    engine.adjustRouteFareByStep('mbare-cbd', 'up');
  } else if (archetype === 'careful_efficient' || archetype === 'skilled_route_optimizer' || archetype === 'staff_maint_first') {
    engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
    engine.makeStoryDecision('evt_ch1_tariro_rain_shift', 'ch1_pledge_clinic');
  } else if (archetype === 'aggressive_expansion' || archetype === 'debt_heavy_operator') {
    engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_sacco_split');
  } else {
    engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
  }

  let lastDay = 1;
  const maxTicks = days * 245;

  for (let tick = 0; tick < maxTicks; tick += 1) {
    engine.tick(0.25);
    const day = engine.getClock().getDay();

    if (day > lastDay) {
      lastDay = day;
      const snap = engine.getSnapshot();

      // Track key progression milestones
      if (firstSurplusDay === null && snap.company.finances.cash > startCash + 400) {
        firstSurplusDay = day;
      }
      const ownedRoutes = snap.routeStates.filter((r) => r.owned);
      if (secondRouteDay === null && ownedRoutes.length >= 2) {
        secondRouteDay = day;
      }
      if (secondKombiDay === null && snap.fleet.length >= 2) {
        secondKombiDay = day;
      }
      if (snap.creditFacility.distressStatus === 'distressed') {
        distressDays += 1;
      }

      // Resolve any open random events / roadside encounters / Zimbabwe incidents cleanly
      if (snap.eventState.activeEvent && !snap.eventState.activeEvent.chosenOptionId) {
        const opts = snap.eventState.activeEvent.choices ?? [];
        const pick = archetype === 'poor_decision_maker' ? opts[opts.length - 1] : opts[0];
        if (pick) engine.respondToEvent(pick.id);
      }
      if (snap.compliance.activeEncounter && !snap.compliance.activeEncounter.resolved) {
        const encChoice = snap.compliance.activeEncounter.choices?.[0];
        if (encChoice) engine.resolveRoadsideEncounter(encChoice.id);
      }
      if (snap.zimbabweChaos.activeIncident && !snap.zimbabweChaos.activeIncident.resolved) {
        const zOpt = snap.zimbabweChaos.activeIncident.choices?.[0];
        if (zOpt) engine.resolveZimbabweIncident(zOpt.id);
      }
      for (const inc of snap.staffState.incidents) {
        if (inc.status === 'open' && inc.options?.[0]) {
          engine.resolveStaffIncident(inc.id, inc.options[0].id);
        }
      }
      // Keep change float healthy for non-poor operators
      if (
        archetype !== 'poor_decision_maker' &&
        snap.zimbabweChaos.currency.changeFloatRemaining < 40 &&
        engine.getCompanyCash() > 200
      ) {
        engine.restockCurrencyChangeFloat();
      }

      // Daily archetype decision policy (use cheap getters instead of redundant deep snapshots!)
      const curFleet = engine.getFleet();
      const curEmps = snap.employees;
      let cash = engine.getCompanyCash();

      // Emergency bridge recovery when distressed (realistic player lifeline)
      if (cash < 420 && snap.creditFacility.activeLoans.filter((l) => l.status === 'active').length < 3) {
        const br = engine.takeLoan('emergency_bridge_loan');
        if (br.ok) {
          emergencyBridgesUsed += 1;
          cash = engine.getCompanyCash();
        }
      }

      // Maintenance & targeted compliance renewals (only renew items actually expired or worn!)
      if (archetype !== 'poor_decision_maker') {
        for (const v of curFleet) {
          const repairThresh =
            archetype === 'staff_maint_first' || archetype === 'careful_efficient' || archetype === 'skilled_route_optimizer'
              ? 68
              : 55;
          if (v.condition < repairThresh && engine.getCompanyCash() > 350) {
            engine.repairVehicle(v.id);
          }
          const vComp = snap.compliance.vehicles[v.id];
          if (vComp && engine.getCompanyCash() > 250) {
            if (vComp.vidCofExpiryDay <= day + 1) engine.renewVehicleCompliance(v.id, 'vid_cof');
            if (vComp.zinaraExpiryDay <= day + 1) engine.renewVehicleCompliance(v.id, 'zinara');
            if (vComp.psvInsuranceExpiryDay <= day + 1) engine.renewVehicleCompliance(v.id, 'psv_insurance');
            if (vComp.routePermitExpiryDay <= day + 1) engine.renewVehicleCompliance(v.id, 'route_permit');
            if (vComp.tyresCondition < 42) engine.renewVehicleCompliance(v.id, 'tyres');
            if (vComp.brakesCondition < 42) engine.renewVehicleCompliance(v.id, 'brakes');
            if (vComp.lightsCondition < 42) engine.renewVehicleCompliance(v.id, 'lights');
            if (vComp.impounded) engine.releaseImpoundedVehicle(v.id);
          }
        }
      } else if (day % 25 === 0) {
        // Poor operator only repairs when vehicle is nearly dead
        for (const v of curFleet) {
          if (v.condition < 42 && engine.getCompanyCash() > 300) {
            engine.repairVehicle(v.id);
          }
        }
      }

      // Rest heavily fatigued crew for disciplined archetypes when not idling the sole starter kombi
      if (
        curFleet.length >= 2 &&
        (archetype === 'staff_maint_first' || archetype === 'careful_efficient' || archetype === 'skilled_route_optimizer')
      ) {
        for (const e of curEmps) {
          if (e.fatigue > 80 && e.status !== 'resting') {
            engine.restStaffMember(e.id);
          }
        }
      }

      // Driving-focused player runs realistic daily driving contracts (anti-farming respected!)
      if (archetype === 'driving_focused' && day % 2 === 0 && curFleet.length > 0) {
        const pool = [
          { id: 'drv_express_mbare', title: 'Peak Commuter Express', cash: 115, rep: 2, char: 'mai_rudo' as const },
          { id: 'drv_story_tee_parts', title: 'Tee Spares Run', cash: 135, rep: 2, char: 'tee_moyo' as const },
          { id: 'drv_recon_glenview', title: 'Glen View Survey', cash: 145, rep: 2, char: 'tariro' as const },
        ];
        const job = pool[day % pool.length];
        const ok = engine.completeDrivingContract({
          contractId: job.id,
          title: job.title,
          rewardCash: job.cash,
          rewardReputation: job.rep,
          zeroDamage: true,
          characterTrustId: job.char,
          characterTrustDelta: 4,
        });
        if (ok) drivingContractsRun += 1;
      }

      // Struggling player can use honest Hustler Cashflow Shuttle if cash < $900
      if (
        (archetype === 'poor_decision_maker' || archetype === 'early_vehicle_buyer' || archetype === 'debt_heavy_operator') &&
        engine.getCompanyCash() < 850 &&
        day % 3 === 0
      ) {
        const ok = engine.completeDrivingContract({
          contractId: 'drv_hustler_avondale_shuttle',
          title: 'Hustler Cashflow Shuttle',
          rewardCash: 90,
          rewardReputation: 1,
        });
        if (ok) drivingContractsRun += 1;
      }

      // Expansion & Financing Policies by Archetype
      const postCash = engine.getCompanyCash();
      const routeCount = ownedRoutes.length;
      const fleetCount = curFleet.length;
      const hasMechanic = curEmps.some((e) => e.role === 'mechanic');
      const activeLoanCount = snap.creditFacility.activeLoans.filter((l) => l.status === 'active').length;

      // Staff & mechanic hiring
      if (
        !hasMechanic &&
        postCash > (archetype === 'staff_maint_first' ? 500 : 1200) &&
        archetype !== 'poor_decision_maker'
      ) {
        const mechCand = snap.staffState.candidates.find((c) => c.role === 'mechanic');
        if (mechCand) engine.hireStaffCandidate(mechCand.candidateId);
      }

      // Debt-heavy / Aggressive / Early-Buyer loan strategies
      if (
        archetype === 'debt_heavy_operator' &&
        day >= 12 &&
        day % 35 === 12 &&
        activeLoanCount === 0 &&
        fleetCount >= 2
      ) {
        engine.takeLoan('micro_working_capital');
      }
      if (
        archetype === 'aggressive_expansion' &&
        fleetCount >= 2 &&
        fleetCount < 4 &&
        postCash < 5200 &&
        activeLoanCount === 0 &&
        day >= 14 &&
        snap.company.reputation >= 50
      ) {
        engine.takeLoan('fleet_expansion_facility');
      }
      if (
        archetype === 'early_vehicle_buyer' &&
        fleetCount === 1 &&
        postCash >= 2800 &&
        postCash < 4800 &&
        activeLoanCount === 0
      ) {
        engine.takeLoan('micro_working_capital');
      }

      // Route acquisition (sensible operators don't license 4 empty routes before buying kombis!)
      const targetRoutes =
        archetype === 'poor_decision_maker'
          ? 1
          : archetype === 'driving_focused'
            ? 3
            : archetype === 'skilled_route_optimizer' || archetype === 'management_focused' || archetype === 'aggressive_expansion'
              ? 5
              : 4;
      const maxRoutesForFleet = Math.min(targetRoutes, Math.max(2, fleetCount + 1));
      const routeReserve =
        archetype === 'careful_efficient' || archetype === 'staff_maint_first' ? 1400 : 750;
      if (routeCount < maxRoutesForFleet && engine.getCompanyCash() > routeReserve + 850) {
        const unowned = snap.routeStates.find((r) => !r.owned);
        if (unowned) engine.acquireRoute(unowned.routeId);
      }

      // Vehicle acquisition (with real route assignment & driver hiring!)
      const maxFleet =
        archetype === 'poor_decision_maker'
          ? 1
          : archetype === 'driving_focused'
            ? 3
            : archetype === 'aggressive_expansion' || archetype === 'management_focused' || archetype === 'skilled_route_optimizer'
              ? 6
              : 4;
      const buyBuffer =
        archetype === 'early_vehicle_buyer'
          ? 200
          : archetype === 'aggressive_expansion' || archetype === 'debt_heavy_operator'
            ? 500
            : 1400;
      if (fleetCount < maxFleet && ownedRoutes.length > 0) {
        const availCash = engine.getCompanyCash();
        const rep = snap.company.reputation;
        const desiredArchetype =
          rep >= 62 && availCash >= 14500 + buyBuffer && (archetype === 'skilled_route_optimizer' || archetype === 'management_focused')
            ? 'newer_hiace'
            : rep >= 48 && availCash >= 8200 + buyBuffer
              ? 'standard_hiace'
              : availCash >= 4500 + buyBuffer
                ? 'old_hiace'
                : null;
        if (desiredArchetype) {
          const targetRoute = ownedRoutes[engine.getFleet().length % ownedRoutes.length];
          const buyRes = engine.buyVehicle(desiredArchetype, targetRoute.routeId);
          if (buyRes.ok && buyRes.data) {
            const newVeh = buyRes.data;
            const idleDriver = curEmps.find((e) => e.role === 'driver' && !e.assignedVehicleId);
            if (idleDriver) {
              engine.assignStaffToVehicle(idleDriver.id, newVeh.id);
            } else {
              const drvCand = snap.staffState.candidates.find((c) => c.role === 'driver');
              if (drvCand) {
                const h = engine.hireStaffCandidate(drvCand.candidateId);
                if (h.ok && h.data) {
                  engine.assignStaffToVehicle(h.data.employee.id, newVeh.id);
                }
              }
            }
          }
        }
      }

      // Rank L2 upgrade for growth archetypes
      if (
        engine.getRank().level === 1 &&
        engine.getFleet().length >= 3 &&
        engine.getCompanyCash() > 3600 &&
        archetype !== 'poor_decision_maker'
      ) {
        engine.upgradeCentralRank();
      }

      // Resolve subsequent chapter decisions automatically if reached
      const curSt = snap.storyState;
      if (curSt.currentChapterNumber === 2 && !curSt.resolvedDecisionIds.includes('dec_ch2_big_sam_offer')) {
        engine.makeStoryDecision(
          'dec_ch2_big_sam_offer',
          archetype === 'poor_decision_maker' ? 'ch2_push_targets' : 'ch2_back_crew'
        );
      }
      if (curSt.currentChapterNumber === 3 && !curSt.resolvedDecisionIds.includes('dec_ch3_gondo_association')) {
        engine.makeStoryDecision(
          'dec_ch3_gondo_association',
          archetype === 'skilled_route_optimizer' ? 'ch3_pay_charter' : 'ch3_independent_rival'
        );
      }

      if (checkpointDays.has(day)) {
        checkpoints.push({
          day,
          cash: Math.round(engine.getCompanyCash()),
          debt: Math.round(snap.creditSummary.totalDebt),
          lifetimeRevenue: Math.round(snap.company.finances.lifetimeRevenue),
          fleet: engine.getFleet().length,
          routes: ownedRoutes.length,
          staff: curEmps.length,
          rep: Math.round(snap.company.reputation),
          tier: snap.company.tierTitle,
        });
      }

      if (day % 20 === 0) {
        await new Promise((r) => setImmediate(r));
      }

      if (day >= days) break;
    }
  }

  const finalSnap = engine.getSnapshot();
  const fleetValue = finalSnap.fleet.length * 4500;
  return {
    archetype,
    seed,
    checkpoints,
    firstSurplusDay,
    secondRouteDay,
    secondKombiDay,
    distressDays,
    emergencyBridgesUsed,
    drivingContractsRun,
    conservationDiff: engine.verifyPassengerConservation().diff,
    ledgerDiff: engine.verifyLedgerReconciliation().diff,
    finalCash: Math.round(finalSnap.company.finances.cash),
    finalNetWorth: Math.round(finalSnap.company.finances.cash + fleetValue - finalSnap.creditSummary.totalDebt),
    finalDebt: Math.round(finalSnap.creditSummary.totalDebt),
    finalFleet: finalSnap.fleet.length,
    finalRoutes: finalSnap.routeStates.filter((r) => r.owned).length,
    finalRep: Math.round(finalSnap.company.reputation),
    finalLifetimeRevenue: Math.round(finalSnap.company.finances.lifetimeRevenue),
  };
}

describe('KE-BETA2 180-Day 10-Archetype Long-Term Economy & Multi-Seed Balance Suite', () => {
  it(
    'simulates core & expansion archetypes (1–5) across 180 full in-game days with exact conservation & ledger integrity',
    async () => {
      const groupA: ArchetypeId[] = [
        'poor_decision_maker',
        'average_operator',
        'careful_efficient',
        'aggressive_expansion',
        'driving_focused',
      ];
      const results: Sim180Result[] = [];
      for (const arch of groupA) {
        const res = await run180DayArchetype(arch, 2026, 180);
        results.push(res);
        expect(res.conservationDiff).toBe(0);
        expect(res.ledgerDiff).toBe(0);
        expect(Number.isFinite(res.finalCash)).toBe(true);
      }

      console.log(
        '[180D-GROUP-A]',
        results
          .map((r) => `${r.archetype}:Rep=${r.finalRep},NW=$${r.finalNetWorth},Fleet=${r.finalFleet}`)
          .join(' | ')
      );
      const byId = Object.fromEntries(results.map((r) => [r.archetype, r])) as Record<
        ArchetypeId,
        Sim180Result
      >;
      expect(byId.careful_efficient.finalNetWorth).toBeGreaterThan(
        byId.poor_decision_maker.finalNetWorth
      );
      expect(byId.careful_efficient.finalRep).toBeGreaterThanOrEqual(68);
      // KE-BETA3: Healthy operators earn high standing without locking unconditionally at 100 Rep
      expect(byId.average_operator.finalRep).toBeLessThan(98);
      expect(byId.careful_efficient.finalRep).toBeGreaterThan(byId.poor_decision_maker.finalRep);
      expect(byId.driving_focused.finalNetWorth).toBeGreaterThan(10000);
      expect(byId.driving_focused.drivingContractsRun).toBeGreaterThan(20);
      expect(byId.aggressive_expansion.finalFleet).toBeGreaterThanOrEqual(4);
      expect(byId.careful_efficient.secondKombiDay).not.toBeNull();
      expect(byId.careful_efficient.secondKombiDay!).toBeGreaterThanOrEqual(6);
    },
    360_000
  );

  it(
    'simulates management, stress & skilled archetypes (6–10) across 180 full in-game days with zero softlocks',
    async () => {
      const groupB: ArchetypeId[] = [
        'management_focused',
        'early_vehicle_buyer',
        'debt_heavy_operator',
        'staff_maint_first',
        'skilled_route_optimizer',
      ];
      const results: Sim180Result[] = [];
      for (const arch of groupB) {
        const res = await run180DayArchetype(arch, 2026, 180);
        results.push(res);
        expect(res.conservationDiff).toBe(0);
        expect(res.ledgerDiff).toBe(0);
        expect(Number.isFinite(res.finalCash)).toBe(true);
      }

      console.log(
        '[180D-GROUP-B]',
        results
          .map((r) => `${r.archetype}:Rep=${r.finalRep},NW=$${r.finalNetWorth},Fleet=${r.finalFleet}`)
          .join(' | ')
      );
      const byId = Object.fromEntries(results.map((r) => [r.archetype, r])) as Record<
        ArchetypeId,
        Sim180Result
      >;
      expect(byId.management_focused.finalNetWorth).toBeGreaterThan(10000);
      expect(byId.management_focused.finalRep).toBeLessThan(99);
      expect(byId.early_vehicle_buyer.finalFleet).toBeGreaterThanOrEqual(2);
      expect(byId.debt_heavy_operator.finalNetWorth).toBeGreaterThan(0);
      expect(byId.staff_maint_first.finalNetWorth).toBeGreaterThan(10000);
      expect(byId.skilled_route_optimizer.finalFleet).toBeGreaterThanOrEqual(3);
      expect(byId.skilled_route_optimizer.finalNetWorth).toBeGreaterThan(
        byId.staff_maint_first.finalNetWorth
      );
    },
    360_000
  );

  it(
    'maintains consistent balance across multiple deterministic seeds (101, 404, 909) over 90 days',
    async () => {
      const seeds = [101, 404, 909];
      for (const seed of seeds) {
        const careful = await run180DayArchetype('careful_efficient', seed, 90);
        const poor = await run180DayArchetype('poor_decision_maker', seed, 90);
        expect(careful.conservationDiff).toBe(0);
        expect(careful.ledgerDiff).toBe(0);
        expect(poor.conservationDiff).toBe(0);
        expect(poor.ledgerDiff).toBe(0);
        expect(careful.finalNetWorth).toBeGreaterThan(poor.finalNetWorth);
      }
    },
    240_000
  );

  it('verifies Save V12 continuity preserves Driving Mastery, Story Flags & Active Consequences cleanly', () => {
    const engine = new SimulationEngine({
      seed: 555,
      campaignMode: 'fresh_beta',
      companyName: 'Continuity Express',
      operatorOriginId: 'rank_protege',
    });
    engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
    engine.makeStoryDecision('evt_ch1_tariro_rain_shift', 'ch1_pledge_clinic');

    const driving = new HarareDrivingSession(engine, engine.getFleet()[0].id);
    // Story-unlocked Tariro Clinic Express should be available!
    const missions = driving.getAvailableMissions();
    expect(missions.some((m) => m.id === 'drv_story_tariro_clinic')).toBe(true);
    driving.dispose();

    const snap = createSaveSnapshot(engine, 'slot-1');
    const restored = deserializeSnapshot(JSON.stringify(snap));
    expect(restored).not.toBeNull();

    const engine2 = new SimulationEngine({ seed: 1 });
    engine2.restoreFromState(restored!);
    expect(engine2.getActiveStoryFlags()).toContain('ch1_brand_fair');
    expect(engine2.getActiveStoryFlags()).toContain('ch1_tariro_clinic_pledge');
    expect(engine2.getCampaignConsequences().unlockedStoryContractIds).toContain(
      'drv_story_tariro_clinic'
    );
  });
});
