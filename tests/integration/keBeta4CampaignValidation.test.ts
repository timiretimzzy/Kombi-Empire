import { describe, expect, it } from 'vitest';
import { getChapterByNumber, HARARE_STORY_CHAPTERS } from '../../src/game/story/chapters';
import { HARARE_STORY_CAST } from '../../src/game/story/characters';
import { computeCampaignConsequences } from '../../src/game/story/consequences';
import {
  evaluateEmpireLegacy,
  evaluateEndingChoicesEligibility,
  evaluatePostCampaignChallenges,
  type EmpireLegacyInput,
} from '../../src/game/story/endings';
import {
  createInitialStoryState,
  evaluateStoryProgress,
  getAvailableChoicesForDecision,
  resolveDynamicChapterBrief,
  resolveDynamicDecisionDialogue,
  resolveStoryDecision,
} from '../../src/game/story/storyEngine';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { createSaveSnapshot, deserializeSnapshot, SAVE_SCHEMA_VERSION } from '../../src/game/persistence/serializer';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';

interface PlaythroughArchetype {
  id: string;
  label: string;
  primaryPicks: Record<number, string>;
  secondaryPicks: Record<number, string>;
  legacyOverrides: Partial<EmpireLegacyInput>;
  expectedUnlockedContracts: string[];
  expectedEndingId: string;
  expectedPhilosophy: string;
  assertSpecific?: (state: ReturnType<typeof createInitialStoryState>, conseq: ReturnType<typeof computeCampaignConsequences>) => void;
}

