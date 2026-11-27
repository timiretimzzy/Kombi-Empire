import { describe, expect, it } from 'vitest';
import { getChapterByNumber, HARARE_STORY_CHAPTERS } from '../../src/game/story/chapters';
import { computeCampaignConsequences } from '../../src/game/story/consequences';
import {
  evaluateEndingChoicesEligibility,
  type EmpireLegacyInput,
} from '../../src/game/story/endings';
import {
  createInitialStoryState,
  evaluateStoryProgress,
  resolveDynamicChapterBrief,
  resolveStoryDecision,
} from '../../src/game/story/storyEngine';
import {
  applyConductReputationDelta,
  evaluateDailyReputationConduct,
} from '../../src/game/simulation/reputationEngine';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';

describe('KE-BETA3 Complete 12-Chapter Campaign, Character Arcs, Earned Endings & Conduct Reputation', () => {
  it('authors all 12 chapters across Acts I–IV as playable_complete with reactive briefs & mid-chapter character events', () => {
    expect(HARARE_STORY_CHAPTERS).toHaveLength(12);
    for (let chNum = 1; chNum <= 12; chNum += 1) {
      const ch = getChapterByNumber(chNum);
      expect(ch.arcTier).toBe('playable_complete');
      expect(ch.secondaryDecision, `Ch.${chNum} must have a mid-chapter character event`).toBeDefined();
      expect(ch.decision.choices.length).toBeGreaterThanOrEqual(3);
      if (chNum >= 2) {
        expect(ch.reactiveBriefs?.length ?? 0).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('plays all 12 chapters end-to-end with persistent Act II–IV consequences, reactive callbacks & late-game story contracts', () => {
    const state = createInitialStoryState();
    const fullMetrics = (day: number) => ({
      journeysCompleted: 900,
      routesOwned: 12,
      fleetCount: 10,
      reputation: 84,
      rankLevel: 3 as const,
      operationalStructures: 5,
      mechanicCount: 2,
      staffCount: 18,
      offscreenTripsCompleted: 25,
      districtsUnlocked: 16,
      drivingContractsCompleted: 6,
      districtsDiscovered: 12,
      currentDay: day,
    });

    const primaryPicks: Record<number, string> = {
      1: 'ch1_fair_service',
      2: 'ch2_back_crew',
      3: 'ch3_pay_charter',
      4: 'ch4_preventative_audit',
      5: 'ch5_strategic_truce',
      6: 'ch6_commuter_champion',
      7: 'ch7_compliance_bid',
      8: 'ch8_fuel_wholesaler',
      9: 'ch9_fair_accord',
      10: 'ch10_hold_fares',
      11: 'ch11_cashless_pilot',
      12: 'ch12_commuter_first',
    };

    const secondaryPicks: Record<number, string> = {
      1: 'ch1_pledge_clinic',
      2: 'ch2_counter_loyalty',
      3: 'ch3_invest_tee_lift',
      4: 'act1_pick_neighborhood',
      5: 'ch5_build_elders_shelter',
      6: 'ch6_back_chipo_union',
      7: 'ch7_fund_sam_academy',
      8: 'ch8_rescue_kuda_partner',
      9: 'ch9_sign_tariro_charter',
      10: 'ch10_join_makoni_board',
      11: 'ch11_accept_gondo_seat',
      12: 'ch12_epilogue_endless_driver',
    };

    for (let chNum = 1; chNum <= 12; chNum += 1) {
      const ch = getChapterByNumber(chNum);
      // Verify reactive callbacks trigger on later chapters
      if (chNum === 10) {
        const brief = resolveDynamicChapterBrief(ch, state);
        expect(brief).toContain('Southerton Bulk Diesel Hub');
      }
      if (chNum === 9) {
        const brief = resolveDynamicChapterBrief(ch, state);
        expect(brief).toContain('saved my fleet');
      }

      const legacyInput: EmpireLegacyInput = {
        cash: 18000,
        totalDebt: 0,
        lifetimeRevenue: 48000,
        reputation: 84,
        fleetCount: 10,
        distinctArchetypesOwned: 3,
        ownedRouteCount: 12,
        unlockedDistrictCount: 16,
        discoveredDistrictCount: 12,
        drivingContractsCompleted: 6,
        operationalStructuresCount: 5,
        totalComplianceViolations: 0,
        storyState: state,
      };

      const pRes = resolveStoryDecision({
        state,
        decisionId: ch.decision.id,
        choiceId: primaryPicks[chNum],
        availableCash: 25000,
        currentDay: chNum * 8,
        legacyInput,
      });
      expect(pRes.ok, `Ch.${chNum} primary failed: ${pRes.error}`).toBe(true);

      if (ch.secondaryDecision) {
        const sRes = resolveStoryDecision({
          state,
          decisionId: ch.secondaryDecision.id,
          choiceId: secondaryPicks[chNum],
          availableCash: 25000,
          currentDay: chNum * 8 + 2,
          legacyInput,
        });
        expect(sRes.ok, `Ch.${chNum} secondary failed: ${sRes.error}`).toBe(true);
      }

      const ev = evaluateStoryProgress(state, fullMetrics(chNum * 8 + 4));
      expect(ev.chapterCompleted?.chapterNumber).toBe(chNum);
    }

    expect(state.storyCompleted).toBe(true);
    expect(state.claimedChapterIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

    // All 8 Harare characters completed their personal arcs with high standing!
    for (const rel of Object.values(state.relationships)) {
      expect(rel.score).toBeGreaterThanOrEqual(50);
    }

    // Persistent consequences across Acts I–IV compute cleanly & unlock late-game driving contracts
    const conseq = computeCampaignConsequences(state);
    expect(conseq.unlockedStoryContractIds).toContain('drv_story_tariro_clinic');
    expect(conseq.unlockedStoryContractIds).toContain('drv_story_seke_relief');
    expect(conseq.unlockedStoryContractIds).toContain('drv_story_diesel_convoy');
    expect(conseq.unlockedStoryContractIds).toContain('drv_story_tapcard_tour');
    expect(conseq.fuelCostMult).toBeLessThan(0.95);
    expect(conseq.boardingSpeedMult).toBeGreaterThan(1.1);
    expect(conseq.rivalAggressionMult).toBeLessThan(0.75);
  });

  it('enforces Earned Ending Eligibility in Chapter 12 while preventing any softlock via fallback', () => {
    const ch12 = getChapterByNumber(12);
    const harshState = createInitialStoryState();
    harshState.currentChapterNumber = 12;
    harshState.relationships.tariro.score = -10;
    harshState.relationships.big_sam.score = 0;
    harshState.relationships.tee_moyo.score = 10;
    harshState.relationships.officer_makoni.score = -5;
    harshState.relationships.chipo_dube.score = 55;

    const industrialInput: EmpireLegacyInput = {
      cash: 14000,
      totalDebt: 2000,
      lifetimeRevenue: 34000,
      reputation: 68,
      fleetCount: 8,
      distinctArchetypesOwned: 2,
      ownedRouteCount: 7,
      unlockedDistrictCount: 14,
      discoveredDistrictCount: 6,
      drivingContractsCompleted: 1,
      operationalStructuresCount: 1,
      totalComplianceViolations: 5,
      storyState: harshState,
    };

    const elig = evaluateEndingChoicesEligibility(ch12.decision.choices, industrialInput);
    // Dominant Private IS earned (fleet 8 >= 7, rev $34k >= $22k)
    expect(elig.ch12_dominant_private.eligible).toBe(true);
    expect(elig.ch12_dominant_private.viaFallback).toBe(false);
    // Commuter-First, Cooperative, Contract Specialist, Diversified are LOCKED!
    expect(elig.ch12_commuter_first.eligible).toBe(false);
    expect(elig.ch12_cooperative_empire.eligible).toBe(false);
    expect(elig.ch12_contract_specialist.eligible).toBe(false);
    expect(elig.ch12_diversified_company.eligible).toBe(false);

    // Attempting to pick an unearned ending is honestly rejected!
    const blocked = resolveStoryDecision({
      state: harshState,
      decisionId: ch12.decision.id,
      choiceId: 'ch12_commuter_first',
      availableCash: 14000,
      currentDay: 120,
      legacyInput: industrialInput,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('Ending not yet earned');

    // Struggling player edge case: even if zero specialized gates are met, fallback guarantees zero softlock
    const weakInput: EmpireLegacyInput = {
      ...industrialInput,
      fleetCount: 3,
      lifetimeRevenue: 9000,
      reputation: 58,
    };
    const weakElig = evaluateEndingChoicesEligibility(ch12.decision.choices, weakInput);
    const unlockedCount = Object.values(weakElig).filter((e) => e.eligible).length;
    expect(unlockedCount).toBe(1);
    expect(Object.values(weakElig).some((e) => e.viaFallback)).toBe(true);
  });

  it('prevents reputation saturation at 100 while avoiding arbitrary passive decay on clean fleets', () => {
    // 1. Ordinary passenger journeys alone cannot push reputation past ~83 even after 5,000 pax
    let rep = 55;
    for (let i = 0; i < 400; i += 1) {
      rep = applyConductReputationDelta(rep, 15 * 0.022, 'passenger_journey');
    }
    expect(rep).toBeGreaterThanOrEqual(78);
    expect(rep).toBeLessThan(88);

    // 2. Clean, compliant, fairly priced fleet suffers ZERO passive decay and holds strong standing
    const cleanDay = evaluateDailyReputationConduct({
      currentReputation: 84,
      avgFleetConditionPct: 86,
      avgStaffFatigue: 45,
      avgFareRatio: 1.0,
      activeVehicleDefectCount: 0,
      impoundedVehicleCount: 0,
      detainedDriverCount: 0,
      passengersCompletedToday: 40,
      passengersAbandonedToday: 1,
      dailyReputationPolish: 0.3,
      missedLoanInstallmentsToday: 0,
    });
    expect(cleanDay.netDelta).toBeGreaterThanOrEqual(0);
    expect(cleanDay.conductTier).toBe('Flagship Standard');

    // 3. Negligent high-rep operator (worn vans, high fares, defects) loses trust noticeably
    const sloppyDay = evaluateDailyReputationConduct({
      currentReputation: 88,
      avgFleetConditionPct: 50,
      avgStaffFatigue: 84,
      avgFareRatio: 1.3,
      activeVehicleDefectCount: 2,
      impoundedVehicleCount: 0,
      detainedDriverCount: 0,
      passengersCompletedToday: 25,
      passengersAbandonedToday: 14,
      dailyReputationPolish: 0,
      missedLoanInstallmentsToday: 1,
    });
    expect(sloppyDay.netDelta).toBeLessThan(-3);
    expect(sloppyDay.conductTier).toBe('At Risk');
    expect(sloppyDay.factors.length).toBeGreaterThanOrEqual(4);
  });

  it('surfaces late-game story driving contracts in HarareDrivingSession once story flags are earned', () => {
    const engine = new SimulationEngine({
      seed: 777,
      campaignMode: 'fresh_beta',
      companyName: 'Harare Flagship',
      operatorOriginId: 'rank_protege',
    });
    const st = engine.getStoryState();
    st.flags.push('ch6_seke_relief_charter', 'ch10_relief_hero', 'ch11_modern_pioneer');
    const snap = engine.getSnapshot();
    snap.storyState.flags.push('ch6_seke_relief_charter', 'ch10_relief_hero', 'ch11_modern_pioneer');
    engine.restoreFromState(snap);

    const driving = new HarareDrivingSession(engine, engine.getFleet()[0].id);
    const ids = driving.getAvailableMissions().map((m) => m.id);
    expect(ids).toContain('drv_story_seke_relief');
    expect(ids).toContain('drv_story_diesel_convoy');
    expect(ids).toContain('drv_story_tapcard_tour');
    driving.dispose();
  });
});
