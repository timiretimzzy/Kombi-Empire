import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import { HARARE_OPEN_WORLD } from '../../src/game/world/harareOpenWorldMap';

describe('KE-GAMEPLAY1 — Campaign Mission Engine, Anti-Farming, Failures & Save V12 Continuity', () => {
  it('starts fresh campaigns on M1.1 (Newcomer), blocks locked missions & enforces wrong-stop rejection', () => {
    const engine = new SimulationEngine({
      seed: 101,
      campaignMode: 'fresh_beta',
      operatorOriginId: 'rank_protege',
    });

    const snap0 = engine.getSnapshot();
    expect(snap0.missionSummary.stage.id).toBe('newcomer');
    expect(snap0.missionSummary.activeEntry?.mission.id).toBe('m1_01_first_fare');
    expect(snap0.missionSummary.chapter1Total).toBe(8);

    // Cannot bypass prerequisites to start M1.2 or M1.8 early
    expect(engine.startCampaignMission('m1_02_clean_run').ok).toBe(false);
    expect(engine.startCampaignMission('m1_08_second_key').ok).toBe(false);

    // Enter Driving Mode & verify GPS routes empty kombi to Bay 1 (poi_cbd_rank) first!
    const veh = engine.getFleet()[0];
    const session = new HarareDrivingSession(engine, veh.id);
    expect(engine.getSnapshot().missionState.activeMission?.enteredDriving).toBe(true);
    expect(session.getNavigationTarget().id).toBe('poi_cbd_rank');

    const cbdRank = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    session.physics.x = cbdRank.x;
    session.physics.z = cbdRank.z;
    session.physics.speedKmh = 0;
    session.physics.forwardSpeedMs = 0;
    const boardAttempt = session.executeNearbyInteraction();
    expect(boardAttempt.ok).toBe(true);
    expect(engine.getVehicleById(veh.id)!.passengersOnBoard).toBeGreaterThanOrEqual(8);
    expect(session.getNavigationTarget().id).toBe('poi_mbare_stop');

    // Move to a wrong stop (Avondale) while passengers are headed to Mbare Musika -> must NOT complete M1.1!
    const wrongStop = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_avondale_stop')!;
    session.physics.x = wrongStop.x;
    session.physics.z = wrongStop.z;
    session.physics.speedKmh = 0;
    session.physics.forwardSpeedMs = 0;
    const wrongAttempt = session.executeNearbyInteraction();
    expect(wrongAttempt.ok).toBe(false);
    expect(engine.getSnapshot().missionState.completedMissionIds).not.toContain('m1_01_first_fare');

    // Now deliver at the valid destination (Mbare Musika Terminus) -> completes M1.1 with clean bonus!
    const cashBefore = engine.getSnapshot().company.finances.cash;
    const mbare = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
    session.physics.x = mbare.x;
    session.physics.z = mbare.z;
    session.physics.speedKmh = 0;
    session.physics.forwardSpeedMs = 0;
    const validDrop = session.executeNearbyInteraction();
    expect(validDrop.ok).toBe(true);

    const snapAfter = engine.getSnapshot();
    expect(snapAfter.missionState.completedMissionIds).toContain('m1_01_first_fare');
    expect(snapAfter.missionState.claimedOptionalBonusIds).toContain('m1_01_first_fare');
    // Authoritative payout: fare + $120 primary + $40 optional bonus via ledger!
    expect(snapAfter.company.finances.cash).toBeGreaterThan(cashBefore + 159);
    expect(engine.verifyPassengerConservation().diff).toBe(0);

    // Anti-farming: cannot restart or re-claim M1.1!
    const reStart = engine.startCampaignMission('m1_01_first_fare');
    expect(reStart.ok).toBe(false);
    const cashLockCheck = engine.getSnapshot().company.finances.cash;
    engine.recordMissionDrivingEvent({
      kind: 'deliver_passengers',
      count: 12,
      destinationPoiId: 'poi_mbare_stop',
      fareEarnedUsd: 12,
    });
    expect(engine.getSnapshot().company.finances.cash).toBe(cashLockCheck);
    session.dispose();
  });

  it('tracks failure conditions, applies consequences, allows clean Retry & supports Free Play pause', () => {
    const engine = new SimulationEngine({
      seed: 202,
      campaignMode: 'fresh_beta',
      operatorOriginId: 'rank_protege',
    });

    // Complete M1.1 cleanly
    engine.recordMissionDrivingEvent({ kind: 'enter_driving' });
    engine.recordMissionDrivingEvent({ kind: 'board_passengers', count: 10, stopPoiId: 'poi_cbd_rank' });
    engine.recordMissionDrivingEvent({
      kind: 'deliver_passengers',
      count: 10,
      destinationPoiId: 'poi_mbare_stop',
      fareEarnedUsd: 10,
    });
    expect(engine.getSnapshot().missionState.completedMissionIds).toContain('m1_01_first_fare');

    // Start M1.2 (zero-collision driving test) and trigger collision failure
    expect(engine.startCampaignMission('m1_02_clean_run').ok).toBe(true);
    engine.recordMissionDrivingEvent({ kind: 'collision' });
    const failedSnap = engine.getSnapshot();
    expect(failedSnap.missionState.activeMission?.status).toBe('failed');
    expect(failedSnap.missionState.failedAttemptsByMissionId['m1_02_clean_run']).toBe(1);

    // Pause to Free Play and resume cleanly
    expect(engine.abandonCampaignMission()).toBe(true);
    expect(engine.getSnapshot().missionState.activeMission).toBeNull();
    expect(engine.getSnapshot().missionState.freePlayDeferred).toBe(true);

    // Restart M1.2 and complete cleanly with a speeding citation (misses optional bonus, completes primary!)
    expect(engine.startCampaignMission('m1_02_clean_run').ok).toBe(true);
    const cashBeforeM2 = engine.getSnapshot().company.finances.cash;
    engine.recordMissionDrivingEvent({ kind: 'speeding_citation' });
    engine.recordMissionDrivingEvent({
      kind: 'deliver_passengers',
      count: 10,
      destinationPoiId: 'poi_mbare_stop',
      fareEarnedUsd: 10,
    });
    // Wait: speeding_citation makes cleanDeliveriesCount NOT increment, so M1.2 waits for a truly clean delivery!
    expect(engine.getSnapshot().missionState.completedMissionIds).not.toContain('m1_02_clean_run');
    expect(engine.retryCampaignMission().ok).toBe(true);
    engine.recordMissionDrivingEvent({
      kind: 'deliver_passengers',
      count: 10,
      destinationPoiId: 'poi_mbare_stop',
      fareEarnedUsd: 10,
    });
    const afterM2 = engine.getSnapshot();
    expect(afterM2.missionState.completedMissionIds).toContain('m1_02_clean_run');
    expect(afterM2.missionState.claimedOptionalBonusIds).toContain('m1_02_clean_run');
    expect(afterM2.company.finances.cash).toBeCloseTo(cashBeforeM2 + 150 + 50, 1);

    // M1.3 timer failure applies -1 Rep penalty and allows clean Retry
    expect(engine.startCampaignMission('m1_03_clinic_deadline').ok).toBe(true);
    const repBeforeFail = engine.getSnapshot().company.reputation;
    for (let i = 0; i < 1000; i += 1) {
      engine.recordMissionDrivingEvent({ kind: 'driving_step', dtSec: 0.25, speedKmh: 35, vehicleConditionPct: 72 });
      if (engine.getSnapshot().missionState.activeMission?.status === 'failed') break;
    }
    expect(engine.getSnapshot().missionState.activeMission?.status).toBe('failed');
    expect(engine.getSnapshot().company.reputation).toBeLessThan(repBeforeFail);
    expect(engine.retryCampaignMission().ok).toBe(true);
    expect(engine.getSnapshot().missionState.activeMission?.status).toBe('active');
    expect(engine.getSnapshot().missionState.activeMission?.elapsedSec).toBe(0);
  });

  it('progresses through all 8 Chapter 1 missions to Stage 3 (Established Operator) & prevents baseline revenue cheesing', () => {
    const engine = new SimulationEngine({
      seed: 303,
      campaignMode: 'fresh_beta',
      operatorOriginId: 'savings_hustler',
    });

    // M1.1 -> M1.2 -> M1.3
    engine.recordMissionDrivingEvent({ kind: 'enter_driving' });
    engine.recordMissionDrivingEvent({ kind: 'board_passengers', count: 12, stopPoiId: 'poi_cbd_rank' });
    engine.recordMissionDrivingEvent({ kind: 'deliver_passengers', count: 12, destinationPoiId: 'poi_mbare_stop', fareEarnedUsd: 12 });
    expect(engine.startCampaignMission('m1_02_clean_run').ok).toBe(true);
    engine.recordMissionDrivingEvent({ kind: 'deliver_passengers', count: 12, destinationPoiId: 'poi_mbare_stop', fareEarnedUsd: 12 });
    expect(engine.startCampaignMission('m1_03_clinic_deadline').ok).toBe(true);
    engine.recordMissionDrivingEvent({ kind: 'deliver_passengers', count: 10, destinationPoiId: 'poi_mbare_stop', fareEarnedUsd: 10 });

    // M1.4: even if kombi is already >= 85% condition before accepting, M1.4 MUST NOT auto-complete on accept!
    const preRepair = engine.repairVehicle(engine.getFleet()[0].id);
    expect(preRepair.ok).toBe(true);
    expect(engine.startCampaignMission('m1_04_tee_workshop').ok).toBe(true);
    expect(engine.getSnapshot().missionState.completedMissionIds).not.toContain('m1_04_tee_workshop');
    expect(engine.getSnapshot().missionState.activeMission?.missionId).toBe('m1_04_tee_workshop');
    // Overspeed (> 68 km/h) fails; retry + visiting Tee's Southerton Workshop completes and promotes to Stage 2
    engine.recordMissionDrivingEvent({ kind: 'driving_step', dtSec: 0.1, speedKmh: 72, vehicleConditionPct: 95 });
    expect(engine.getSnapshot().missionState.activeMission?.status).toBe('failed');
    expect(engine.retryCampaignMission().ok).toBe(true);
    engine.recordMissionDrivingEvent({ kind: 'reach_poi', poiId: 'poi_workshop_southerton', passengersOnBoard: 0 });
    expect(engine.getSnapshot().missionState.completedMissionIds).toContain('m1_04_tee_workshop');
    expect(engine.getSnapshot().missionSummary.stage.id).toBe('independent_operator');

    // M1.5: Chipo's Cashbox Benchmark uses baseline revenue delta (does NOT auto-complete on start!)
    expect(engine.startCampaignMission('m1_05_shift_target').ok).toBe(true);
    expect(engine.getSnapshot().missionState.completedMissionIds).not.toContain('m1_05_shift_target');
    // Earn >= $160 fresh farebox revenue via authoritative passenger exchanges
    for (let i = 0; i < 12; i += 1) {
      const veh = engine.getFleet()[0];
      engine.performDrivingPassengerExchange({
        vehicleId: veh.id,
        poiKind: 'rank_bay',
        routeId: 'mbare-cbd',
        stopName: 'Harare Central Rank',
        mode: 'board',
      });
      engine.performDrivingPassengerExchange({
        vehicleId: veh.id,
        poiKind: 'bus_stop',
        routeId: 'mbare-cbd',
        stopName: 'Mbare Musika Terminus',
        mode: 'alight',
      });
    }
    engine.tick(1);
    expect(engine.getSnapshot().missionState.completedMissionIds).toContain('m1_05_shift_target');
    expect(engine.verifyPassengerConservation().diff).toBe(0);

    // M1.6: 2 clean deliveries + Rep >= 44
    expect(engine.startCampaignMission('m1_06_clean_reputation').ok).toBe(true);
    engine.recordMissionDrivingEvent({ kind: 'deliver_passengers', count: 12, destinationPoiId: 'poi_mbare_stop', fareEarnedUsd: 12 });
    engine.recordMissionDrivingEvent({ kind: 'deliver_passengers', count: 12, destinationPoiId: 'poi_mbare_stop', fareEarnedUsd: 12 });
    expect(engine.getSnapshot().missionState.completedMissionIds).toContain('m1_06_clean_reputation');

    // M1.7: Beat Kuda to Machipisa — GPS guides to CBD Rank while empty, then overrides mbare-cbd trip to Highfield Machipisa once 10+ pax onboard!
    expect(engine.startCampaignMission('m1_07_kuda_duel').ok).toBe(true);
    const duelVeh = engine.getFleet()[0];
    const duelSession = new HarareDrivingSession(engine, duelVeh.id);
    expect(duelSession.getNavigationTarget().id).toBe('poi_cbd_rank');
    const cbdRank = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    duelSession.physics.x = cbdRank.x;
    duelSession.physics.z = cbdRank.z;
    duelSession.physics.speedKmh = 0;
    duelSession.physics.forwardSpeedMs = 0;
    const duelBoard = duelSession.executeNearbyInteraction();
    expect(duelBoard.ok).toBe(true);
    expect(engine.getVehicleById(duelVeh.id)!.passengersOnBoard).toBeGreaterThanOrEqual(10);
    expect(duelSession.getNavigationTarget().id).toBe('poi_highfield_stop');
    engine.recordMissionDrivingEvent({
      kind: 'reach_poi',
      poiId: 'poi_highfield_stop',
      passengersOnBoard: engine.getVehicleById(duelVeh.id)!.passengersOnBoard,
    });
    expect(engine.getSnapshot().missionState.completedMissionIds).toContain('m1_07_kuda_duel');
    duelSession.dispose();

    // M1.8: Expansion Finale (2nd route + 2nd kombi completes IMMEDIATELY even without tick -> Stage 3 Established Operator!)
    expect(engine.startCampaignMission('m1_08_second_key').ok).toBe(true);
    // Ensure liquidity for test purchase cleanly through engine API
    const loanRes = engine.takeLoan('fleet_expansion_facility');
    expect(loanRes.ok).toBe(true);
    const routeRes = engine.acquireRoute('glen-view-cbd');
    expect(routeRes.ok).toBe(true);
    const buyVehRes = engine.buyVehicle('old_hiace', 'glen-view-cbd', 'Second Wind');
    expect(buyVehRes.ok).toBe(true);

    const finalSnap = engine.getSnapshot();
    expect(finalSnap.missionState.completedMissionIds).toContain('m1_08_second_key');
    expect(finalSnap.missionSummary.chapter1Completed).toBe(8);
    expect(finalSnap.missionSummary.stage.id).toBe('established_operator');
    expect(engine.verifyPassengerConservation().diff).toBe(0);
  });

  it('persists active/completed mission state in SaveSnapshotV12 and hydrates legacy V12 saves cleanly', () => {
    const engine = new SimulationEngine({
      seed: 404,
      campaignMode: 'fresh_beta',
      operatorOriginId: 'mechanic_protege',
    });
    engine.recordMissionDrivingEvent({ kind: 'enter_driving' });
    engine.recordMissionDrivingEvent({ kind: 'board_passengers', count: 11, stopPoiId: 'poi_cbd_rank' });
    for (let i = 0; i < 50; i++) {
      engine.recordMissionDrivingEvent({ kind: 'driving_step', dtSec: 0.25, speedKmh: 42, vehicleConditionPct: 80 });
    }

    const snap = createSaveSnapshot(engine, 'slot-1');
    expect(snap.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(snap.missionState?.activeMission?.missionId).toBe('m1_01_first_fare');
    expect(snap.missionState?.activeMission?.boardedCount).toBe(11);

    const raw = serializeSnapshot(snap);
    const loaded = deserializeSnapshot(raw);
    const restored = new SimulationEngine({ seed: 404 });
    restored.restoreFromState(loaded);
    const rSnap = restored.getSnapshot();
    expect(rSnap.missionState.activeMission?.missionId).toBe('m1_01_first_fare');
    expect(rSnap.missionState.activeMission?.boardedCount).toBe(11);
    expect(rSnap.missionState.activeMission?.elapsedSec).toBeCloseTo(12.5, 2);

    // Legacy V12 save lacking missionState hydrates without errors
    const legacyObj = JSON.parse(raw) as Record<string, unknown>;
    delete legacyObj.missionState;
    const legacyLoaded = deserializeSnapshot(JSON.stringify(legacyObj));
    const legacyRestored = new SimulationEngine({ seed: 404 });
    legacyRestored.restoreFromState(legacyLoaded);
    expect(legacyRestored.getSnapshot().missionState.activeMission?.missionId).toBe('m1_01_first_fare');
  });
});
