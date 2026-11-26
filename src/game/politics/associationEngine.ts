import { roundCurrency } from '../economy/finance';

export type AssociationTierId = 'independent' | 'member' | 'council_seat';

export type AssociationActionId =
  | 'join_member'
  | 'join_council'
  | 'negotiate_fare_truce'
  | 'safety_audit_cert'
  | 'crew_retention_pact';

export interface AssociationTierSpec {
  id: AssociationTierId;
  title: string;
  dailyDuesUsd: number;
  joinFeeUsd: number;
  minStanding: number;
  rankFeeDiscountRatio: number;
  competitorShieldBonus: number;
  summary: string;
}

export interface AssociationState {
  tier: AssociationTierId;
  standing: number; // 0..100
  fareTruceUntilDay: number;
  lastTruceDay: number;
  lastSafetyAuditDay: number;
  lastRetentionPactDay: number;
  actionsTakenCount: number;
}

export interface AssociationActionResult {
  ok: boolean;
  cost: number;
  reputationDelta: number;
  standingDelta: number;
  moraleBoostAllStaff: number;
  fatigueReliefAllStaff: number;
  message: string;
  error?: string;
}

export const HCOA_TIER_SPECS: Record<AssociationTierId, AssociationTierSpec> = {
  independent: {
    id: 'independent',
    title: 'Independent Operator',
    dailyDuesUsd: 0,
    joinFeeUsd: 0,
    minStanding: 0,
    rankFeeDiscountRatio: 0,
    competitorShieldBonus: 0,
    summary: 'Zero association dues; full exposure to rank fees and rival corridor pressure.',
  },
  member: {
    id: 'member',
    title: 'HCOA Registered Member',
    dailyDuesUsd: 18,
    joinFeeUsd: 450,
    minStanding: 35,
    rankFeeDiscountRatio: 0.15,
    competitorShieldBonus: 0.04,
    summary: '-15% daily rank fees, +4% corridor demand stability & unlocks Fare Truce talks.',
  },
  council_seat: {
    id: 'council_seat',
    title: 'HCOA Executive Council',
    dailyDuesUsd: 36,
    joinFeeUsd: 1400,
    minStanding: 72,
    rankFeeDiscountRatio: 0.28,
    competitorShieldBonus: 0.1,
    summary: '-28% daily rank fees, +10% competitive demand shield & Harare industry leadership.',
  },
};

export function createInitialAssociationState(): AssociationState {
  return {
    tier: 'independent',
    standing: 42,
    fareTruceUntilDay: 0,
    lastTruceDay: -10,
    lastSafetyAuditDay: -10,
    lastRetentionPactDay: -10,
    actionsTakenCount: 0,
  };
}

export function cloneAssociationState(state: AssociationState): AssociationState {
  return { ...state };
}

export function getAssociationModifiers(
  state: AssociationState,
  currentDay: number
): {
  rankFeeDiscountRatio: number;
  demandStabilityBonus: number;
  dailyDuesUsd: number;
  fareTruceActive: boolean;
} {
  const spec = HCOA_TIER_SPECS[state.tier];
  const fareTruceActive = currentDay <= state.fareTruceUntilDay;
  return {
    rankFeeDiscountRatio: spec.rankFeeDiscountRatio,
    demandStabilityBonus: Number(
      (spec.competitorShieldBonus + (fareTruceActive ? 0.08 : 0)).toFixed(3)
    ),
    dailyDuesUsd: spec.dailyDuesUsd,
    fareTruceActive,
  };
}