const ARCHETYPES: PlaythroughArchetype[] = [
  {
    id: 'community_first',
    label: 'Community-First Playthrough',
    primaryPicks: {
      1: 'ch1_fair_service',
      2: 'ch2_back_crew',
      3: 'ch3_community_pact',
      4: 'ch4_preventative_audit',
      5: 'ch5_strategic_truce',
      6: 'ch6_commuter_champion',
      7: 'ch7_community_feeder_bid',
      8: 'ch8_inhouse_academy',
      9: 'ch9_commuter_ombudsman',
      10: 'ch10_hold_fares',
      11: 'ch11_cashless_pilot',
      12: 'ch12_commuter_first',
    },
    secondaryPicks: {
      1: 'ch1_pledge_clinic',
      2: 'ch2_counter_loyalty',
      3: 'ch3_invest_tee_lift',
      4: 'act1_pick_neighborhood',
      5: 'ch5_build_elders_shelter',
      6: 'ch6_launch_seke_relief',
      7: 'ch7_fund_sam_academy',
      8: 'ch8_rescue_kuda_partner',
      9: 'ch9_sign_tariro_charter',
      10: 'ch10_join_makoni_board',
      11: 'ch11_open_rotating_council',
      12: 'ch12_epilogue_endless_driver',
    },
    legacyOverrides: { reputation: 86, fleetCount: 9, totalComplianceViolations: 0, lifetimeRevenue: 44000 },
    expectedUnlockedContracts: [
      'drv_story_tariro_clinic',
      'drv_story_makoni_audit',
      'drv_story_seke_relief',
      'drv_story_diesel_convoy',
      'drv_story_tapcard_tour',
    ],
    expectedEndingId: 'ch12_commuter_first',
    expectedPhilosophy: 'commuter_champion',
    assertSpecific: (state, conseq) => {
      expect(state.relationships.tariro.score).toBeGreaterThanOrEqual(80);
      expect(state.relationships.mai_rudo.score).toBeGreaterThanOrEqual(80);
      expect(conseq.passengerPatienceMult).toBeGreaterThanOrEqual(1.3);
      expect(conseq.routeDemandBonusPct).toBeGreaterThanOrEqual(0.2);
    },
  },
  {
    id: 'commercially_aggressive',
    label: 'Commercially Aggressive Playthrough',
    primaryPicks: {
      1: 'ch1_hustle_margin',
      2: 'ch2_push_targets',
      3: 'ch3_independent_rival',
      4: 'ch4_lean_survival',
      5: 'ch5_outcompete_kuda',
      6: 'ch6_fleet_industrialist',
      7: 'ch7_rapid_capacity_bid',
      8: 'ch8_fuel_wholesaler',
      9: 'ch9_open_competition',
      10: 'ch10_premium_express',
      11: 'ch11_quantum_fleet_grant',
      12: 'ch12_dominant_private',
    },
    secondaryPicks: {
      1: 'ch1_peak_only',
      2: 'ch2_informal_truce',
      3: 'ch3_keep_arms_length',
      4: 'act1_pick_commercial',
      5: 'ch5_build_express_lanes',
      6: 'ch6_take_syndicate_rebate',
      7: 'ch7_night_shift_expansion',
      8: 'ch8_buyout_kuda_bays',
      9: 'ch9_flexible_dispatch_pledge',
      10: 'ch10_keep_ops_independent',
      11: 'ch11_accept_gondo_seat',
      12: 'ch12_epilogue_endless_tycoon',
    },
    legacyOverrides: { reputation: 72, fleetCount: 10, lifetimeRevenue: 58000, totalComplianceViolations: 4 },
    expectedUnlockedContracts: ['drv_story_kuda_duel'],
    expectedEndingId: 'ch12_dominant_private',
    expectedPhilosophy: 'fleet_industrialist',
    assertSpecific: (state, conseq) => {
      // Tee's unpaid tab from Ch.1 stays active if never settled in Ch.2!
      expect(state.flags).toContain('ch1_brand_hustle');
      expect(conseq.fuelCostMult).toBeLessThan(0.9);
      expect(state.relationships.tariro.score).toBeLessThan(30);
    },
  },
  {
    id: 'independent_operator',
    label: 'Independent Operator Playthrough (with Ch.2 Tee Tab Settlement)',
    primaryPicks: {
      1: 'ch1_hustle_margin',
      2: 'ch2_settle_tee_and_crew', // Conditional choice unlocked by ch1_brand_hustle, clears ch1_brand_hustle!
      3: 'ch3_independent_rival',
      4: 'ch4_bank_covenant',
      5: 'ch5_outcompete_kuda',
      6: 'ch6_crew_cooperative',
      7: 'ch7_community_feeder_bid',
      8: 'ch8_inhouse_academy',
      9: 'ch9_open_competition',
      10: 'ch10_rationed_corridor_pool',
      11: 'ch11_cooperative_dispatch_app',
      12: 'ch12_cooperative_empire',
    },
    secondaryPicks: {
      1: 'ch1_pledge_clinic',
      2: 'ch2_counter_loyalty',
      3: 'ch3_invest_tee_lift',
      4: 'act1_pick_road_captain',
      5: 'ch5_build_elders_shelter',
      6: 'ch6_back_chipo_union',
      7: 'ch7_fund_sam_academy',
      8: 'ch8_decline_kuda_market',
      9: 'ch9_sign_tariro_charter',
      10: 'ch10_keep_ops_independent',
      11: 'ch11_open_rotating_council',
      12: 'ch12_epilogue_endless_driver',
    },
    legacyOverrides: { reputation: 80, fleetCount: 8, lifetimeRevenue: 39000 },
    expectedUnlockedContracts: [
      'drv_story_tariro_clinic',
      'drv_story_kuda_duel',
      'drv_story_seke_relief',
      'drv_story_diesel_convoy',
    ],
    expectedEndingId: 'ch12_cooperative_empire',
    expectedPhilosophy: 'crew_cooperative',
    assertSpecific: (state, conseq) => {
      // Settling Tee's tab in Ch.2 MUST clear ch1_brand_hustle permanently — zero contradiction!
      expect(state.flags).not.toContain('ch1_brand_hustle');
      expect(conseq.activeTags.some((t) => t.id === 'ch1_brand_hustle')).toBe(false);
      expect(state.relationships.tee_moyo.score).toBeGreaterThanOrEqual(60);
      expect(state.relationships.big_sam.score).toBeGreaterThanOrEqual(60);
    },
  },
  {
    id: 'hcoa_aligned',
    label: 'HCOA-Aligned Playthrough',
    primaryPicks: {
      1: 'ch1_sacco_split',
      2: 'ch2_back_crew',
      3: 'ch3_pay_charter',
      4: 'ch4_bank_covenant',
      5: 'ch5_route_swap_mediation',
      6: 'ch6_fleet_industrialist',
      7: 'ch7_compliance_bid',
      8: 'ch8_mixed_service_hub',
      9: 'ch9_fair_accord',
      10: 'ch10_rationed_corridor_pool',
      11: 'ch11_quantum_fleet_grant',
      12: 'ch12_diversified_company',
    },
    secondaryPicks: {
      1: 'ch1_peak_only',
      2: 'ch2_call_gondo',
      3: 'ch3_chipo_tee_lease',
      4: 'act1_pick_commercial',
      5: 'ch5_build_express_lanes',
      6: 'ch6_back_chipo_union',
      7: 'ch7_fund_sam_academy',
      8: 'ch8_buyout_kuda_bays',
      9: 'ch9_flexible_dispatch_pledge',
      10: 'ch10_join_makoni_board',
      11: 'ch11_accept_gondo_seat',
      12: 'ch12_epilogue_endless_tycoon',
    },
    legacyOverrides: { reputation: 79, fleetCount: 8, operationalStructuresCount: 4, lifetimeRevenue: 46000 },
    expectedUnlockedContracts: ['drv_story_hcoa_escort', 'drv_story_seke_relief', 'drv_story_diesel_convoy'],
    expectedEndingId: 'ch12_diversified_company',
    expectedPhilosophy: 'diversified_empire',
    assertSpecific: (state, conseq) => {
      expect(state.relationships.chairman_gondo.score).toBeGreaterThanOrEqual(80);
      expect(conseq.rankFeeMult).toBeLessThanOrEqual(0.76);
      expect(conseq.rivalAggressionMult).toBeLessThanOrEqual(0.65);
    },
  },
  {
    id: 'financially_conservative',
    label: 'Financially Conservative Playthrough',
    primaryPicks: {
      1: 'ch1_sacco_split',
      2: 'ch2_back_crew',
      3: 'ch3_community_pact',
      4: 'ch4_bank_covenant',
      5: 'ch5_strategic_truce',
      6: 'ch6_fleet_industrialist',
      7: 'ch7_compliance_bid',
      8: 'ch8_mixed_service_hub',
      9: 'ch9_fair_accord',
      10: 'ch10_rationed_corridor_pool',
      11: 'ch11_quantum_fleet_grant',
      12: 'ch12_diversified_company',
    },
    secondaryPicks: {
      1: 'ch1_peak_only',
      2: 'ch2_informal_truce',
      3: 'ch3_chipo_tee_lease',
      4: 'act1_pick_commercial',
      5: 'ch5_build_elders_shelter',
      6: 'ch6_back_chipo_union',
      7: 'ch7_fund_sam_academy',
      8: 'ch8_decline_kuda_market',
      9: 'ch9_sign_tariro_charter',
      10: 'ch10_keep_ops_independent',
      11: 'ch11_open_rotating_council',
      12: 'ch12_epilogue_endless_tycoon',
    },
    legacyOverrides: { cash: 24000, totalDebt: 0, reputation: 80, fleetCount: 8, operationalStructuresCount: 4, lifetimeRevenue: 45000 },
    expectedUnlockedContracts: ['drv_story_seke_relief', 'drv_story_diesel_convoy'],
    expectedEndingId: 'ch12_diversified_company',
    expectedPhilosophy: 'diversified_empire',
    assertSpecific: (state, conseq) => {
      expect(conseq.creditScoreBonus).toBeGreaterThanOrEqual(130);
      expect(state.relationships.chipo_dube.score).toBeGreaterThanOrEqual(80);
    },
  },
  {
    id: 'financially_reckless',
    label: 'Financially Reckless / Short-Term Cash-Grab Playthrough (Fallback Anti-Softlock)',
    primaryPicks: {
      1: 'ch1_hustle_margin',
      2: 'ch2_push_targets',
      3: 'ch3_independent_rival',
      4: 'ch4_lean_survival',
      5: 'ch5_outcompete_kuda',
      6: 'ch6_fleet_industrialist',
      7: 'ch7_rapid_capacity_bid',
      8: 'ch8_fuel_wholesaler',
      9: 'ch9_open_competition',
      10: 'ch10_premium_express',
      11: 'ch11_quantum_fleet_grant',
      12: 'ch12_dominant_private', // Earned via fallback even with weak balance sheet!
    },
    secondaryPicks: {
      1: 'ch1_peak_only',
      2: 'ch2_informal_truce',
      3: 'ch3_keep_arms_length',
      4: 'act1_pick_commercial',
      5: 'ch5_build_express_lanes',
      6: 'ch6_take_syndicate_rebate',
      7: 'ch7_night_shift_expansion',
      8: 'ch8_decline_kuda_market',
      9: 'ch9_flexible_dispatch_pledge',
      10: 'ch10_keep_ops_independent',
      11: 'ch11_open_rotating_council',
      12: 'ch12_epilogue_endless_tycoon',
    },
    // Low revenue, high debt, high violations, poor ally standing -> tests non-softlock fallback
    legacyOverrides: {
      cash: 850,
      totalDebt: 9500,
      reputation: 58,
      fleetCount: 4,
      lifetimeRevenue: 11000,
      operationalStructuresCount: 1,
      totalComplianceViolations: 6,
      drivingContractsCompleted: 0,
    },
    expectedUnlockedContracts: ['drv_story_kuda_duel'],
    expectedEndingId: 'ch12_dominant_private',
    expectedPhilosophy: 'fleet_industrialist',
    assertSpecific: (state, conseq) => {
      // Negative/risk flags persist honestly
      expect(state.flags).toContain('ch6_private_syndicate_cash');
      expect(state.flags).toContain('ch10_express_margin');
      expect(conseq.crewFatigueDailyDelta).toBeGreaterThan(0);
    },
  },
  {
    id: 'safety_compliance',
    label: 'Safety & Compliance-Focused Playthrough',
    primaryPicks: {
      1: 'ch1_fair_service',
      2: 'ch2_back_crew',
      3: 'ch3_pay_charter',
      4: 'ch4_preventative_audit',
      5: 'ch5_route_swap_mediation',
      6: 'ch6_commuter_champion',
      7: 'ch7_compliance_bid',
      8: 'ch8_inhouse_academy',
      9: 'ch9_commuter_ombudsman',
      10: 'ch10_hold_fares',
      11: 'ch11_cashless_pilot',
      12: 'ch12_contract_specialist',
    },
    secondaryPicks: {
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
    },
    legacyOverrides: {
      reputation: 88,
      fleetCount: 9,
      totalComplianceViolations: 0,
      drivingContractsCompleted: 5,
      lifetimeRevenue: 48000,
    },
    expectedUnlockedContracts: [
      'drv_story_tariro_clinic',
      'drv_story_hcoa_escort',
      'drv_story_makoni_audit',
      'drv_story_seke_relief',
      'drv_story_diesel_convoy',
      'drv_story_tapcard_tour',
    ],
    expectedEndingId: 'ch12_contract_specialist',
    expectedPhilosophy: 'contract_specialist',
    assertSpecific: (state, conseq) => {
      expect(conseq.complianceShieldActive).toBe(true);
      expect(state.relationships.officer_makoni.score).toBeGreaterThanOrEqual(80);
    },
  },
  {
    id: 'driving_focused',
    label: 'Driving-Focused Road Captain Playthrough',
    primaryPicks: {
      1: 'ch1_fair_service',
      2: 'ch2_back_crew',
      3: 'ch3_independent_rival',
      4: 'ch4_preventative_audit',
      5: 'ch5_strategic_truce',
      6: 'ch6_crew_cooperative',
      7: 'ch7_compliance_bid',
      8: 'ch8_inhouse_academy',
      9: 'ch9_fair_accord',
      10: 'ch10_hold_fares',
      11: 'ch11_cashless_pilot',
      12: 'ch12_contract_specialist',
    },
    secondaryPicks: {
      1: 'ch1_pledge_clinic',
      2: 'ch2_counter_loyalty',
      3: 'ch3_invest_tee_lift',
      4: 'act1_pick_road_captain',
      5: 'ch5_build_express_lanes',
      6: 'ch6_launch_seke_relief',
      7: 'ch7_fund_sam_academy',
      8: 'ch8_rescue_kuda_partner',
      9: 'ch9_sign_tariro_charter',
      10: 'ch10_join_makoni_board',
      11: 'ch11_open_rotating_council',
      12: 'ch12_epilogue_endless_driver',
    },
    legacyOverrides: {
      reputation: 84,
      fleetCount: 8,
      discoveredDistrictCount: 16,
      drivingContractsCompleted: 10,
      totalComplianceViolations: 0,
      lifetimeRevenue: 43000,
    },
    expectedUnlockedContracts: [
      'drv_story_tariro_clinic',
      'drv_story_kuda_duel',
      'drv_story_makoni_audit',
      'drv_story_seke_relief',
      'drv_story_diesel_convoy',
      'drv_story_tapcard_tour',
    ],
    expectedEndingId: 'ch12_contract_specialist',
    expectedPhilosophy: 'contract_specialist',
    assertSpecific: (state, conseq) => {
      expect(state.flags).toContain('act1_road_captain');
      expect(state.flags).toContain('epilogue_road_spirit');
      expect(conseq.unlockedStoryContractIds.length).toBeGreaterThanOrEqual(6);
    },
  },
];

