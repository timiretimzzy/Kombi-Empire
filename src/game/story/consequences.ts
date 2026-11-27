import type { StoryCharacterId, StoryState } from './types';

/**
 * KE-BETA2 / KE-BETA3 Persistent Choice & Consequence Engine (Pure TypeScript)
 * ----------------------------------------------------------------------------
 * Translates persisted `StoryState` flags across ALL 12 chapters (Acts I–IV)
 * and Trusted Ally relationships into real, deterministic simulation modifiers,
 * unlocked driving contracts, and transparent player-visible consequence tags.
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
  /** True when Makoni Ally or safety audits reduce routine VID roadblock friction */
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

  // =========================================================================
  // ACT I (Chapters 1–4): THE HUSTLE
  // =========================================================================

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

  // =========================================================================
  // ACT II (Chapters 5–6): GROWING PAINS
  // =========================================================================

  if (has('ch5_kuda_alliance')) {
    rivalAggressionMult -= 0.22;
    rankFeeMult -= 0.04;
    activeTags.push({
      id: 'ch5_kuda_alliance',
      label: 'Kuda Corridor Timetable Pact',
      effect: '-22% rival aggression, -4% shared rank fees',
      tone: 'pos',
      sourceChapter: 5,
    });
  } else if (has('ch5_solo_dominance')) {
    routeDemandBonusPct += 0.05;
    rivalAggressionMult += 0.12;
    activeTags.push({
      id: 'ch5_solo_dominance',
      label: 'Undisputed Solo Network Flagship',
      effect: '+5% citywide demand, +12% rival counter-push',
      tone: 'mixed',
      sourceChapter: 5,
    });
  } else if (has('ch5_gondo_corridor_swap')) {
    rankFeeMult -= 0.08;
    boardingSpeedMult += 0.04;
    activeTags.push({
      id: 'ch5_gondo_corridor_swap',
      label: 'HCOA Mediated Bay Swap',
      effect: '-8% rank fees, +4% bay boarding speed',
      tone: 'pos',
      sourceChapter: 5,
    });
  }

  if (has('ch5_mai_rudo_bench')) {
    passengerPatienceMult += 0.07;
    boardingSpeedMult += 0.04;
    activeTags.push({
      id: 'ch5_mai_rudo_bench',
      label: 'Mai Rudo’s Shaded Elders’ Shelter',
      effect: '+7% commuter patience, +4% boarding speed',
      tone: 'pos',
      sourceChapter: 5,
    });
  } else if (has('ch5_mai_rudo_express_bays')) {
    boardingSpeedMult += 0.08;
    rankFeeMult += 0.03;
    activeTags.push({
      id: 'ch5_mai_rudo_express_bays',
      label: 'Bay 1 Express Loading Lanes',
      effect: '+8% boarding speed, +3% bay marshal overhead',
      tone: 'mixed',
      sourceChapter: 5,
    });
  }

  if (has('ch6_chipo_credit_union')) {
    creditScoreBonus += 35;
    maintenanceCostMult -= 0.04;
    unlockedStoryContractIds.push('drv_story_seke_relief');
    activeTags.push({
      id: 'ch6_chipo_credit_union',
      label: 'Chipo’s Harare Transport Credit Union',
      effect: '+35 credit score, -4% upkeep, unlocks Seke Peak Relief contract',
      tone: 'pos',
      sourceChapter: 6,
    });
  } else if (has('ch6_private_syndicate_cash')) {
    creditScoreBonus -= 15;
    fuelCostMult -= 0.04;
    activeTags.push({
      id: 'ch6_private_syndicate_cash',
      label: 'Private Financier Rebate',
      effect: '-4% fuel spend, -15 bank credit score',
      tone: 'mixed',
      sourceChapter: 6,
    });
  } else if (has('ch6_seke_relief_charter')) {
    routeDemandBonusPct += 0.04;
    unlockedStoryContractIds.push('drv_story_seke_relief');
    activeTags.push({
      id: 'ch6_seke_relief_charter',
      label: 'Seke Peak Commuter Relief',
      effect: '+4% corridor demand, unlocks Seke Peak Relief driving contract',
      tone: 'pos',
      sourceChapter: 6,
    });
  }

  // =========================================================================
  // ACT III (Chapters 7–9): THE BUSINESS BEHIND THE EMPIRE
  // =========================================================================

  if (has('ch7_compliance_bid')) {
    complianceShieldActive = true;
    rankFeeMult -= 0.05;
    activeTags.push({
      id: 'ch7_compliance_bid',
      label: 'Zero-Defect Municipal Feeder',
      effect: 'Routine VID shield, -5% municipal rank fees',
      tone: 'pos',
      sourceChapter: 7,
    });
  } else if (has('ch7_capacity_bid')) {
    boardingSpeedMult += 0.06;
    maintenanceCostMult += 0.04;
    activeTags.push({
      id: 'ch7_capacity_bid',
      label: 'High-Frequency Peak Feeder',
      effect: '+6% boarding rate, +4% daily wear upkeep',
      tone: 'mixed',
      sourceChapter: 7,
    });
  } else if (has('ch7_community_feeder_bid')) {
    routeDemandBonusPct += 0.05;
    passengerPatienceMult += 0.06;
    activeTags.push({
      id: 'ch7_community_feeder_bid',
      label: 'Neighborhood Clinic & School Feeder',
      effect: '+5% demand, +6% commuter patience',
      tone: 'pos',
      sourceChapter: 7,
    });
  }

  if (has('ch7_sam_driver_academy')) {
    crewFatigueDailyDelta -= 4.0;
    fuelCostMult -= 0.04;
    activeTags.push({
      id: 'ch7_sam_driver_academy',
      label: 'Big Sam’s Harare Driver Academy',
      effect: '-4.0 daily crew fatigue, -4% defensive-driving fuel burn',
      tone: 'pos',
      sourceChapter: 7,
    });
  } else if (has('ch7_sam_night_roster')) {
    routeDemandBonusPct += 0.04;
    crewFatigueDailyDelta += 2.0;
    activeTags.push({
      id: 'ch7_sam_night_roster',
      label: 'Extended Night-Shift Coverage',
      effect: '+4% demand, +2.0 daily crew fatigue',
      tone: 'mixed',
      sourceChapter: 7,
    });
  }

  if (has('ch8_academy')) {
    repairCostMult -= 0.1;
    crewFatigueDailyDelta -= 2.5;
    activeTags.push({
      id: 'ch8_academy',
      label: 'Tee’s Flagship Southerton Workshop',
      effect: '-10% repairs, -2.5 daily crew fatigue',
      tone: 'pos',
      sourceChapter: 8,
    });
  } else if (has('ch8_bulk_diesel')) {
    fuelCostMult -= 0.07;
    creditScoreBonus += 15;
    activeTags.push({
      id: 'ch8_bulk_diesel',
      label: 'Southerton Bulk Diesel Hub',
      effect: '-7% fleet fuel spend, +15 credit score',
      tone: 'pos',
      sourceChapter: 8,
    });
  } else if (has('ch8_mixed_service_hub')) {
    fuelCostMult -= 0.04;
    repairCostMult -= 0.05;
    activeTags.push({
      id: 'ch8_mixed_service_hub',
      label: 'Integrated Fuel & Spares Depot',
      effect: '-4% fuel spend, -5% repairs',
      tone: 'pos',
      sourceChapter: 8,
    });
  }

  if (has('ch8_kuda_rescued')) {
    rivalAggressionMult -= 0.2;
    creditScoreBonus += 20;
    activeTags.push({
      id: 'ch8_kuda_rescued',
      label: 'Restructured Mbare Kings Partnership',
      effect: '-20% rival aggression, +20 credit score',
      tone: 'pos',
      sourceChapter: 8,
    });
  } else if (has('ch8_kuda_bought_out')) {
    routeDemandBonusPct += 0.06;
    rankFeeMult -= 0.05;
    activeTags.push({
      id: 'ch8_kuda_bought_out',
      label: 'Acquired Mbare Kings Prime Bays',
      effect: '+6% corridor demand, -5% rank fees',
      tone: 'pos',
      sourceChapter: 8,
    });
  }

  if (has('ch9_accord')) {
    rivalAggressionMult -= 0.15;
    passengerPatienceMult += 0.06;
    activeTags.push({
      id: 'ch9_accord',
      label: 'Harare Fare & Safety Accord',
      effect: '-15% rival aggression, +6% commuter patience',
      tone: 'pos',
      sourceChapter: 9,
    });
  } else if (has('ch9_open_market')) {
    routeDemandBonusPct += 0.05;
    rivalAggressionMult += 0.1;
    activeTags.push({
      id: 'ch9_open_market',
      label: 'Open Metropolitan Competition',
      effect: '+5% corridor demand, +10% rival pressure',
      tone: 'mixed',
      sourceChapter: 9,
    });
  } else if (has('ch9_commuter_ombudsman')) {
    passengerPatienceMult += 0.1;
    complianceShieldActive = true;
    activeTags.push({
      id: 'ch9_commuter_ombudsman',
      label: 'Public Commuter Ombudsman Seat',
      effect: '+10% patience, VID compliance shield',
      tone: 'pos',
      sourceChapter: 9,
    });
  }

  if (has('ch9_tariro_charter_signed')) {
    routeDemandBonusPct += 0.05;
    passengerPatienceMult += 0.06;
    activeTags.push({
      id: 'ch9_tariro_charter_signed',
      label: 'Tariro’s Citywide Commuter Charter',
      effect: '+5% demand, +6% commuter patience',
      tone: 'pos',
      sourceChapter: 9,
    });
  }

  // =========================================================================
  // ACT IV (Chapters 10–12): THE HARARE RECKONING
  // =========================================================================

  if (has('ch10_relief_hero')) {
    routeDemandBonusPct += 0.06;
    passengerPatienceMult += 0.08;
    unlockedStoryContractIds.push('drv_story_diesel_convoy');
    activeTags.push({
      id: 'ch10_relief_hero',
      label: 'Fuel Crunch Relief Hero',
      effect: '+6% demand, +8% patience, unlocks Diesel Relief Convoy contract',
      tone: 'pos',
      sourceChapter: 10,
    });
  } else if (has('ch10_express_margin')) {
    creditScoreBonus += 25;
    passengerPatienceMult -= 0.05;
    activeTags.push({
      id: 'ch10_express_margin',
      label: 'Crisis Express War Chest',
      effect: '+25 credit score, -5% commuter patience',
      tone: 'mixed',
      sourceChapter: 10,
    });
  } else if (has('ch10_rationed_pool')) {
    fuelCostMult -= 0.06;
    unlockedStoryContractIds.push('drv_story_diesel_convoy');
    activeTags.push({
      id: 'ch10_rationed_pool',
      label: 'Pooled Harare Fuel Rationing',
      effect: '-6% fuel burn, unlocks Diesel Relief Convoy contract',
      tone: 'pos',
      sourceChapter: 10,
    });
  }

  if (has('ch10_makoni_corridor_board')) {
    complianceShieldActive = true;
    maintenanceCostMult -= 0.05;
    activeTags.push({
      id: 'ch10_makoni_corridor_board',
      label: 'Ministry Zero-Defect Safety Board',
      effect: 'Permanent VID shield, -5% preventative maintenance',
      tone: 'pos',
      sourceChapter: 10,
    });
  }

  if (has('ch11_modern_pioneer')) {
    boardingSpeedMult += 0.08;
    unlockedStoryContractIds.push('drv_story_tapcard_tour');
    activeTags.push({
      id: 'ch11_modern_pioneer',
      label: 'Hybrid Tap-Card Boarding',
      effect: '+8% boarding speed, unlocks Ministry Tap-Card Tour contract',
      tone: 'pos',
      sourceChapter: 11,
    });
  } else if (has('ch11_hardware_first')) {
    maintenanceCostMult -= 0.06;
    repairCostMult -= 0.05;
    activeTags.push({
      id: 'ch11_hardware_first',
      label: 'Flagship Quantum Fleet Standard',
      effect: '-6% daily maintenance, -5% repairs',
      tone: 'pos',
      sourceChapter: 11,
    });
  } else if (has('ch11_coop_dispatch')) {
    crewFatigueDailyDelta -= 3.0;
    boardingSpeedMult += 0.05;
    activeTags.push({
      id: 'ch11_coop_dispatch',
      label: 'Crew-Led Smart Dispatch',
      effect: '-3.0 daily fatigue, +5% boarding speed',
      tone: 'pos',
      sourceChapter: 11,
    });
  }

  if (has('ch11_gondo_chair_heir')) {
    rankFeeMult -= 0.1;
    rivalAggressionMult -= 0.15;
    activeTags.push({
      id: 'ch11_gondo_chair_heir',
      label: 'HCOA Executive Council Seat',
      effect: '-10% rank fees, -15% rival aggression',
      tone: 'pos',
      sourceChapter: 11,
    });
  }

  // =========================================================================
  // TRUSTED ALLY CHARACTER PERKS (Standing >= 50 · Wired Live in Engine!)
  // =========================================================================
  if (rel('mai_rudo') >= 50) {
    boardingSpeedMult += 0.06;
  }
  if (rel('tee_moyo') >= 50) {
    repairCostMult -= 0.1;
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
    boardingSpeedMult: Number(Math.max(0.8, Math.min(1.5, boardingSpeedMult)).toFixed(3)),
    repairCostMult: Number(Math.max(0.62, Math.min(1.25, repairCostMult)).toFixed(3)),
    maintenanceCostMult: Number(Math.max(0.7, Math.min(1.2, maintenanceCostMult)).toFixed(3)),
    rankFeeMult: Number(Math.max(0.7, Math.min(1.2, rankFeeMult)).toFixed(3)),
    fuelCostMult: Number(Math.max(0.75, Math.min(1.15, fuelCostMult)).toFixed(3)),
    routeDemandBonusPct: Number(Math.max(-0.1, Math.min(0.3, routeDemandBonusPct)).toFixed(3)),
    passengerPatienceMult: Number(Math.max(0.85, Math.min(1.4, passengerPatienceMult)).toFixed(3)),
    crewFatigueDailyDelta: Number(Math.max(-14, Math.min(8, crewFatigueDailyDelta)).toFixed(2)),
    creditScoreBonus: Math.round(creditScoreBonus),
    rivalAggressionMult: Number(Math.max(0.5, Math.min(1.35, rivalAggressionMult)).toFixed(3)),
    complianceShieldActive,
    unlockedStoryContractIds: Array.from(new Set(unlockedStoryContractIds)),
    activeTags,
  };
}
