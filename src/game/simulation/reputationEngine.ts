import { roundCurrency } from '../economy/finance';

/**
 * KE-BETA3 Conduct-Driven Reputation Engine (Pure TypeScript)
 * -----------------------------------------------------------
 * Replaces unbounded linear reputation saturation (which caused 9/10 healthy 180-day
 * archetypes in KE-BETA2 to lock at 100 Rep permanently) with an earned, transparent
 * reputation curve:
 *   1. Diminishing positive marginal returns above 62 / 76 / 86 / 93 Reputation
 *      (ordinary daily trips alone cannot push an operator past ~82 — climbing into
 *      86–98 requires sustained excellence across fleet upkeep, compliance, crew care,
 *      fair fares, and campaign/driving achievements).
 *   2. Heightened public scrutiny at high tiers (Rep >= 78 / >= 90): real lapses
 *      (poor fleet condition, overpricing, VID violations, exhausted crews, rank
 *      abandonment) erode trust proportionally.
 *   3. ZERO arbitrary passive decay: a well-run, compliant, fairly priced fleet holds
 *      and slowly grows its high standing without invisible punishment timers.
 *
 * ZERO DOM / Three.js / Canvas imports.
 */

export type ReputationDeltaSource =
  | 'passenger_journey'
  | 'daily_challenge'
  | 'milestone'
  | 'story_decision'
  | 'story_chapter'
  | 'driving_contract'
  | 'compliance_pass'
  | 'compliance_violation'
  | 'conduct_daily'
  | 'infrastructure'
  | 'politics'
  | 'event';

export interface DailyReputationConductInput {
  currentReputation: number;
  avgFleetConditionPct: number;
  avgStaffFatigue: number;
  avgFareRatio: number; // average(setFare / baseFare) across owned routes
  activeVehicleDefectCount: number;
  impoundedVehicleCount: number;
  detainedDriverCount: number;
  passengersCompletedToday: number;
  passengersAbandonedToday: number;
  dailyReputationPolish: number;
  missedLoanInstallmentsToday: number;
}

export interface ReputationConductFactor {
  label: string;
  delta: number;
  tone: 'pos' | 'neg' | 'neutral';
}

export interface DailyReputationConductResult {
  netDelta: number;
  newReputation: number;
  conductTier: 'Flagship Standard' | 'Trusted Operator' | 'Mixed Conduct' | 'At Risk';
  factors: ReputationConductFactor[];
}

export function applyConductReputationDelta(
  currentReputation: number,
  rawDelta: number,
  source: ReputationDeltaSource
): number {
  if (!Number.isFinite(rawDelta) || rawDelta === 0) {
    return Math.max(10, Math.min(100, roundCurrency(currentReputation)));
  }

  let scaled = rawDelta;
  if (rawDelta > 0) {
    // Ordinary passenger trips build solid foundational trust up to ~80,
    // after which climbing toward 90–100 requires active excellence & milestones.
    if (source === 'passenger_journey') {
      if (currentReputation >= 82) {
        scaled = rawDelta * 0.01;
      } else if (currentReputation >= 74) {
        scaled = rawDelta * 0.14;
      } else if (currentReputation >= 62) {
        scaled = rawDelta * 0.45;
      }
    } else if (source === 'compliance_pass') {
      if (currentReputation >= 84) {
        scaled = rawDelta * 0.04;
      } else if (currentReputation >= 72) {
        scaled = rawDelta * 0.25;
      } else if (currentReputation >= 60) {
        scaled = rawDelta * 0.55;
      }
    } else if (source === 'daily_challenge') {
      if (currentReputation >= 88) {
        scaled = rawDelta * 0.06;
      } else if (currentReputation >= 78) {
        scaled = rawDelta * 0.18;
      } else if (currentReputation >= 65) {
        scaled = rawDelta * 0.45;
      }
    } else {
      // Story choices, chapter milestones, driving contracts, infrastructure, conduct
      if (currentReputation >= 94) {
        scaled = rawDelta * 0.10;
      } else if (currentReputation >= 88) {
        scaled = rawDelta * 0.30;
      } else if (currentReputation >= 78) {
        scaled = rawDelta * 0.58;
      } else if (currentReputation >= 65) {
        scaled = rawDelta * 0.78;
      }
    }
  } else {
    // High-reputation brands face sharper public disappointment when they slip
    if (currentReputation >= 90) {
      scaled = rawDelta * 1.40;
    } else if (currentReputation >= 80) {
      scaled = rawDelta * 1.18;
    }
  }

  return Math.max(10, Math.min(100, roundCurrency(currentReputation + scaled)));
}

