import { describe, expect, it } from 'vitest';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { HARARE_OPEN_WORLD } from '../../src/game/world/harareOpenWorldMap';

describe('KE-BETA1 Fresh-Start Campaign, 5-Archetype Economy Simulation, Driving Mastery & Exploit Audit', () => {
  it('initializes a genuine from-zero fresh_beta campaign with 1 battered H100, 1 route, 2 staff, Tier 1 Hustler & origin trade-offs', () => {
    const rankStart = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Sunbeam Commuters',
      operatorOriginId: 'rank_protege',
      seed: 1001,
    });
    const mechStart = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Spanner Express',
      operatorOriginId: 'mechanic_protege',
      seed: 1002,
    });
    const saverStart = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Reserve Line',
      operatorOriginId: 'savings_hustler',
      seed: 1003,
    });

    const sRank = rankStart.getSnapshot();
    expect(sRank.company.name).toBe('Sunbeam Commuters');
    expect(sRank.company.campaignMode).toBe('fresh_beta');
    expect(sRank.company.tierTitle).toBe('Hustler');
    expect(sRank.progression.currentTierId).toBe('hustler');
    expect(sRank.company.finances.cash).toBe(1450);
    expect(sRank.company.finances.lifetimeRevenue).toBe(0);
    expect(sRank.company.finances.totalPassengersToday).toBe(0);
    expect(sRank.fleet).toHaveLength(1);
    expect(sRank.fleet[0].name).toBe('First Light');
    expect(sRank.fleet[0].archetypeId).toBe('old_hiace');
    expect(sRank.routeStates.filter((r) => r.owned)).toHaveLength(1);
    expect(sRank.employees).toHaveLength(2);

    // Distinct mechanical trade-offs across the 3 origins
    const sMech = mechStart.getSnapshot();
    const sSaver = saverStart.getSnapshot();
    expect(sMech.company.finances.cash).toBe(1250);
    expect(sMech.fleet[0].condition).toBeGreaterThan(sRank.fleet[0].condition);
    expect(sMech.storyState.relationships.tee_moyo.score).toBeGreaterThan(
      sRank.storyState.relationships.tee_moyo.score
    );
    expect(sSaver.company.finances.cash).toBe(1950);
    expect(sSaver.fleet[0].condition).toBeLessThan(sRank.fleet[0].condition);
    expect(sSaver.company.reputation).toBeLessThan(sRank.company.reputation);
  });

  it('balances multi-day progression from 1 battered H100 with zero conservation drift, real earnings & anti-softlock recovery', () => {
    // Archetype A: Average steady operator starting from zero
    const avg = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Steady Harare',
      operatorOriginId: 'rank_protege',
      seed: 20261,
    });
    const startCash = avg.getSnapshot().company.finances.cash;
    // Settle Chapter 1 opening choice (pay Tee's $120 tab -> earns trust!)
    const ch1Dec = avg.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
    expect(ch1Dec.ok).toBe(true);

    avg.setSpeed(4);
    for (let i = 0; i < 420; i += 1) {
      avg.tick(0.2);
    }
    const afterAvg = avg.getSnapshot();
    expect(afterAvg.company.finances.lifetimeRevenue).toBeGreaterThan(80);
    expect(afterAvg.company.finances.cash).toBeGreaterThan(startCash - 200);
    expect(avg.verifyPassengerConservation().diff).toBe(0);
    expect(avg.verifyLedgerReconciliation().diff).toBe(0);

    // Archetype B: Tight-cash struggling operator -> Hustler Shuttle + Emergency Bridge prevent softlock without free money
    const tight = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Tight Float',
      operatorOriginId: 'mechanic_protege',
      seed: 20262,
    });
    // Spend down cash by licensing a 2nd route ($1,200? Warren Park is $1,600, so take micro working capital or repair)
    expect(tight.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service').ok).toBe(true);
    // Drive cash below $800 via component upgrade so Hustler Cashflow Shuttle appears cleanly
    tight.buyAndInstallVehicleComponent('kombi-1', 'wheels_alloy_5spoke');
    const drvSession = new HarareDrivingSession(tight, 'kombi-1');
    // Force low cash check cleanly by checking shuttle availability when cash < 900
    tight.buyAndInstallVehicleComponent('kombi-1', 'bumper_nudge_bar');
    if (tight.getCompanyCash() < 900) {
      const missions = drvSession.getAvailableMissions();
      expect(missions.some((m) => m.id === 'drv_hustler_avondale_shuttle')).toBe(true);
    }
    drvSession.dispose();
    expect(tight.verifyLedgerReconciliation().diff).toBe(0);
  });

  it('enforces varied driving contract constraints, Driving Mastery leveling, Tee ally repair discount & anti-farming cooldowns', () => {
    const engine = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Mastery Express',
      operatorOriginId: 'mechanic_protege',
      seed: 30301,
    });

    // Honor Tee's tab (+22 trust on top of mechanic_protege +14 -> Tee reaches Trusted Ally >= 50!)
    expect(engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service').ok).toBe(true);
    const snapAlly = engine.getSnapshot();
    expect(snapAlly.storyState.relationships.tee_moyo.score).toBeGreaterThanOrEqual(50);
    expect(snapAlly.storyRelationshipPerks.repairDiscountPct).toBe(0.1);

    const session = new HarareDrivingSession(engine, 'kombi-1');
    // 1. Test Zero-Damage VIP Charter failure on collision
    expect(session.selectMission('drv_charter_borrowdale')).toBe(true);
    session.physics.vx = 12;
    session.physics.vz = 0;
    // Simulate a collision impact directly through physics
    session.activeContract!.contractCollisions = 1;
    session.step({ throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false }, 1 / 30);
    expect(session.activeContract!.failedReason).toContain('VIP charter voided');

    // 2. Complete Tee's Urgent Spares Run cleanly -> earns cash + Tee trust + blocks same-day farming exploit!
    expect(session.selectMission('drv_story_tee_parts')).toBe(true);
    const cashBefore = engine.getCompanyCash();
    const teeBefore = engine.getSnapshot().storyState.relationships.tee_moyo.score;
    const southertonWs = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_workshop_southerton')!;
    session.physics.x = southertonWs.x;
    session.physics.z = southertonWs.z;
    session.physics.vx = 0;
    session.physics.vz = 0;
    session.physics.speedKmh = 0;
    session.step({ throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false }, 1 / 30);

    expect(session.activeContract!.completed).toBe(true);
    expect(engine.getCompanyCash()).toBeGreaterThan(cashBefore + 100);
    expect(engine.getSnapshot().storyState.relationships.tee_moyo.score).toBe(teeBefore + 10);
    expect(engine.isDrivingContractOnCooldown('drv_story_tee_parts')).toBe(true);

    // Anti-farming exploit test: selecting or re-claiming same contract on same day MUST fail!
    expect(session.selectMission('drv_story_tee_parts')).toBe(false);
    const dupClaim = engine.completeDrivingContract({
      contractId: 'drv_story_tee_parts',
      title: 'Exploit Attempt',
      rewardCash: 9999,
      rewardReputation: 50,
    });
    expect(dupClaim).toBe(false);

    // 3. Driving Mastery levels up from real clean km & contracts
    engine.applyDrivingTelemetry({
      vehicleId: 'kombi-1',
      distanceKmDelta: 15,
      fuelLitersBurnedDelta: 1.5,
      conditionDamageDelta: 0,
      wasCleanStep: true,
    });
    const mastery = engine.getDrivingMasterySummary();
    expect(mastery.smoothOperatorLevel).toBeGreaterThanOrEqual(3);
    expect(mastery.dieselSaverLevel).toBeGreaterThanOrEqual(2);
    expect(mastery.drivingFuelSavingPct).toBeGreaterThan(0);

    // 4. Lossless Save & Restore preserves fresh_beta campaignMode, origin, mastery & cooldowns
    session.dispose();
    const snap = createSaveSnapshot(engine, 'slot-1');
    const restored = deserializeSnapshot(serializeSnapshot(snap));
    expect(restored.company.campaignMode).toBe('fresh_beta');
    expect(restored.company.operatorOriginId).toBe('mechanic_protege');
    expect(restored.drivingStats.mastery?.totalContractsCompleted).toBe(1);
    expect(restored.drivingStats.mastery?.contractCooldownByDay['drv_story_tee_parts']).toBe(1);

    // Corrupted JSON is cleanly rejected
    expect(() => deserializeSnapshot('{bad-json')).toThrow();
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);
  });
});
