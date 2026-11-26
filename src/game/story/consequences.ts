import type { StoryCharacterId, StoryState } from './types';

/**
 * KE-BETA2 Persistent Choice & Consequence Engine (Pure TypeScript)
 * -----------------------------------------------------------------
 * Translates persisted `StoryState` flags, resolved decisions, and Trusted Ally
 * relationships into real, deterministic simulation modifiers, unlocked driving
 * contracts, and transparent player-visible consequence tags.
 *
 * Rule: Never promise a consequence in dialogue that is not mechanically wired here
 * and executed inside `SimulationEngine` / `HarareDrivingSession`.
 * ZERO DOM / Three.js / Canvas imports.
 */

export interface CampaignConsequenceTag {
  id: string;
  label: string;
  effect: string;
  tone: 'pos' | 'mixed' | 'risk';
  sourceChapter: number;
}

export interface CampaignConsequenceModifiers {
  /** Multiplier applied to boarding rate at CBD rank & stops (1.0 = baseline) */
  boardingSpeedMult: number;
  /** Multiplier applied to workshop repair costs (lower = cheaper) */
  repairCostMult: number;
  /** Multiplier applied to daily fleet & depot maintenance */
  maintenanceCostMult: number;
  /** Multiplier applied to daily rank & route fees */
  rankFeeMult: number;
  /** Multiplier applied to leg fuel costs */
  fuelCostMult: number;
  /** Additive percentage bonus to passenger demand (e.g. 0.04 = +4%) */
  routeDemandBonusPct: number;
  /** Multiplier applied to commuter queue patience */
  passengerPatienceMult: number;
  /** Daily fatigue adjustment applied at day rollover (negative = relieves fatigue) */
  crewFatigueDailyDelta: number;
  /** Additive bonus to effective credit score used for credit limits & loan access */
  creditScoreBonus: number;
  /** Multiplier applied to rival encroachment aggressiveness (lower = calmer) */
  rivalAggressionMult: number;
  /** True when Makoni Ally or Ch.4 Safety Audit reduces routine VID roadblock friction */
  complianceShieldActive: boolean;
  /** Choice-gated exclusive Driving Mode contracts unlocked by your campaign path */
  unlockedStoryContractIds: string[];
  /** Human-readable active consequence ledger shown in Story Chronicle & Empire Overview */
  activeTags: CampaignConsequenceTag[];
}