describe('KE-BETA4 Exhaustive Campaign Branch, Continuity & Save-Boundary Validation', () => {
  it('verifies structural integrity of all 12 chapters, 24 decisions, speakers, choices & flags', () => {
    const validCastIds = new Set(HARARE_STORY_CAST.map((c) => c.id));
    const seenDecisionIds = new Set<string>();
    const seenChoiceIds = new Set<string>();
    const seenObjectiveIds = new Set<string>();
    const allSetFlags = new Set<string>();

    expect(HARARE_STORY_CHAPTERS).toHaveLength(12);

    for (const ch of HARARE_STORY_CHAPTERS) {
      expect(validCastIds.has(ch.leadSpeakerId)).toBe(true);
      expect(ch.arcTier).toBe('playable_complete');
      expect(ch.objectives.length).toBeGreaterThanOrEqual(2);
      for (const obj of ch.objectives) {
        expect(seenObjectiveIds.has(obj.id), `Duplicate objective ${obj.id}`).toBe(false);
        seenObjectiveIds.add(obj.id);
      }

      const decisions = [ch.decision, ...(ch.secondaryDecision ? [ch.secondaryDecision] : [])];
      expect(decisions.length).toBe(2);

      for (const dec of decisions) {
        expect(seenDecisionIds.has(dec.id), `Duplicate decision ${dec.id}`).toBe(false);
        seenDecisionIds.add(dec.id);
        expect(validCastIds.has(dec.speakerId)).toBe(true);
        expect(dec.chapterNumber).toBe(ch.chapterNumber);
        expect(dec.choices.length).toBeGreaterThanOrEqual(2);
        // Guarantee choices[0] is unconditionally available (no deadlocks)
        expect(dec.choices[0].requiresFlag).toBeUndefined();

        for (const choice of dec.choices) {
          expect(seenChoiceIds.has(choice.id), `Duplicate choice ${choice.id}`).toBe(false);
          seenChoiceIds.add(choice.id);
          expect(choice.label.trim().length).toBeGreaterThan(4);
          expect(choice.outcomeText.trim().length).toBeGreaterThan(8);
          expect(choice.memoryNote.trim().length).toBeGreaterThan(8);
          for (const charId of Object.keys(choice.relationshipDeltas)) {
            expect(validCastIds.has(charId as any), `Invalid character ${charId} in ${choice.id}`).toBe(true);
          }
          for (const f of choice.setFlags) allSetFlags.add(f);
        }
      }
    }

    // Verify every reactiveBrief, reactiveDialogue, requiresFlag, and clearFlags references a REAL flag!
    for (const ch of HARARE_STORY_CHAPTERS) {
      for (const rb of ch.reactiveBriefs ?? []) {
        expect(allSetFlags.has(rb.requiresFlag), `Orphan reactiveBrief flag ${rb.requiresFlag} in Ch.${ch.chapterNumber}`).toBe(true);
      }
      const decisions = [ch.decision, ...(ch.secondaryDecision ? [ch.secondaryDecision] : [])];
      for (const dec of decisions) {
        for (const rd of dec.reactiveDialogues ?? []) {
          expect(allSetFlags.has(rd.requiresFlag), `Orphan reactiveDialogue flag ${rd.requiresFlag} in ${dec.id}`).toBe(true);
        }
        for (const choice of dec.choices) {
          if (choice.requiresFlag) {
            expect(allSetFlags.has(choice.requiresFlag), `Orphan requiresFlag ${choice.requiresFlag} in ${choice.id}`).toBe(true);
          }
          for (const cf of choice.clearFlags ?? []) {
            expect(allSetFlags.has(cf), `Orphan clearFlag ${cf} in ${choice.id}`).toBe(true);
          }
        }
      }
    }

    expect(seenDecisionIds.size).toBe(24);
    expect(seenChoiceIds.size).toBeGreaterThanOrEqual(64);
  });

  it.each(ARCHETYPES)('completes full 12-chapter deterministic playthrough: $label', (arch) => {
    const state = createInitialStoryState();
    let totalRewards = 0;

    for (let chNum = 1; chNum <= 12; chNum += 1) {
      const ch = getChapterByNumber(chNum);
      expect(state.currentChapterNumber).toBe(chNum);

      // Verify reactive brief & dialogue resolve without errors or undefined strings
      const brief = resolveDynamicChapterBrief(ch, state);
      expect(brief.length).toBeGreaterThan(30);
      const dialogue = resolveDynamicDecisionDialogue(ch.decision, state);
      expect(dialogue.length).toBeGreaterThan(30);

      // Verify conditional Ch.2 choice appears ONLY when ch1_brand_hustle is set
      if (chNum === 2) {
        const availIds = getAvailableChoicesForDecision(ch.decision, state).map((c) => c.id);
        if (state.flags.includes('ch1_brand_hustle')) {
          expect(availIds).toContain('ch2_settle_tee_and_crew');
        } else {
          expect(availIds).not.toContain('ch2_settle_tee_and_crew');
        }
      }

      const legacyInput: EmpireLegacyInput = {
        cash: 20000,
        totalDebt: 0,
        lifetimeRevenue: 45000,
        reputation: 84,
        fleetCount: 9,
        distinctArchetypesOwned: 3,
        ownedRouteCount: 10,
        unlockedDistrictCount: 16,
        discoveredDistrictCount: 14,
        drivingContractsCompleted: 5,
        operationalStructuresCount: 4,
        totalComplianceViolations: 0,
        storyState: state,
        ...arch.legacyOverrides,
      };

      if (chNum === 12) {
        const elig = evaluateEndingChoicesEligibility(ch.decision.choices, legacyInput);
        // Never softlocked — at least 1 ending is always eligible
        expect(Object.values(elig).some((e) => e.eligible)).toBe(true);
        expect(elig[arch.expectedEndingId]?.eligible, `${arch.id}: expected ${arch.expectedEndingId} eligible`).toBe(true);
      }

      const pRes = resolveStoryDecision({
        state,
        decisionId: ch.decision.id,
        choiceId: arch.primaryPicks[chNum],
        availableCash: 25000,
        currentDay: chNum * 10,
        legacyInput,
      });
      expect(pRes.ok, `${arch.id} Ch.${chNum} primary error: ${pRes.error}`).toBe(true);

      // Duplicate decision resolution must always be rejected
      const dupRes = resolveStoryDecision({
        state,
        decisionId: ch.decision.id,
        choiceId: ch.decision.choices[0].id,
        availableCash: 25000,
        currentDay: chNum * 10,
        legacyInput,
      });
      expect(dupRes.ok).toBe(false);

      // Secondary mid-chapter decision MUST surface cleanly after primary
      if (ch.secondaryDecision) {
        const midEval = evaluateStoryProgress(state, {
          journeysCompleted: 0,
          routesOwned: 1,
          fleetCount: 1,
          reputation: 40,
          rankLevel: 1,
          operationalStructures: 0,
          mechanicCount: 0,
          staffCount: 1,
          offscreenTripsCompleted: 0,
          districtsUnlocked: 2,
          currentDay: chNum * 10 + 1,
        });
        expect(midEval.chapterCompleted).toBeNull();
        expect(midEval.secondaryDecisionPending).toBe(true);

        const sRes = resolveStoryDecision({
          state,
          decisionId: ch.secondaryDecision.id,
          choiceId: arch.secondaryPicks[chNum],
          availableCash: 25000,
          currentDay: chNum * 10 + 2,
          legacyInput,
        });
        expect(sRes.ok, `${arch.id} Ch.${chNum} secondary error: ${sRes.error}`).toBe(true);
      }

      // Complete chapter objectives
      const completeEval = evaluateStoryProgress(state, {
        journeysCompleted: 1200,
        routesOwned: 12,
        fleetCount: 10,
        reputation: 88,
        rankLevel: 3,
        operationalStructures: 5,
        mechanicCount: 2,
        staffCount: 18,
        offscreenTripsCompleted: 20,
        districtsUnlocked: 16,
        drivingContractsCompleted: 8,
        districtsDiscovered: 16,
        currentDay: chNum * 10 + 5,
      });
      expect(completeEval.chapterCompleted?.chapterNumber).toBe(chNum);
      expect(completeEval.cashReward).toBe(ch.rewardCash);
      totalRewards += completeEval.cashReward;
    }

    expect(state.storyCompleted).toBe(true);
    expect(state.claimedChapterIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(state.resolvedDecisionIds).toHaveLength(24);
    expect(state.companyPhilosophy).toBe(arch.expectedPhilosophy);
    expect(totalRewards).toBeGreaterThan(30000);

    // Zero duplicate rewards after campaign completion
    const postEval = evaluateStoryProgress(state, {
      journeysCompleted: 5000,
      routesOwned: 14,
      fleetCount: 20,
      reputation: 95,
      rankLevel: 3,
      operationalStructures: 6,
      mechanicCount: 3,
      staffCount: 25,
      offscreenTripsCompleted: 50,
      districtsUnlocked: 16,
      currentDay: 180,
    });
    expect(postEval.chapterCompleted).toBeNull();
    expect(postEval.cashReward).toBe(0);
    expect(postEval.decisionPending).toBe(false);
    expect(postEval.secondaryDecisionPending).toBe(false);

    const conseq = computeCampaignConsequences(state);
    for (const cid of arch.expectedUnlockedContracts) {
      expect(conseq.unlockedStoryContractIds).toContain(cid);
    }

    const finalLegacy = evaluateEmpireLegacy({
      cash: 22000,
      totalDebt: 0,
      lifetimeRevenue: 50000,
      reputation: 84,
      fleetCount: 9,
      distinctArchetypesOwned: 3,
      ownedRouteCount: 10,
      unlockedDistrictCount: 16,
      discoveredDistrictCount: 16,
      drivingContractsCompleted: 10,
      operationalStructuresCount: 4,
      totalComplianceViolations: 0,
      storyState: state,
      ...arch.legacyOverrides,
    });
    expect(finalLegacy.campaignComplete).toBe(true);
    expect(finalLegacy.act1Complete).toBe(true);
    expect(finalLegacy.act2Complete).toBe(true);
    expect(finalLegacy.act3Complete).toBe(true);

    const endlessChallenges = evaluatePostCampaignChallenges({
      cash: 22000,
      totalDebt: 0,
      lifetimeRevenue: 50000,
      reputation: 86,
      fleetCount: 10,
      distinctArchetypesOwned: 3,
      ownedRouteCount: 10,
      unlockedDistrictCount: 16,
      discoveredDistrictCount: 16,
      drivingContractsCompleted: 10,
      operationalStructuresCount: 4,
      totalComplianceViolations: 0,
      storyState: state,
    });
    expect(endlessChallenges).toHaveLength(6);

    arch.assertSpecific?.(state, conseq);
  });

  it('surfaces Chapter 12 Epilogue cleanly even when Chapter 12 objectives were already met before the Ending choice', () => {
    const state = createInitialStoryState();
    state.currentChapterNumber = 12;
    state.claimedChapterIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    state.relationships.tariro.score = 70;
    state.relationships.mai_rudo.score = 70;

    const legacyInput: EmpireLegacyInput = {
      cash: 25000,
      totalDebt: 0,
      lifetimeRevenue: 50000,
      reputation: 84,
      fleetCount: 9,
      distinctArchetypesOwned: 3,
      ownedRouteCount: 10,
      unlockedDistrictCount: 16,
      discoveredDistrictCount: 12,
      drivingContractsCompleted: 4,
      operationalStructuresCount: 4,
      totalComplianceViolations: 0,
      storyState: state,
    };

    const res = resolveStoryDecision({
      state,
      decisionId: 'dec_ch12_final_legacy',
      choiceId: 'ch12_commuter_first',
      availableCash: 25000,
      currentDay: 120,
      legacyInput,
    });
    expect(res.ok).toBe(true);

    // Chapter 12 completes immediately because objectives are already met...
    const ev = evaluateStoryProgress(state, {
      journeysCompleted: 900,
      routesOwned: 10,
      fleetCount: 9,
      reputation: 84,
      rankLevel: 3,
      operationalStructures: 4,
      mechanicCount: 2,
      staffCount: 16,
      offscreenTripsCompleted: 20,
      districtsUnlocked: 16,
      currentDay: 120,
    });
    expect(ev.chapterCompleted?.chapterNumber).toBe(12);
    expect(state.storyCompleted).toBe(true);

    // ...AND the next evaluation STILL surfaces evt_ch12_harare_epilogue until resolved!
    const afterCh12 = evaluateStoryProgress(state, {
      journeysCompleted: 905,
      routesOwned: 10,
      fleetCount: 9,
      reputation: 84,
      rankLevel: 3,
      operationalStructures: 4,
      mechanicCount: 2,
      staffCount: 16,
      offscreenTripsCompleted: 20,
      districtsUnlocked: 16,
      currentDay: 121,
    });
    expect(afterCh12.chapterCompleted).toBeNull();
    expect(afterCh12.secondaryDecisionPending).toBe(true);

    const epilogue = resolveStoryDecision({
      state,
      decisionId: 'evt_ch12_harare_epilogue',
      choiceId: 'ch12_epilogue_endless_driver',
      availableCash: 25000,
      currentDay: 121,
      legacyInput,
    });
    expect(epilogue.ok).toBe(true);
    expect(state.flags).toContain('epilogue_road_spirit');
  });

  it('preserves exact campaign state across Save V12 round-trips at all 8 major campaign boundaries', () => {
    const roundTrip = (engine: SimulationEngine): SimulationEngine => {
      const snap = createSaveSnapshot(engine);
      expect(snap.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
      const raw = JSON.stringify(snap);
      const parsed = deserializeSnapshot(raw);
      expect(parsed.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
      const restored = new SimulationEngine({ seed: 404, campaignMode: 'fresh_beta' });
      restored.restoreFromState(parsed);
      return restored;
    };

    // Boundary 1: Fresh start before Ch.1 choice
    let engine = new SimulationEngine({
      seed: 2026,
      campaignMode: 'fresh_beta',
      companyName: 'Continuity Express',
      operatorOriginId: 'rank_protege',
    });
    engine = roundTrip(engine);
    expect(engine.getStoryState().currentChapterNumber).toBe(1);
    expect(engine.getStoryState().resolvedDecisionIds).toEqual([]);

    // Boundary 2: Immediately after Ch.1 primary choice (ch1_fair_service)
    const ch1Res = engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
    expect(ch1Res.ok).toBe(true);
    const cashAfterCh1 = engine.getSnapshot().company.finances.cash;
    engine = roundTrip(engine);
    expect(engine.getStoryState().flags).toContain('ch1_brand_fair');
    expect(engine.getStoryState().resolvedDecisionIds).toContain('dec_ch1_opening_stance');
    expect(engine.getSnapshot().company.finances.cash).toBeCloseTo(cashAfterCh1, 2);
    // Cannot re-trigger after reload
    expect(engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_hustle_margin').ok).toBe(false);

    // Boundary 3: After mid-chapter character event (Tariro clinic pledge) & Boundary 4: Contract unlock in Driving Mode
    const clinicRes = engine.makeStoryDecision('evt_ch1_tariro_rain_shift', 'ch1_pledge_clinic');
    expect(clinicRes.ok).toBe(true);
    engine = roundTrip(engine);
    expect(engine.getStoryState().flags).toContain('ch1_tariro_clinic_pledge');
    const drv = new HarareDrivingSession(engine, engine.getFleet()[0].id);
    expect(drv.getAvailableMissions().map((m) => m.id)).toContain('drv_story_tariro_clinic');
    drv.dispose();

    // Boundary 5 & 6: Before and immediately after Ch.1 completion (district unlock + cash reward, zero duplicate reward)
    const preSnap = engine.getSnapshot();
    preSnap.passengerState.accounting.totalCompleted = 25;
    preSnap.company.reputation = 50;
    engine.restoreFromState(preSnap);
    engine = roundTrip(engine);
    const cashBeforeCh1Done = engine.getSnapshot().company.finances.cash;
    for (let i = 0; i < 6; i += 1) engine.tick(0.25); // Triggers Ch.1 completion!
    expect(engine.getStoryState().currentChapterNumber).toBe(2);
    expect(engine.getStoryState().claimedChapterIds).toEqual([1]);
    expect(engine.getSnapshot().metropolitanWorld.unlockedDistrictIds).toContain('southerton');
    expect(engine.getSnapshot().company.finances.cash).toBeGreaterThan(cashBeforeCh1Done + 300);

    // Reload immediately after chapter completion — zero duplicate reward!
    const cashAfterCh1Done = engine.getSnapshot().company.finances.cash;
    engine = roundTrip(engine);
    engine.tick(1);
    expect(engine.getStoryState().claimedChapterIds).toEqual([1]);
    expect(engine.getSnapshot().company.finances.cash).toBeLessThanOrEqual(cashAfterCh1Done + 150);

    // Boundary 7 & 8: Before and after Ch.12 Ending + Endless Sandbox transition
    const ch12Snap = engine.getSnapshot();
    ch12Snap.storyState.currentChapterNumber = 12;
    ch12Snap.storyState.claimedChapterIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    ch12Snap.storyState.relationships.tariro.score = 75;
    ch12Snap.storyState.relationships.mai_rudo.score = 75;
    ch12Snap.company.reputation = 84;
    ch12Snap.company.finances.cash = 25000;
    ch12Snap.metropolitanWorld.unlockedDistrictIds = [
      'cbd', 'mbare', 'avondale', 'southerton', 'highfield', 'westgate',
      'budiriro', 'kuwadzana', 'dzivarasekwa', 'mount_pleasant', 'mabvuku',
      'tafara', 'borrowdale', 'chitungwiza', 'warren_park', 'glen_view',
    ];
    engine.restoreFromState(ch12Snap);
    engine = roundTrip(engine); // Boundary 7: before ending
    expect(engine.getStoryState().storyCompleted).toBe(false);

    const endRes = engine.makeStoryDecision('dec_ch12_final_legacy', 'ch12_commuter_first');
    expect(endRes.ok).toBe(true);
    engine = roundTrip(engine); // Boundary 8: after ending
    expect(engine.getStoryState().flags).toContain('ending_commuter_first');
    expect(engine.getStoryState().companyPhilosophy).toBe('commuter_champion');
    // Epilogue survives save/reload cleanly!
    const epiRes = engine.makeStoryDecision('evt_ch12_harare_epilogue', 'ch12_epilogue_endless_tycoon');
    expect(epiRes.ok).toBe(true);
    engine = roundTrip(engine);
    expect(engine.getStoryState().flags).toContain('epilogue_tycoon_spirit');
  });
});
