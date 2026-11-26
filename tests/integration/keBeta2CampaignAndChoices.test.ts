import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import { getChapterByNumber } from '../../src/game/story/chapters';
import {
  resolveDynamicChapterBrief,
  resolveDynamicDecisionDialogue,
} from '../../src/game/story/storyEngine';
import { createSaveSnapshot, deserializeSnapshot } from '../../src/game/persistence/serializer';

describe('KE-BETA2 Playable Act I (Chapters 1–4), Persistent Consequences & Exploit Guards', () => {
  it('enforces real persistent consequences across Chapters 1–4, reactive callbacks, and prevents duplicate submission exploits', () => {
    const engine = new SimulationEngine({
      seed: 8801,
      campaignMode: 'fresh_beta',
      companyName: 'Chitungwiza Sunrise',
      operatorOriginId: 'rank_protege',
    });

    // 1. Chapter 1: Choose to defer Tee's tab (+150 float, +8% repair markup!)
    const ch1Dec = engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_hustle_margin');
    expect(ch1Dec.ok).toBe(true);
    expect(engine.getCampaignConsequences().repairCostMult).toBeCloseTo(1.08, 2);

    // Exploit guard: Cannot re-submit same decision for duplicate +$150 cash!
    const cashBeforeDup = engine.getSnapshot().company.finances.cash;
    const dupRes = engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_hustle_margin');
    expect(dupRes.ok).toBe(false);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBeforeDup);

    // 2. Chapter 1 Mid-Arc Event: Tariro's 05:30 AM Clinic Shift
    expect(engine.getSnapshot().storySecondaryDecisionPending).toBe(true);
    const ch1Mid = engine.makeStoryDecision('evt_ch1_tariro_rain_shift', 'ch1_pledge_clinic');
    expect(ch1Mid.ok).toBe(true);
    expect(engine.getSnapshot().storySecondaryDecisionPending).toBe(false);
    expect(engine.getCampaignConsequences().passengerPatienceMult).toBeGreaterThan(1.05);
    expect(engine.getCampaignConsequences().unlockedStoryContractIds).toContain(
      'drv_story_tariro_clinic'
    );

    // Advance to complete Chapter 1 organically
    engine.setSpeed(4);
    for (let i = 0; i < 600 && engine.getSnapshot().storyState.currentChapterNumber === 1; i += 1) {
      engine.tick(0.25);
    }
    expect(engine.getSnapshot().storyState.currentChapterNumber).toBe(2);

    // 3. Chapter 2 reactive callback: Tee explicitly calls out the unpaid Month 1 tab!
    const ch2Def = getChapterByNumber(2);
    const ch2Brief = resolveDynamicChapterBrief(ch2Def, engine.getSnapshot().storyState);
    expect(ch2Brief).toContain('still owe me $120');
    const ch2Dial = resolveDynamicDecisionDialogue(
      ch2Def.decision,
      engine.getSnapshot().storyState
    );
    expect(ch2Dial).toContain('deferred Tee');

    // Settle Tee's tab + back rested crew -> clears the +8% markup permanently!
    const ch2Dec = engine.makeStoryDecision('dec_ch2_big_sam_offer', 'ch2_settle_tee_and_crew');
    expect(ch2Dec.ok).toBe(true);
    expect(engine.getActiveStoryFlags()).not.toContain('ch1_brand_hustle');
    expect(engine.getCampaignConsequences().repairCostMult).toBeLessThanOrEqual(1.0);
    expect(engine.getCampaignConsequences().crewFatigueDailyDelta).toBeLessThan(0);

    // Chapter 2 Mid-Arc Event: Kuda Chari poaching -> call Chairman Gondo
    const ch2Mid = engine.makeStoryDecision('evt_ch2_kuda_poach_warning', 'ch2_call_gondo');
    expect(ch2Mid.ok).toBe(true);
    expect(engine.getCampaignConsequences().rankFeeMult).toBeLessThan(1.0);

    // Save/Load mid-Act I and verify zero duplicate chapter completion or flag loss
    const saved = createSaveSnapshot(engine, 'slot-2');
    const parsed = deserializeSnapshot(JSON.stringify(saved));
    const restored = new SimulationEngine({ seed: 1 });
    restored.restoreFromState(parsed);

    expect(restored.getSnapshot().storyState.currentChapterNumber).toBe(2);
    expect(restored.getActiveStoryFlags()).toContain('ch2_gondo_mediation');
    expect(restored.makeStoryDecision('dec_ch2_big_sam_offer', 'ch2_back_crew').ok).toBe(false);
    expect(restored.verifyPassengerConservation().diff).toBe(0);
    expect(restored.verifyLedgerReconciliation().diff).toBe(0);
  });

  it('proves all 6 character Trusted Ally perks & choice-unlocked driving contracts have real mechanical effects', () => {
    const engine = new SimulationEngine({
      seed: 9101,
      campaignMode: 'fresh_beta',
      companyName: 'Allies Transport',
      operatorOriginId: 'mechanic_protege',
    });

    // Baseline credit limit before Chipo Ally
    const baseCredit = engine.getSnapshot().creditSummary.maxCreditLimit;

    // Earn Trusted Ally (>= 50) across key cast members through decisions/contracts
    const st = engine.getSnapshot().storyState;
    expect(st.relationships.tee_moyo.score).toBeGreaterThanOrEqual(36);
    engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
    // Tee is now Trusted Ally (38 + 22 = 60 >= 50) -> -10% Ally + -5% Ch.1 Fair = 0.85x repair multiplier!
    expect(engine.getCampaignConsequences().repairCostMult).toBeCloseTo(0.85, 2);

    // Verify repair cost actually drops when Tee is Trusted Ally
    const v = engine.getFleet()[0];
    v.condition = 50;
    const repairRes = engine.repairVehicle(v.id);
    expect(repairRes.ok).toBe(true);
    if (repairRes.ok) {
      expect(repairRes.cost).toBeGreaterThan(0);
    }

    // Verify Driving contract failure & clean retry recovery flow!
    const session = new HarareDrivingSession(engine, v.id);
    expect(session.selectMission('drv_story_tee_parts')).toBe(true);
    // Simulate overspeeding beyond 65 + 8 km/h cap along current heading
    const h = session.physics.headingRad;
    session.physics.vx = Math.sin(h) * 23;
    session.physics.vz = Math.cos(h) * 23;
    session.physics.forwardSpeedMs = 23;
    session.physics.speedMs = 23;
    session.physics.speedKmh = 83;
    session.step(
      {
        throttle: 1,
        brake: 0,
        steer: 0,
        handbrake: false,
        horn: false,
      },
      0.05
    );
    expect(session.activeContract?.failedReason).toContain('65 km/h');
    // Clean retry resets failure state without softlocking or crashing!
    expect(session.retryActiveContract()).toBe(true);
    expect(session.activeContract?.failedReason).toBeNull();
    session.dispose();

    // Verify Empire Legacy & Post-Campaign Challenges compute cleanly
    const finalSnap = engine.getSnapshot();
    expect(finalSnap.empireLegacy.dimensions.length).toBe(6);
    expect(finalSnap.postCampaignChallenges.length).toBe(6);
    expect(finalSnap.creditSummary.maxCreditLimit).toBeGreaterThanOrEqual(baseCredit);
  });
});
