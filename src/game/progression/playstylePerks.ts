import { roundCurrency } from '../economy/finance';
import type { CompanyPhilosophyId } from '../story/types';

export type PlaystyleBadgeId =
  | 'high_volume_king'
  | 'quantum_executive'
  | 'harare_industrialist'
  | 'greater_harare_titan'
  | 'hcoa_statesman';

export interface PlaystyleBadgeDef {
  id: PlaystyleBadgeId;
  title: string;
  playstyleLabel: string;
  requirementText: string;
  perkSummary: string;
  rewardCash: number;
  rewardReputation: number;
}

export interface PlaystyleState {
  unlockedBadgeIds: PlaystyleBadgeId[];
}

export interface PlaystyleAggregatePerks {
  demandBonusRatio: number;
  maintenanceDiscountRatio: number;
  boardingSpeedBonus: number;
  fuelDiscountBonus: number;
  rankFeeDiscountBonus: number;
}

export const PLAYSTYLE_BADGES: readonly PlaystyleBadgeDef[] = [
  {
    id: 'high_volume_king',
    title: 'High-Volume Commuter King',
    playstyleLabel: 'Mass Transit',
    requirementText: 'Complete 350+ passenger journeys across Harare',
    perkSummary: '+5% boarding speed across all bays',
    rewardCash: 400,
    rewardReputation: 3,
  },
  {
    id: 'quantum_executive',
    title: 'Executive Quantum Specialist',
    playstyleLabel: 'Premium Fleet',
    requirementText: 'Operate 2+ Newer HiAce Quantum flagships at Reputation 70+',
    perkSummary: '+4% commuter demand across all corridors',
    rewardCash: 500,
    rewardReputation: 4,
  },
  {
    id: 'harare_industrialist',
    title: 'Harare Fleet Industrialist',
    playstyleLabel: 'Infrastructure',
    requirementText: 'Operate 3+ built facilities and Central Rank Level 2+',
    perkSummary: '-8% daily fleet & facility maintenance',
    rewardCash: 600,
    rewardReputation: 3,
  },
  {
    id: 'greater_harare_titan',
    title: 'Greater Harare Network Titan',
    playstyleLabel: 'Metropolitan',
    requirementText: 'Unlock 10+ Harare districts & complete 8+ off-screen highway trips',
    perkSummary: '-6% fleet fuel burn across metropolitan corridors',
    rewardCash: 750,
    rewardReputation: 4,
  },
  {
    id: 'hcoa_statesman',
    title: 'Harare Transport Statesman',
    playstyleLabel: 'Industry Politics',
    requirementText: 'Earn a seat on the HCOA Executive Council',
    perkSummary: '-8% additional daily rank fees',
    rewardCash: 500,
    rewardReputation: 4,
  },
];

export function createInitialPlaystyleState(): PlaystyleState {
  return { unlockedBadgeIds: [] };
}

export function clonePlaystyleState(state: PlaystyleState): PlaystyleState {
  return { unlockedBadgeIds: [...state.unlockedBadgeIds] };
}

export function evaluatePlaystyleBadges(params: {
  state: PlaystyleState;
  totalCompletedJourneys: number;
  quantumCount: number;
  reputation: number;
  operationalStructuresCount: number;
  rankLevel: number;
  unlockedDistrictsCount: number;
  offscreenTripsCompleted: number;
  isCouncilSeat: boolean;
}): {
  newlyUnlocked: PlaystyleBadgeDef[];
  cashReward: number;
  repReward: number;
} {
  const {
    state,
    totalCompletedJourneys,
    quantumCount,
    reputation,
    operationalStructuresCount,
    rankLevel,
    unlockedDistrictsCount,
    offscreenTripsCompleted,
    isCouncilSeat,
  } = params;

  const checks: Record<PlaystyleBadgeId, boolean> = {
    high_volume_king: totalCompletedJourneys >= 350,
    quantum_executive: quantumCount >= 2 && reputation >= 70,
    harare_industrialist: operationalStructuresCount >= 3 && rankLevel >= 2,
    greater_harare_titan: unlockedDistrictsCount >= 10 && offscreenTripsCompleted >= 8,
    hcoa_statesman: isCouncilSeat,
  };

  const newlyUnlocked: PlaystyleBadgeDef[] = [];
  let cashReward = 0;
  let repReward = 0;

  for (const badge of PLAYSTYLE_BADGES) {
    if (!state.unlockedBadgeIds.includes(badge.id) && checks[badge.id]) {
      state.unlockedBadgeIds.push(badge.id);
      newlyUnlocked.push(badge);
      cashReward = roundCurrency(cashReward + badge.rewardCash);
      repReward = roundCurrency(repReward + badge.rewardReputation);
    }
  }

  return { newlyUnlocked, cashReward, repReward };
}

export function computePlaystylePerks(
  philosophy: CompanyPhilosophyId,
  state: PlaystyleState
): PlaystyleAggregatePerks {
  let demandBonusRatio = 0;
  let maintenanceDiscountRatio = 0;
  let boardingSpeedBonus = 0;
  let fuelDiscountBonus = 0;
  let rankFeeDiscountBonus = 0;

  if (philosophy === 'commuter_champion') demandBonusRatio += 0.06;
  if (philosophy === 'fleet_industrialist') maintenanceDiscountRatio += 0.10;
  if (philosophy === 'crew_cooperative') boardingSpeedBonus += 0.08;

  if (state.unlockedBadgeIds.includes('high_volume_king')) boardingSpeedBonus += 0.05;
  if (state.unlockedBadgeIds.includes('quantum_executive')) demandBonusRatio += 0.04;
  if (state.unlockedBadgeIds.includes('harare_industrialist')) maintenanceDiscountRatio += 0.08;
  if (state.unlockedBadgeIds.includes('greater_harare_titan')) fuelDiscountBonus += 0.06;
  if (state.unlockedBadgeIds.includes('hcoa_statesman')) rankFeeDiscountBonus += 0.08;

  return {
    demandBonusRatio: Number(demandBonusRatio.toFixed(3)),
    maintenanceDiscountRatio: Number(Math.min(0.25, maintenanceDiscountRatio).toFixed(3)),
    boardingSpeedBonus: Number(boardingSpeedBonus.toFixed(3)),
    fuelDiscountBonus: Number(fuelDiscountBonus.toFixed(3)),
    rankFeeDiscountBonus: Number(rankFeeDiscountBonus.toFixed(3)),
  };
}
