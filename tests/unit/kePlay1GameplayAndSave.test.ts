import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { PLAYSTYLE_BADGES } from '../../src/game/progression/playstylePerks';
import {
  SimulationEngine,
  type ActivePassengerTrip,
} from '../../src/game/simulation/engine';
import {
  cloneOnboardingGuideState,
  createInitialOnboardingGuideState,
  getActiveOnboardingStep,
  isOnboardingComplete,
  ONBOARDING_STEP_ORDER,
  type OnboardingGuideState,
} from '../../src/game/simulation/onboardingGuide';
import {
  countCohortsPax,
  makeQueueKey,
  type PassengerCohort,
} from '../../src/game/simulation/passengerSystem';
import { HARARE_STORY_CHAPTERS } from '../../src/game/story/chapters';

function collectPlayerFacingStoryStrings(): string[] {
  const strings: string[] = [];
  for (const ch of HARARE_STORY_CHAPTERS) {
    strings.push(
      ch.title,
      ch.subtitle,
      ch.openingBrief,
      ch.onboardingTip,
      ch.completionSummary
    );
    for (const rb of ch.reactiveBriefs ?? []) {
      strings.push(rb.brief);
    }
    for (const obj of ch.objectives) {
      strings.push(obj.label);
    }
    const decisions = [ch.decision, ...(ch.secondaryDecision ? [ch.secondaryDecision] : [])];
    for (const dec of decisions) {
      strings.push(dec.title, dec.dialogue);
      for (const rd of dec.reactiveDialogues ?? []) {
        strings.push(rd.dialogue);
      }
      for (const choice of dec.choices) {
        strings.push(choice.label, choice.outcomeText, choice.memoryNote);
        if (choice.tradeoffHint) strings.push(choice.tradeoffHint);
        if (choice.consequenceSummary) strings.push(choice.consequenceSummary);
        if (choice.endingEligibility?.summaryLabel) {
          strings.push(choice.endingEligibility.summaryLabel);
        }
      }
    }
  }
  return strings;
}