export function evaluateDailyReputationConduct(
  input: DailyReputationConductInput
): DailyReputationConductResult {
  const factors: ReputationConductFactor[] = [];
  let positiveRaw = 0;
  let negativeRaw = 0;

  // 1. Fleet Mechanical Standard
  if (input.avgFleetConditionPct < 56) {
    const pen = input.avgFleetConditionPct < 44 ? -1.25 : -0.70;
    negativeRaw += pen;
    factors.push({
      label: `Worn fleet condition (${Math.round(input.avgFleetConditionPct)}%)`,
      delta: pen,
      tone: 'neg',
    });
  } else if (input.avgFleetConditionPct >= 72) {
    const gain = input.avgFleetConditionPct >= 82 ? 0.45 : 0.28;
    positiveRaw += gain;
    factors.push({
      label: `Well-kept kombi fleet (${Math.round(input.avgFleetConditionPct)}%)`,
      delta: gain,
      tone: 'pos',
    });
  }

  // 2. Crew Fatigue & Road Safety
  if (input.avgStaffFatigue > 80) {
    const pen = input.avgStaffFatigue > 90 ? -0.85 : -0.42;
    negativeRaw += pen;
    factors.push({
      label: `Fatigued crew shifts (${Math.round(input.avgStaffFatigue)}% fatigue)`,
      delta: pen,
      tone: 'neg',
    });
  } else if (input.avgStaffFatigue <= 66 && input.passengersCompletedToday >= 10) {
    const gain = 0.28;
    positiveRaw += gain;
    factors.push({
      label: 'Rested, attentive crews',
      delta: gain,
      tone: 'pos',
    });
  }

  // 3. Fare Fairness
  if (input.avgFareRatio > 1.16) {
    const pen = input.avgFareRatio > 1.28 ? -1.25 : -0.60;
    negativeRaw += pen;
    factors.push({
      label: `Commuter pushback on high fares (${Math.round(input.avgFareRatio * 100)}% of base)`,
      delta: pen,
      tone: 'neg',
    });
  } else if (input.avgFareRatio <= 1.04 && input.passengersCompletedToday >= 10) {
    const gain = 0.22;
    positiveRaw += gain;
    factors.push({
      label: 'Fair Harare commuter fares',
      delta: gain,
      tone: 'pos',
    });
  }

  // 4. VID / ZRP Compliance Standing
  if (input.impoundedVehicleCount > 0 || input.detainedDriverCount > 0) {
    const pen = -(input.impoundedVehicleCount * 1.2 + input.detainedDriverCount * 0.95);
    negativeRaw += pen;
    factors.push({
      label: 'Active VID impound / driver detention',
      delta: Number(pen.toFixed(2)),
      tone: 'neg',
    });
  } else if (input.activeVehicleDefectCount > 0) {
    const pen = -Math.min(1.0, input.activeVehicleDefectCount * 0.35);
    negativeRaw += pen;
    factors.push({
      label: `${input.activeVehicleDefectCount} unresolved VID/ZINARA compliance defect(s)`,
      delta: Number(pen.toFixed(2)),
      tone: 'neg',
    });
  } else if (input.passengersCompletedToday >= 10) {
    const gain = 0.28;
    positiveRaw += gain;
    factors.push({
      label: 'Zero active VID/ZRP defects',
      delta: gain,
      tone: 'pos',
    });
  }

  // 5. Queue Service Reliability (Abandonment)
  const totalOutcome = input.passengersCompletedToday + input.passengersAbandonedToday;
  const abandonRatio = totalOutcome > 0 ? input.passengersAbandonedToday / totalOutcome : 0;
  if (input.passengersAbandonedToday >= 12 && abandonRatio > 0.28) {
    const pen = -0.55;
    negativeRaw += pen;
    factors.push({
      label: `Stranded rank queues (${Math.round(abandonRatio * 100)}% abandoned)`,
      delta: pen,
      tone: 'neg',
    });
  }

  // 6. Missed Loan Installments (Credit/Supplier Reputation — recorded transparently,
  // avoiding double-penalizing since loans.ts already applies the primary default penalty)
  if (input.missedLoanInstallmentsToday > 0) {
    const pen = -0.25;
    negativeRaw += pen;
    factors.push({
      label: 'Missed commercial debt installment',
      delta: pen,
      tone: 'neg',
    });
  }

  // 7. Infrastructure Polish (Rank Shelters, Wash Bays, Marshals)
  if (input.dailyReputationPolish > 0) {
    const gain = Math.min(0.45, input.dailyReputationPolish);
    positiveRaw += gain;
    factors.push({
      label: 'Clean rank infrastructure & amenities',
      delta: Number(gain.toFixed(2)),
      tone: 'pos',
    });
  }

  // 8. High-Expectation Flagship Bar (NO passive decay — ONLY triggers when a Rep 86+ operator lets standards slip!)
  if (
    input.currentReputation >= 86 &&
    (input.avgFleetConditionPct < 72 || input.activeVehicleDefectCount > 0 || input.avgStaffFatigue > 76)
  ) {
    const pen = -0.40;
    negativeRaw += pen;
    factors.push({
      label: 'Flagship standard expectation (86+ Rep expects 72%+ upkeep & zero defects)',
      delta: pen,
      tone: 'neg',
    });
  }

  // Apply positives through diminishing curve, then negatives through expectation curve
  let nextRep = input.currentReputation;
  if (positiveRaw > 0) {
    nextRep = applyConductReputationDelta(nextRep, positiveRaw, 'conduct_daily');
  }
  if (negativeRaw < 0) {
    nextRep = applyConductReputationDelta(nextRep, negativeRaw, 'conduct_daily');
  }

  const netDelta = roundCurrency(nextRep - input.currentReputation);
  let conductTier: DailyReputationConductResult['conductTier'] = 'Trusted Operator';
  if (nextRep >= 84 && negativeRaw === 0) {
    conductTier = 'Flagship Standard';
  } else if (negativeRaw <= -1.2 || nextRep < 48) {
    conductTier = 'At Risk';
  } else if (negativeRaw < 0) {
    conductTier = 'Mixed Conduct';
  }

  return {
    netDelta,
    newReputation: nextRep,
    conductTier,
    factors,
  };
}