export function computeCampaignConsequences(state: StoryState): CampaignConsequenceModifiers {
  const has = (flag: string) => state.flags.includes(flag);
  const rel = (id: StoryCharacterId) => state.relationships[id]?.score ?? 0;

  let boardingSpeedMult = 1.0;
  let repairCostMult = 1.0;
  let maintenanceCostMult = 1.0;
  let rankFeeMult = 1.0;
  let fuelCostMult = 1.0;
  let routeDemandBonusPct = 0;
  let passengerPatienceMult = 1.0;
  let crewFatigueDailyDelta = 0;
  let creditScoreBonus = 0;
  let rivalAggressionMult = 1.0;
  let complianceShieldActive = false;

  const unlockedStoryContractIds: string[] = [];
  const activeTags: CampaignConsequenceTag[] = [];

  // -------------------------------------------------------------------------
  // 1. PERSISTENT STORY DECISION CONSEQUENCES (Chapters 1–4 + Act II–IV)
  // -------------------------------------------------------------------------

  // Chapter 1 Opening: Uncle Tendai's Bay & Tee's Spanner Tab
  if (has('ch1_brand_fair')) {
    boardingSpeedMult += 0.04;
    repairCostMult -= 0.05;
    routeDemandBonusPct += 0.03;
    activeTags.push({
      id: 'ch1_brand_fair',
      label: 'Honored Tee’s Tab & Fair Fares',
      effect: '+4% boarding, +3% commuter demand, -5% repairs',
      tone: 'pos',
      sourceChapter: 1,
    });
  } else if (has('ch1_brand_hustle')) {
    repairCostMult += 0.08;
    activeTags.push({
      id: 'ch1_brand_hustle',
      label: 'Tee’s Unpaid Spanner Tab',
      effect: '+8% workshop repair markup until settled in Ch.2',
      tone: 'risk',
      sourceChapter: 1,
    });
  } else if (has('ch1_sacco_split')) {
    creditScoreBonus += 15;
    rankFeeMult += 0.04;
    activeTags.push({
      id: 'ch1_sacco_split',
      label: 'Chipo’s Split-Float Discipline',
      effect: '+15 credit score, +4% admin rank dues',
      tone: 'mixed',
      sourceChapter: 1,
    });
  }

  // Chapter 1 Mid-Arc Event: Tariro's 05:30 AM Clinic Shift
  if (has('ch1_tariro_clinic_pledge')) {
    passengerPatienceMult += 0.06;
    routeDemandBonusPct += 0.03;
    unlockedStoryContractIds.push('drv_story_tariro_clinic');
    activeTags.push({
      id: 'ch1_tariro_clinic_pledge',
      label: '05:30 Clinic Commuter Pledge',
      effect: '+6% patience, +3% demand, unlocks Tariro Clinic Express contract',
      tone: 'pos',
      sourceChapter: 1,
    });
  } else if (has('ch1_peak_only_focus')) {
    fuelCostMult -= 0.03;
    passengerPatienceMult -= 0.03;
    activeTags.push({
      id: 'ch1_peak_only_focus',
      label: 'Peak-Margin Dispatch Discipline',
      effect: '-3% fuel burn, -3% off-peak commuter patience',
      tone: 'mixed',
      sourceChapter: 1,
    });
  }

  // Chapter 2 Main: Big Sam's Crew Standards (or Tee Settlement)
  if (has('ch2_crew_first')) {
    crewFatigueDailyDelta -= 3.5;
    maintenanceCostMult -= 0.05;
    activeTags.push({
      id: 'ch2_crew_first',
      label: 'Big Sam’s Rested Crew Standards',
      effect: '-3.5 daily crew fatigue, -5% daily maintenance',
      tone: 'pos',
      sourceChapter: 2,
    });
  } else if (has('ch2_target_driven')) {
    crewFatigueDailyDelta += 3.0;
    creditScoreBonus += 12;
    activeTags.push({
      id: 'ch2_target_driven',
      label: 'Strict Daily Cash Targets',
      effect: '+12 credit score, +3.0 daily crew fatigue pressure',
      tone: 'mixed',
      sourceChapter: 2,
    });
  }

  // Chapter 2 Mid-Arc Event: Kuda Chari's Driver Poaching Attempt
  if (has('ch2_crew_loyalty_bonus')) {
    crewFatigueDailyDelta -= 2.5;
    activeTags.push({
      id: 'ch2_crew_loyalty_bonus',
      label: 'Crew Loyalty Pact',
      effect: '-2.5 daily fatigue & stronger resistance to rival poaching',
      tone: 'pos',
      sourceChapter: 2,
    });
  } else if (has('ch2_kuda_bay_truce')) {
    rivalAggressionMult -= 0.14;
    boardingSpeedMult -= 0.03;
    activeTags.push({
      id: 'ch2_kuda_bay_truce',
      label: 'Informal Bay Truce with Kuda',
      effect: '-14% rival aggression, -3% Mai Rudo bay priority',
      tone: 'mixed',
      sourceChapter: 2,
    });
  } else if (has('ch2_gondo_mediation')) {
    rankFeeMult -= 0.05;
    activeTags.push({
      id: 'ch2_gondo_mediation',
      label: 'HCOA Mediation Favor',
      effect: '-5% rank fees (Chairman Gondo expects future alignment)',
      tone: 'mixed',
      sourceChapter: 2,
    });
  }

  // Chapter 3 Main: Association Charter vs Independent vs Commuter Pact
  if (has('ch3_charter_signed')) {
    rankFeeMult -= 0.12;
    rivalAggressionMult -= 0.12;
    unlockedStoryContractIds.push('drv_story_hcoa_escort');
    activeTags.push({
      id: 'ch3_charter_signed',
      label: 'Formal HCOA Charter Member',
      effect: '-12% rank fees, -12% rival pressure, unlocks HCOA Delegate Escort',
      tone: 'pos',
      sourceChapter: 3,
    });
  } else if (has('ch3_independent_operator')) {
    rivalAggressionMult += 0.15;
    routeDemandBonusPct += 0.04;
    unlockedStoryContractIds.push('drv_story_kuda_duel');
    activeTags.push({
      id: 'ch3_independent_operator',
      label: 'Independent Harare Maverick',
      effect: '+4% rider draw, +15% rival aggression, unlocks Kuda Corridor Duel',
      tone: 'mixed',
      sourceChapter: 3,
    });
  } else if (has('ch3_community_pact')) {
    passengerPatienceMult += 0.08;
    routeDemandBonusPct += 0.06;
    rankFeeMult += 0.05;
    activeTags.push({
      id: 'ch3_community_pact',
      label: 'Suburban Commuter Council Pact',
      effect: '+6% demand, +8% patience, +5% rank fees',
      tone: 'pos',
      sourceChapter: 3,
    });
  }

  // Chapter 3 Mid-Arc Event: Tee Moyo's Southerton Workshop Lift
  if (has('ch3_tee_lift_partner')) {
    repairCostMult -= 0.08;
    maintenanceCostMult -= 0.05;
    activeTags.push({
      id: 'ch3_tee_lift_partner',
      label: 'Southerton Workshop Partner',
      effect: '-8% fleet repairs, -5% daily maintenance',
      tone: 'pos',
      sourceChapter: 3,
    });
  } else if (has('ch3_tee_chipo_syndicate')) {
    repairCostMult -= 0.04;
    creditScoreBonus += 18;
    activeTags.push({
      id: 'ch3_tee_chipo_syndicate',
      label: 'Tee–Chipo Micro-Lease Deal',
      effect: '-4% repairs, +18 credit score',
      tone: 'pos',
      sourceChapter: 3,
    });
  }

  // Chapter 4 Main: Municipal Safety Audit & Growth Crucible
  if (has('ch4_gold_safety')) {
    complianceShieldActive = true;
    routeDemandBonusPct += 0.04;
    unlockedStoryContractIds.push('drv_story_makoni_audit');
    activeTags.push({
      id: 'ch4_gold_safety',
      label: 'VID Gold Safety Certification',
      effect: 'Routine VID shield, +4% demand, unlocks Makoni City Inspection Run',
      tone: 'pos',
      sourceChapter: 4,
    });
  } else if (has('ch4_lean_balance_sheet')) {
    maintenanceCostMult -= 0.06;
    activeTags.push({
      id: 'ch4_lean_balance_sheet',
      label: 'Lean Bulk-Spares Sourcing',
      effect: '-6% daily maintenance, tighter VID scrutiny',
      tone: 'mixed',
      sourceChapter: 4,
    });
  } else if (has('ch4_bank_covenant')) {
    creditScoreBonus += 30;
    fuelCostMult -= 0.04;
    activeTags.push({
      id: 'ch4_bank_covenant',
      label: 'Chipo’s Audited Fuel & Credit Line',
      effect: '+30 credit score, -4% fuel cost',
      tone: 'pos',
      sourceChapter: 4,
    });
  }

  // Chapter 4 Act I Climax Reckoning
  if (has('act1_trusted_neighborhood')) {
    boardingSpeedMult += 0.05;
    passengerPatienceMult += 0.05;
    activeTags.push({
      id: 'act1_trusted_neighborhood',
      label: 'Act I Identity: People’s Rank Carrier',
      effect: '+5% boarding, +5% commuter patience',
      tone: 'pos',
      sourceChapter: 4,
    });
  } else if (has('act1_commercial_discipline')) {
    creditScoreBonus += 25;
    maintenanceCostMult -= 0.05;
    activeTags.push({
      id: 'act1_commercial_discipline',
      label: 'Act I Identity: Commercial Fleet Builder',
      effect: '+25 credit score, -5% maintenance',
      tone: 'pos',
      sourceChapter: 4,
    });
  } else if (has('act1_road_captain')) {
    fuelCostMult -= 0.05;
    routeDemandBonusPct += 0.04;
    activeTags.push({
      id: 'act1_road_captain',
      label: 'Act I Identity: Harare Road Captain',
      effect: '-5% fuel burn, +4% demand',
      tone: 'pos',
      sourceChapter: 4,
    });
  }

  // Act II–IV Story Flags (Chapters 5–12 continuity)
  if (has('ch5_kuda_alliance')) {
    rivalAggressionMult -= 0.25;
    activeTags.push({
      id: 'ch5_kuda_alliance',
      label: 'Kuda Corridor Timetable Pact',
      effect: '-25% rival corridor aggression',
      tone: 'pos',
      sourceChapter: 5,
    });
  }
  if (has('ch8_bulk_diesel')) {
    fuelCostMult -= 0.07;
    activeTags.push({
      id: 'ch8_bulk_diesel',
      label: 'Southerton Bulk Diesel Hub',
      effect: '-7% fleet fuel spend',
      tone: 'pos',
      sourceChapter: 8,
    });
  }
  if (has('ch11_modern_pioneer')) {
    boardingSpeedMult += 0.08;
    activeTags.push({
      id: 'ch11_modern_pioneer',
      label: 'Hybrid Tap-Card Boarding',
      effect: '+8% boarding speed',
      tone: 'pos',
      sourceChapter: 11,
    });
  }

  // -------------------------------------------------------------------------
  // 2. TRUSTED ALLY CHARACTER PERKS (Standing >= 50 · Wired Live in Engine!)
  // -------------------------------------------------------------------------
  if (rel('mai_rudo') >= 50) {
    boardingSpeedMult += 0.06;
  }
  if (rel('tee_moyo') >= 50) {
    repairCostMult -= 0.10;
  }
  if (rel('chipo_dube') >= 50) {
    creditScoreBonus += 35;
  }
  if (rel('big_sam') >= 50) {
    crewFatigueDailyDelta -= 4.0;
  }
  if (rel('tariro') >= 50) {
    passengerPatienceMult += 0.05;
  }
  if (rel('officer_makoni') >= 50) {
    complianceShieldActive = true;
  }

  return {
    boardingSpeedMult: Number(Math.max(0.8, Math.min(1.45, boardingSpeedMult)).toFixed(3)),
    repairCostMult: Number(Math.max(0.65, Math.min(1.25, repairCostMult)).toFixed(3)),
    maintenanceCostMult: Number(Math.max(0.72, Math.min(1.2, maintenanceCostMult)).toFixed(3)),
    rankFeeMult: Number(Math.max(0.75, Math.min(1.2, rankFeeMult)).toFixed(3)),
    fuelCostMult: Number(Math.max(0.78, Math.min(1.15, fuelCostMult)).toFixed(3)),
    routeDemandBonusPct: Number(Math.max(-0.1, Math.min(0.25, routeDemandBonusPct)).toFixed(3)),
    passengerPatienceMult: Number(Math.max(0.85, Math.min(1.35, passengerPatienceMult)).toFixed(3)),
    crewFatigueDailyDelta: Number(crewFatigueDailyDelta.toFixed(2)),
    creditScoreBonus: Math.round(creditScoreBonus),
    rivalAggressionMult: Number(Math.max(0.55, Math.min(1.35, rivalAggressionMult)).toFixed(3)),
    complianceShieldActive,
    unlockedStoryContractIds,
    activeTags,
  };
}