describe('KE-PLAY1 Lane A — Onboarding Guide, Driving Passenger Conservation, Save V12 & Copy Hygiene', () => {
  describe('Progressive First-Shift Onboarding Guide', () => {
    it('progresses through all 5 steps in order and supports skip, minimize & restart', () => {
      const fresh = createInitialOnboardingGuideState();
      expect(ONBOARDING_STEP_ORDER).toEqual([
        'enter_driving',
        'board_passengers',
        'follow_gps',
        'deliver_passengers',
        'return_manage',
      ]);
      expect(isOnboardingComplete(fresh)).toBe(false);
      expect(getActiveOnboardingStep(fresh)?.id).toBe('enter_driving');
      expect(getActiveOnboardingStep(fresh)?.stepNumber).toBe(1);
      expect(getActiveOnboardingStep(fresh)?.totalSteps).toBe(5);
      expect(getActiveOnboardingStep(fresh)?.mode).toBe('management');

      const completed = createInitialOnboardingGuideState({ completed: true, day: 4 });
      expect(isOnboardingComplete(completed)).toBe(true);
      expect(completed.completedAtDay).toBe(4);
      expect(completed.minimized).toBe(true);
      expect(getActiveOnboardingStep(completed)).toBeNull();

      // Deep clone filters invalid IDs and deduplicates
      const cloned = cloneOnboardingGuideState({
        completedSteps: ['enter_driving', 'enter_driving', 'bogus_step' as never],
        skipped: false,
        minimized: true,
        completedAtDay: null,
      });
      expect(cloned.completedSteps).toEqual(['enter_driving']);
      expect(cloned.minimized).toBe(true);

      // Engine lifecycle: fresh_beta starts at Step 1, classic_sandbox starts completed
      const engine = new SimulationEngine({ seed: 2026, campaignMode: 'fresh_beta' });
      expect(isOnboardingComplete(engine.getSnapshot().onboardingGuide)).toBe(false);
      expect(getActiveOnboardingStep(engine.getSnapshot().onboardingGuide)?.id).toBe(
        'enter_driving'
      );

      const sandboxEngine = new SimulationEngine({ seed: 2026, campaignMode: 'classic_sandbox' });
      expect(isOnboardingComplete(sandboxEngine.getSnapshot().onboardingGuide)).toBe(true);

      // Step through all 5 steps on fresh engine
      expect(engine.markOnboardingStep('enter_driving')).toBe(true);
      expect(engine.markOnboardingStep('enter_driving')).toBe(false); // idempotent
      expect(
        getActiveOnboardingStep(engine.getSnapshot().onboardingGuide, {
          pickupName: 'Harare Central Rank',
          inDrivingMode: true,
        })?.id
      ).toBe('board_passengers');

      expect(engine.markOnboardingStep('board_passengers')).toBe(true);
      const gpsStep = getActiveOnboardingStep(engine.getSnapshot().onboardingGuide, {
        destinationName: 'Mbare Musika Terminus',
        inDrivingMode: true,
      });
      expect(gpsStep?.id).toBe('follow_gps');
      expect(gpsStep?.title).toContain('Mbare Musika Terminus');

      expect(engine.markOnboardingStep('follow_gps')).toBe(true);
      expect(engine.markOnboardingStep('deliver_passengers')).toBe(true);
      expect(engine.markOnboardingStep('return_manage')).toBe(true);
      expect(isOnboardingComplete(engine.getSnapshot().onboardingGuide)).toBe(true);
      expect(engine.getSnapshot().onboardingGuide.completedAtDay).toBe(1);

      // Restart, minimize, and skip controls
      engine.restartOnboardingGuide();
      expect(isOnboardingComplete(engine.getSnapshot().onboardingGuide)).toBe(false);
      expect(engine.getSnapshot().onboardingGuide.completedSteps).toEqual([]);
      expect(engine.getSnapshot().onboardingGuide.minimized).toBe(false);

      engine.setOnboardingMinimized(true);
      expect(engine.getSnapshot().onboardingGuide.minimized).toBe(true);

      engine.setOnboardingSkipped(true);
      expect(isOnboardingComplete(engine.getSnapshot().onboardingGuide)).toBe(true);
      expect(getActiveOnboardingStep(engine.getSnapshot().onboardingGuide)).toBeNull();

      // Completing a later milestone auto-completes earlier prerequisites
      engine.restartOnboardingGuide();
      expect(engine.markOnboardingStep('deliver_passengers')).toBe(true);
      expect(engine.getSnapshot().onboardingGuide.completedSteps).toEqual([
        'enter_driving',
        'board_passengers',
        'follow_gps',
        'deliver_passengers',
      ]);
    });
  });

  describe('Driving Passenger Exchange & Strict Conservation (diff === 0)', () => {
    it('handles board, origin seat top-up (zero fake payout), full refusal, and alight with exact cash ledger & conservation', () => {
      const engine = new SimulationEngine({ seed: 1010, campaignMode: 'fresh_beta' });
      const vehicle = engine.getFleet()[0];
      expect(vehicle.passengersOnBoard).toBe(0);
      expect(engine.verifyPassengerConservation().diff).toBe(0);
      expect(engine.verifyLedgerReconciliation().valid).toBe(true);

      const initialCash = engine.getCompanyCash();
      const farePerPax = engine.getRouteFare('mbare-cbd');

      // 1. Restore a partially loaded kombi (6 pax onboard, cleanly accounted in totalGenerated)
      const partialSnap = createSaveSnapshot(engine, 'partial-test');
      const existingCohort: PassengerCohort = {
        id: 'pax-partial-1',
        routeId: 'mbare-cbd',
        direction: 'outbound',
        originNodeId: 'cbd_bay_1',
        destinationNodeId: 'term_mbare',
        count: 6,
        createdAtTotalSimMin: 360,
        waitingSimMinutes: 0,
        patienceSimMinutes: 40,
        maxWillingFare: farePerPax + 1,
        fareLockedPerPax: farePerPax,
        state: 'onboard',
      };
      partialSnap.fleet[0].manifest.onboardCohorts.push(existingCohort);
      partialSnap.fleet[0].passengersOnBoard = 6;
      partialSnap.passengerState.accounting.totalGenerated += 6;
      partialSnap.passengerState.accounting.totalBoarded += 6;
      engine.restoreFromState(partialSnap);

      const loadedVehicle = engine.getFleet()[0];
      expect(loadedVehicle.passengersOnBoard).toBe(6);
      expect(engine.verifyPassengerConservation().diff).toBe(0);

      // 2. Origin seat top-up with mode: 'board' -> fills remaining seats, ZERO fake payout, preserves existing cohort!
      const expectedTopUp = loadedVehicle.capacity - 6;
      const topUpRes = engine.performDrivingPassengerExchange({
        vehicleId: loadedVehicle.id,
        stopName: 'Harare Central Rank',
        poiKind: 'rank_bay',
        routeId: 'mbare-cbd',
        destinationStopName: 'Mbare Musika Terminus',
        mode: 'board',
      });
      expect(topUpRes.ok).toBe(true);
      expect(topUpRes.boarded).toBe(expectedTopUp);
      expect(topUpRes.alighted).toBe(0);
      expect(topUpRes.fareEarned).toBe(0);
      expect(engine.getCompanyCash()).toBe(initialCash);
      expect(loadedVehicle.passengersOnBoard).toBe(loadedVehicle.capacity);
      expect(loadedVehicle.manifest.onboardCohorts.length).toBe(2);
      expect(engine.verifyPassengerConservation().diff).toBe(0);
      expect(engine.verifyLedgerReconciliation().valid).toBe(true);
      expect(engine.getSnapshot().onboardingGuide.completedSteps).toContain('board_passengers');

      // 3. Attempting to board again when full returns ok: false with zero fake payout
      const fullRes = engine.performDrivingPassengerExchange({
        vehicleId: loadedVehicle.id,
        stopName: 'Harare Central Rank',
        poiKind: 'rank_bay',
        routeId: 'mbare-cbd',
        mode: 'board',
      });
      expect(fullRes.ok).toBe(false);
      expect(fullRes.boarded).toBe(0);
      expect(fullRes.fareEarned).toBe(0);
      expect(engine.getCompanyCash()).toBe(initialCash);
      expect(engine.verifyPassengerConservation().diff).toBe(0);

      // 4. Attach activePassengerTrip, then alight at destination -> exact fare payout, clears trip, diff === 0
      const activeTrip: ActivePassengerTrip = {
        originPoiId: 'poi_cbd_rank',
        originName: 'Harare Central Rank',
        destinationPoiId: 'poi_mbare_stop',
        destinationName: 'Mbare Musika Terminus',
        routeId: 'mbare-cbd',
        passengerCount: loadedVehicle.capacity,
        farePerPassenger: farePerPax,
        estimatedFareUsd: Number((loadedVehicle.capacity * farePerPax).toFixed(2)),
      };
      engine.setActivePassengerTrip(activeTrip);
      expect(engine.getActivePassengerTrip()).toEqual(activeTrip);

      const completedBefore = engine.getPassengerState().accounting.totalCompleted;
      const alightRes = engine.performDrivingPassengerExchange({
        vehicleId: loadedVehicle.id,
        stopName: 'Mbare Musika Terminus',
        poiKind: 'bus_stop',
        routeId: 'mbare-cbd',
        mode: 'alight',
      });
      const expectedFare = Number((loadedVehicle.capacity * farePerPax).toFixed(2));
      expect(alightRes.ok).toBe(true);
      expect(alightRes.alighted).toBe(loadedVehicle.capacity);
      expect(alightRes.boarded).toBe(0);
      expect(alightRes.fareEarned).toBe(expectedFare);
      expect(loadedVehicle.passengersOnBoard).toBe(0);
      expect(loadedVehicle.manifest.onboardCohorts).toHaveLength(0);
      expect(engine.getActivePassengerTrip()).toBeNull();
      expect(engine.getCompanyCash()).toBeCloseTo(initialCash + expectedFare, 2);
      expect(engine.getPassengerState().accounting.totalCompleted).toBe(
        completedBefore + loadedVehicle.capacity
      );
      expect(engine.verifyPassengerConservation().diff).toBe(0);
      expect(engine.verifyLedgerReconciliation().valid).toBe(true);
      expect(engine.verifyLedgerReconciliation().diff).toBe(0);
      expect(engine.getSnapshot().onboardingGuide.completedSteps).toContain('deliver_passengers');

      // 5. Alight when empty fails cleanly without mutating cash or breaking conservation
      const emptyAlight = engine.performDrivingPassengerExchange({
        vehicleId: loadedVehicle.id,
        stopName: 'Mbare Musika Terminus',
        poiKind: 'bus_stop',
        routeId: 'mbare-cbd',
        mode: 'alight',
      });
      expect(emptyAlight.ok).toBe(false);
      expect(emptyAlight.alighted).toBe(0);
      expect(emptyAlight.fareEarned).toBe(0);
      expect(engine.verifyPassengerConservation().diff).toBe(0);
    });

    it('preserves diff === 0 across mid-boarding & mid-alighting queue handoff on driving mode entry and exchange', () => {
      const engine = new SimulationEngine({ seed: 3030, campaignMode: 'fresh_beta' });
      const originQueueKey = makeQueueKey('mbare-cbd', 'outbound');
      const snap = createSaveSnapshot(engine, 'mid-transfer');
      const waitingBefore = countCohortsPax(snap.passengerState.queues[originQueueKey].cohorts);
      const completedBefore = snap.passengerState.accounting.totalCompleted;

      // Inject active mid-boarding (5 pax valid queue + 2 pax orphaned queue), onboard (4 pax), and mid-alighting (3 pax)
      const validBoardingCohort: PassengerCohort = {
        id: 'pax-mid-board-valid',
        routeId: 'mbare-cbd',
        direction: 'outbound',
        originNodeId: 'cbd_bay_1',
        destinationNodeId: 'term_mbare',
        count: 5,
        createdAtTotalSimMin: 365,
        waitingSimMinutes: 2,
        patienceSimMinutes: 35,
        maxWillingFare: 2,
        fareLockedPerPax: 1,
        state: 'boarding',
      };
      const orphanBoardingCohort: PassengerCohort = {
        id: 'pax-mid-board-orphan',
        routeId: 'nonexistent-route',
        direction: 'outbound',
        originNodeId: 'cbd_bay_1',
        destinationNodeId: 'term_ghost',
        count: 2,
        createdAtTotalSimMin: 365,
        waitingSimMinutes: 1,
        patienceSimMinutes: 30,
        maxWillingFare: 2,
        fareLockedPerPax: 1,
        state: 'boarding',
      };
      const onboardCohort: PassengerCohort = {
        id: 'pax-mid-onboard',
        routeId: 'mbare-cbd',
        direction: 'outbound',
        originNodeId: 'cbd_bay_1',
        destinationNodeId: 'term_mbare',
        count: 4,
        createdAtTotalSimMin: 365,
        waitingSimMinutes: 0,
        patienceSimMinutes: 40,
        maxWillingFare: 2,
        fareLockedPerPax: 1,
        state: 'onboard',
      };
      const alightingCohort: PassengerCohort = {
        id: 'pax-mid-alight',
        routeId: 'mbare-cbd',
        direction: 'return',
        originNodeId: 'term_mbare',
        destinationNodeId: 'cbd_bay_1',
        count: 3,
        createdAtTotalSimMin: 365,
        waitingSimMinutes: 0,
        patienceSimMinutes: 40,
        maxWillingFare: 2,
        fareLockedPerPax: 1,
        state: 'alighting',
      };

      snap.fleet[0].manifest.boardingQueue.push(validBoardingCohort, orphanBoardingCohort);
      snap.fleet[0].manifest.onboardCohorts.push(onboardCohort);
      snap.fleet[0].manifest.alightingQueue.push(alightingCohort);
      snap.fleet[0].passengersOnBoard = 4;
      snap.passengerState.accounting.totalGenerated += 5 + 2 + 4 + 3;
      engine.restoreFromState(snap);
      expect(engine.verifyPassengerConservation().diff).toBe(0);

      const vehicle = engine.getFleet()[0];
      // Entering Driving Mode reconciles boardingQueue & alightingQueue cleanly with diff === 0!
      engine.setVehiclePlayerDriven(vehicle.id);
      const afterEntryPax = engine.getPassengerState();
      expect(vehicle.manifest.boardingQueue).toHaveLength(0);
      expect(vehicle.manifest.alightingQueue).toHaveLength(0);
      expect(vehicle.passengersOnBoard).toBe(4);
      expect(countCohortsPax(afterEntryPax.queues[originQueueKey].cohorts)).toBe(
        waitingBefore + 5
      );
      expect(afterEntryPax.accounting.totalCompleted).toBe(completedBefore + 3);
      expect(engine.verifyPassengerConservation().diff).toBe(0);

      // Default 'exchange' mode also preserves diff === 0
      const exchangeRes = engine.performDrivingPassengerExchange({
        vehicleId: vehicle.id,
        stopName: 'Mbare Musika Terminus',
        poiKind: 'bus_stop',
        routeId: 'mbare-cbd',
      });
      expect(exchangeRes.ok).toBe(true);
      expect(exchangeRes.alighted).toBe(4);
      expect(exchangeRes.boarded).toBeGreaterThan(0);
      expect(engine.verifyPassengerConservation().diff).toBe(0);
      expect(engine.verifyLedgerReconciliation().valid).toBe(true);
    });

    it('preserves diff === 0 when transitioning directly from live Management Mode ticks into Driving Mode board & alight', () => {
      const engine = new SimulationEngine({ seed: 4040, campaignMode: 'fresh_beta' });
      // Tick Management Mode until kombi-1 has active boarding or onboard commuters
      for (let i = 0; i < 40; i += 1) {
        engine.tick(0.15);
      }
      expect(engine.verifyPassengerConservation().diff).toBe(0);

      const vehicle = engine.getFleet()[0];
      engine.setVehiclePlayerDriven(vehicle.id);
      expect(vehicle.manifest.boardingQueue).toHaveLength(0);
      expect(vehicle.manifest.alightingQueue).toHaveLength(0);
      expect(engine.verifyPassengerConservation().diff).toBe(0);

      if (vehicle.passengersOnBoard < vehicle.capacity) {
        const boardRes = engine.performDrivingPassengerExchange({
          vehicleId: vehicle.id,
          stopName: 'Harare Central Rank',
          poiKind: 'rank_bay',
          routeId: 'mbare-cbd',
          destinationStopName: 'Mbare Musika Terminus',
          mode: 'board',
        });
        expect(boardRes.ok).toBe(true);
        expect(engine.verifyPassengerConservation().diff).toBe(0);
      }

      const alightRes = engine.performDrivingPassengerExchange({
        vehicleId: vehicle.id,
        stopName: 'Mbare Musika Terminus',
        poiKind: 'bus_stop',
        routeId: 'mbare-cbd',
        mode: 'alight',
      });
      expect(alightRes.ok).toBe(true);
      expect(alightRes.alighted).toBe(vehicle.capacity);
      expect(engine.verifyPassengerConservation().diff).toBe(0);
      expect(engine.verifyLedgerReconciliation().valid).toBe(true);
    });
  });

  describe('Save Schema V12 Additive Persistence & Legacy Compatibility', () => {
    it('round-trips onboardingGuide and drivingStats.activePassengerTrip cleanly in SaveSnapshotV12', () => {
      const engine = new SimulationEngine({ seed: 5050, campaignMode: 'fresh_beta' });
      engine.markOnboardingStep('enter_driving');
      engine.markOnboardingStep('board_passengers');
      engine.setOnboardingMinimized(true);

      const trip: ActivePassengerTrip = {
        originPoiId: 'poi_cbd_rank',
        originName: 'Harare Central Rank',
        destinationPoiId: 'poi_mbare_stop',
        destinationName: 'Mbare Musika Terminus',
        routeId: 'mbare-cbd',
        passengerCount: 14,
        farePerPassenger: 1.0,
        estimatedFareUsd: 14.0,
      };
      engine.setActivePassengerTrip(trip);

      const snap = createSaveSnapshot(engine, 'ke-play1-slot');
      expect(snap.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
      expect(snap.schemaVersion).toBe(12);
      expect(snap.onboardingGuide?.completedSteps).toEqual(['enter_driving', 'board_passengers']);
      expect(snap.onboardingGuide?.minimized).toBe(true);
      expect(snap.drivingStats.activePassengerTrip).toEqual(trip);

      const roundTripped = deserializeSnapshot(serializeSnapshot(snap));
      expect(roundTripped.schemaVersion).toBe(12);
      expect(roundTripped.onboardingGuide).toEqual({
        completedSteps: ['enter_driving', 'board_passengers'],
        skipped: false,
        minimized: true,
        completedAtDay: null,
      });
      expect(roundTripped.drivingStats.activePassengerTrip).toEqual(trip);

      const restored = new SimulationEngine({ seed: 999, campaignMode: 'classic_sandbox' });
      restored.restoreFromState(roundTripped);
      expect(restored.getSnapshot().onboardingGuide).toEqual(roundTripped.onboardingGuide);
      expect(restored.getActivePassengerTrip()).toEqual(trip);
      expect(restored.verifyPassengerConservation().diff).toBe(0);
    });

    it('hydrates legacy V12 saves lacking onboardingGuide & activePassengerTrip safely (fresh Day 1 vs veteran)', () => {
      // 1. Fresh Day 1 legacy V12 save (day 1, $0 revenue, 0 driving pax) -> starts at Step 1
      const freshEngine = new SimulationEngine({ seed: 7070, campaignMode: 'fresh_beta' });
      const freshV12 = createSaveSnapshot(freshEngine, 'legacy-fresh') as unknown as Record<
        string,
        unknown
      >;
      delete freshV12.onboardingGuide;
      delete (freshV12.drivingStats as Record<string, unknown>).activePassengerTrip;

      const hydratedFresh = deserializeSnapshot(JSON.stringify(freshV12));
      expect(hydratedFresh.schemaVersion).toBe(12);
      expect(isOnboardingComplete(hydratedFresh.onboardingGuide as OnboardingGuideState)).toBe(
        false
      );
      expect(
        getActiveOnboardingStep(hydratedFresh.onboardingGuide as OnboardingGuideState)?.id
      ).toBe('enter_driving');
      expect(hydratedFresh.drivingStats.activePassengerTrip).toBeNull();

      // Also verify direct SimulationEngine.restoreFromState without onboardingGuide
      const freshRestored = new SimulationEngine({ seed: 1, campaignMode: 'classic_sandbox' });
      const freshNoGuide = { ...hydratedFresh };
      delete freshNoGuide.onboardingGuide;
      freshRestored.restoreFromState(freshNoGuide);
      expect(getActiveOnboardingStep(freshRestored.getSnapshot().onboardingGuide)?.id).toBe(
        'enter_driving'
      );

      // 2. Veteran legacy V12 save (Day 3 or prior revenue or prior driving pax) -> hydrates completed
      const veteranV12 = JSON.parse(JSON.stringify(freshV12)) as Record<string, unknown>;
      (veteranV12.clock as Record<string, unknown>).day = 3;
      const hydratedVeteranDay = deserializeSnapshot(JSON.stringify(veteranV12));
      expect(
        isOnboardingComplete(hydratedVeteranDay.onboardingGuide as OnboardingGuideState)
      ).toBe(true);
      expect(hydratedVeteranDay.onboardingGuide?.completedAtDay).toBe(3);

      const veteranRevV12 = JSON.parse(JSON.stringify(freshV12)) as Record<string, unknown>;
      ((veteranRevV12.company as Record<string, unknown>).finances as Record<string, unknown>).lifetimeRevenue =
        250;
      const hydratedVeteranRev = deserializeSnapshot(JSON.stringify(veteranRevV12));
      expect(
        isOnboardingComplete(hydratedVeteranRev.onboardingGuide as OnboardingGuideState)
      ).toBe(true);

      const veteranPaxV12 = JSON.parse(JSON.stringify(freshV12)) as Record<string, unknown>;
      (veteranPaxV12.drivingStats as Record<string, unknown>).totalDrivingPassengers = 14;
      const hydratedVeteranPax = deserializeSnapshot(JSON.stringify(veteranPaxV12));
      expect(
        isOnboardingComplete(hydratedVeteranPax.onboardingGuide as OnboardingGuideState)
      ).toBe(true);
    });
  });

  describe('Player-Facing Narrative & Badge Copy Hygiene (FB-007)', () => {
    it('contains zero dev/meta/arc/sandbox jargon in chapters.ts and playstylePerks.ts', () => {
      const forbiddenPatterns: ReadonlyArray<{ label: string; regex: RegExp }> = [
        { label: 'off-screen', regex: /off-screen/i },
        { label: 'redemption arc', regex: /redemption arc/i },
        { label: 'character arc', regex: /character arc/i },
        { label: "possessive 's arc", regex: /[’']s arc/i },
        { label: 'Endless Harare Sandbox', regex: /Endless Harare Sandbox/i },
        { label: 'Endless Sandbox', regex: /Endless Sandbox/i },
        { label: 'Act I', regex: /\bAct I\b/i },
        { label: 'Act II', regex: /\bAct II\b/i },
        { label: 'Act III', regex: /\bAct III\b/i },
        { label: 'Act IV', regex: /\bAct IV\b/i },
        { label: 'EARNED Legacy', regex: /EARNED Legacy/ },
        { label: 'Ending Unlocked', regex: /Ending Unlocked/i },
      ];

      const storyStrings = collectPlayerFacingStoryStrings();
      const perkStrings = PLAYSTYLE_BADGES.flatMap((b) => [
        b.title,
        b.playstyleLabel,
        b.requirementText,
        b.perkSummary,
      ]);

      for (const text of [...storyStrings, ...perkStrings]) {
        for (const { label, regex } of forbiddenPatterns) {
          expect(text, `Forbidden meta copy "${label}" found in: "${text}"`).not.toMatch(regex);
        }
      }
    });
  });
});