export function executeAssociationAction(params: {
  state: AssociationState;
  actionId: AssociationActionId;
  availableCash: number;
  currentDay: number;
  avgFleetConditionPct: number;
}): AssociationActionResult {
  const { state, actionId, availableCash, currentDay, avgFleetConditionPct } = params;

  const fail = (error: string): AssociationActionResult => ({
    ok: false,
    cost: 0,
    reputationDelta: 0,
    standingDelta: 0,
    moraleBoostAllStaff: 0,
    fatigueReliefAllStaff: 0,
    message: '',
    error,
  });

  if (actionId === 'join_member') {
    if (state.tier !== 'independent') return fail('Already a registered HCOA member.');
    const spec = HCOA_TIER_SPECS.member;
    if (state.standing < spec.minStanding) {
      return fail(`Requires HCOA Standing ${spec.minStanding}+.`);
    }
    if (availableCash < spec.joinFeeUsd) {
      return fail(`Need US$${spec.joinFeeUsd} charter fee to join HCOA.`);
    }
    state.tier = 'member';
    state.standing = Math.min(100, state.standing + 10);
    state.actionsTakenCount += 1;
    return {
      ok: true,
      cost: spec.joinFeeUsd,
      reputationDelta: 3,
      standingDelta: 10,
      moraleBoostAllStaff: 0,
      fatigueReliefAllStaff: 0,
      message: 'Joined Harare Commuter Operators Association (-15% rank fees unlocked)!',
    };
  }

  if (actionId === 'join_council') {
    if (state.tier === 'council_seat') return fail('Already seated on HCOA Executive Council.');
    if (state.tier === 'independent') return fail('Become an HCOA Registered Member first.');
    const spec = HCOA_TIER_SPECS.council_seat;
    if (state.standing < spec.minStanding) {
      return fail(`Requires HCOA Standing ${spec.minStanding}+ (current: ${Math.round(state.standing)}).`);
    }
    if (availableCash < spec.joinFeeUsd) {
      return fail(`Need US$${spec.joinFeeUsd} for Executive Council nomination.`);
    }
    state.tier = 'council_seat';
    state.standing = Math.min(100, state.standing + 12);
    state.actionsTakenCount += 1;
    return {
      ok: true,
      cost: spec.joinFeeUsd,
      reputationDelta: 6,
      standingDelta: 12,
      moraleBoostAllStaff: 4,
      fatigueReliefAllStaff: 0,
      message: 'Elected to HCOA Executive Council (-28% rank fees & +10% competitive shield)!',
    };
  }

  if (actionId === 'negotiate_fare_truce') {
    if (state.tier === 'independent') {
      return fail('Join HCOA Registered Membership before brokering a Fare Truce.');
    }
    if (currentDay - state.lastTruceDay < 3) {
      return fail(`Fare Truce cooldown active (available again Day ${state.lastTruceDay + 3}).`);
    }
    const cost = 180;
    if (availableCash < cost) return fail(`Need US$${cost} to host association fare truce talks.`);
    state.lastTruceDay = currentDay;
    state.fareTruceUntilDay = currentDay + 3;
    state.standing = Math.min(100, state.standing + 8);
    state.actionsTakenCount += 1;
    return {
      ok: true,
      cost,
      reputationDelta: 2,
      standingDelta: 8,
      moraleBoostAllStaff: 0,
      fatigueReliefAllStaff: 0,
      message: 'Brokered 3-day Harare Corridor Fare Truce (+8% demand stability, +8 HCOA Standing)!',
    };
  }

  if (actionId === 'safety_audit_cert') {
    if (currentDay - state.lastSafetyAuditDay < 4) {
      return fail(`Safety Audit cooldown active (available Day ${state.lastSafetyAuditDay + 4}).`);
    }
    if (avgFleetConditionPct < 70) {
      return fail(`Fleet avg condition must be 70%+ to pass municipal inspection (now ${Math.round(avgFleetConditionPct)}%).`);
    }
    const cost = 140;
    if (availableCash < cost) return fail(`Need US$${cost} for municipal roadworthiness certification.`);
    state.lastSafetyAuditDay = currentDay;
    state.standing = Math.min(100, state.standing + 10);
    state.actionsTakenCount += 1;
    return {
      ok: true,
      cost,
      reputationDelta: 4,
      standingDelta: 10,
      moraleBoostAllStaff: 2,
      fatigueReliefAllStaff: 0,
      message: 'Passed Municipal Safety Audit (+4 Reputation, +10 HCOA Standing)!',
    };
  }

  if (actionId === 'crew_retention_pact') {
    if (currentDay - state.lastRetentionPactDay < 3) {
      return fail(`Crew Retention Pact cooldown active (available Day ${state.lastRetentionPactDay + 3}).`);
    }
    const cost = 160;
    if (availableCash < cost) return fail(`Need US$${cost} to fund crew retention bonuses.`);
    state.lastRetentionPactDay = currentDay;
    state.standing = Math.min(100, state.standing + 6);
    state.actionsTakenCount += 1;
    return {
      ok: true,
      cost,
      reputationDelta: 1.5,
      standingDelta: 6,
      moraleBoostAllStaff: 10,
      fatigueReliefAllStaff: 10,
      message: 'Signed Crew Retention Pact (+10 Morale, -10 Fatigue across all staff, blocks rival poaching)!',
    };
  }

  return fail('Unknown association action.');
}

export function roundStanding(val: number): number {
  return Math.max(0, Math.min(100, roundCurrency(val)));
}
