import { roundCurrency } from '../economy/finance';
import type { RouteRuntimeState } from '../routes/routeManager';
import type { FleetVehicle } from '../vehicles/types';

export type EntrepreneurTierId =
  | 'hustler'
  | 'the_operator'
  | 'fleet_boss'
  | 'harare_baron'
  | 'transport_magnate';

export interface EntrepreneurTierSpec {
  id: EntrepreneurTierId;
  rankIndex: number; // 1..5
  title: string;
  tagline: string;
  minFleetCount: number;
  minOwnedRoutes: number;
  minReputation: number;
  minLifetimeRevenue: number;
  minRankLevel: 1 | 2 | 3;
  cashBonusOnReach: number;
  creditLimitBonusPct: number;
  perks: string[];
}

export interface EmpireMilestone {
  id: string;
  title: string;
  description: string;
  rewardCash: number;
  rewardReputation: number;
  completed: boolean;
  completedOnDay: number | null;
}

export interface ProgressionState {
  currentTierId: EntrepreneurTierId;
  highestTierReachedIndex: number;
  claimedTierIds: EntrepreneurTierId[];
  milestones: EmpireMilestone[];
  totalRewardsEarned: number;
}

export const ENTREPRENEUR_TIERS: readonly EntrepreneurTierSpec[] = [
  {
    id: 'hustler',
    rankIndex: 1,
    title: 'Hustler',
    tagline: 'First kombi on the street, learning the Mbare rhythm.',
    minFleetCount: 1,
    minOwnedRoutes: 1,
    minReputation: 0,
    minLifetimeRevenue: 0,
    minRankLevel: 1,
    cashBonusOnReach: 0,
    creditLimitBonusPct: 0,
    perks: ['Starter Harare Central Rank access', 'Core corridor operations'],
  },
  {
    id: 'the_operator',
    rankIndex: 2,
    title: 'The Operator',
    tagline: 'Running an established multi-corridor Harare fleet.',
    minFleetCount: 3,
    minOwnedRoutes: 3,
    minReputation: 55,
    minLifetimeRevenue: 0,
    minRankLevel: 1,
    cashBonusOnReach: 0,
    creditLimitBonusPct: 5,
    perks: ['+5% Harare Sacco credit limit', 'Multi-corridor route licensing'],
  },
  {
    id: 'fleet_boss',
    rankIndex: 3,
    title: 'Fleet Boss',
    tagline: 'Expanding across suburbs with upgraded infrastructure.',
    minFleetCount: 4,
    minOwnedRoutes: 4,
    minReputation: 66,
    minLifetimeRevenue: 1500,
    minRankLevel: 2,
    cashBonusOnReach: 750,
    creditLimitBonusPct: 12,
    perks: ['+$750 expansion grant', '+12% commercial bank credit line', 'Expanded Rank L2 hub prestige'],
  },
  {
    id: 'harare_baron',
    rankIndex: 4,
    title: 'Harare Baron',
    tagline: 'Commanding all five corridors with a major commuter terminal.',
    minFleetCount: 6,
    minOwnedRoutes: 5,
    minReputation: 74,
    minLifetimeRevenue: 5000,
    minRankLevel: 3,
    cashBonusOnReach: 1800,
    creditLimitBonusPct: 20,
    perks: ['+$1,800 municipal partnership bonus', '+20% credit limit', 'Full 5-corridor Harare network mastery'],
  },
  {
    id: 'transport_magnate',
    rankIndex: 5,
    title: 'Transport Magnate',
    tagline: 'Harare’s undisputed commuter mobility empire.',
    minFleetCount: 8,
    minOwnedRoutes: 5,
    minReputation: 84,
    minLifetimeRevenue: 12000,
    minRankLevel: 3,
    cashBonusOnReach: 4000,
    creditLimitBonusPct: 30,
    perks: ['+$4,000 Harare Transport Magnate Trophy Grant', '+30% credit limit', 'Peak commuter brand authority'],
  },
];

export function getTierSpecById(id: EntrepreneurTierId): EntrepreneurTierSpec {
  return ENTREPRENEUR_TIERS.find((t) => t.id === id) ?? ENTREPRENEUR_TIERS[0];
}

export function createInitialProgressionState(startAsHustler = false): ProgressionState {
  return {
    currentTierId: startAsHustler ? 'hustler' : 'the_operator',
    highestTierReachedIndex: startAsHustler ? 1 : 2,
    claimedTierIds: startAsHustler ? ['hustler'] : ['hustler', 'the_operator'],
    totalRewardsEarned: 0,
    milestones: [
      ...(startAsHustler
        ? [
            {
              id: 'ms_first_second_route',
              title: 'Breaking Out of Bay 1',
              description: 'License your 2nd Harare commuter corridor (Glen View, Warren Park, or Avondale).',
              rewardCash: 250,
              rewardReputation: 2,
              completed: false,
              completedOnDay: null,
            },
            {
              id: 'ms_second_kombi',
              title: 'Two Keys on the Board',
              description: 'Purchase and deploy your 2nd company kombi.',
              rewardCash: 350,
              rewardReputation: 3,
              completed: false,
              completedOnDay: null,
            },
          ]
        : []),
      {
        id: 'ms_expand_corridor',
        title: 'Corridor Expansion',
        description: 'Acquire a 4th Harare commuter corridor license.',
        rewardCash: 350,
        rewardReputation: 2,
        completed: false,
        completedOnDay: null,
      },
      {
        id: 'ms_rank_l2',
        title: 'Organized Terminal',
        description: 'Upgrade Harare Central Rank to Level 2 or higher.',
        rewardCash: 500,
        rewardReputation: 3,
        completed: false,
        completedOnDay: null,
      },
      {
        id: 'ms_build_facility',
        title: 'Harare Infrastructure',
        description: 'Complete construction of at least 1 operational depot structure.',
        rewardCash: 300,
        rewardReputation: 2,
        completed: false,
        completedOnDay: null,
      },
      {
        id: 'ms_hire_mechanic',
        title: 'In-House Technical Crew',
        description: 'Recruit a Depot Mechanic to lower fleet wear & repair costs.',
        rewardCash: 250,
        rewardReputation: 2,
        completed: false,
        completedOnDay: null,
      },
      {
        id: 'ms_fleet_four',
        title: 'Growing Fleet',
        description: 'Operate 4 or more kombis across Harare.',
        rewardCash: 450,
        rewardReputation: 2,
        completed: false,
        completedOnDay: null,
      },
      {
        id: 'ms_serve_500_pax',
        title: 'Commuter Backbone',
        description: 'Complete 500 lifetime passenger journeys.',
        rewardCash: 600,
        rewardReputation: 3,
        completed: false,
        completedOnDay: null,
      },
      {
        id: 'ms_all_five_routes',
        title: 'All Roads of Harare',
        description: 'Own operating licenses on all 5 Harare commuter corridors.',
        rewardCash: 1000,
        rewardReputation: 4,
        completed: false,
        completedOnDay: null,
      },
    ],
  };
}

export function cloneProgressionState(state: ProgressionState): ProgressionState {
  return {
    currentTierId: state.currentTierId,
    highestTierReachedIndex: state.highestTierReachedIndex,
    claimedTierIds: [...state.claimedTierIds],
    milestones: state.milestones.map((m) => ({ ...m })),
    totalRewardsEarned: state.totalRewardsEarned,
  };
}

export function evaluateProgression(params: {
  state: ProgressionState;
  fleet: readonly FleetVehicle[];
  routeStates: readonly RouteRuntimeState[];
  reputation: number;
  lifetimeRevenue: number;
  rankLevel: 1 | 2 | 3;
  operationalStructuresCount: number;
  hasDepotMechanic: boolean;
  totalCompletedJourneys: number;
  currentDay: number;
}): {
  tierChangedTo: EntrepreneurTierSpec | null;
  newlyCompletedMilestones: EmpireMilestone[];
  cashRewardTotal: number;
  reputationRewardTotal: number;
} {
  const {
    state,
    fleet,
    routeStates,
    reputation,
    lifetimeRevenue,
    rankLevel,
    operationalStructuresCount,
    hasDepotMechanic,
    totalCompletedJourneys,
    currentDay,
  } = params;

  const ownedRoutes = routeStates.filter((r) => r.owned).length;
  let cashRewardTotal = 0;
  let reputationRewardTotal = 0;
  let tierChangedTo: EntrepreneurTierSpec | null = null;
  const newlyCompletedMilestones: EmpireMilestone[] = [];

  // 1. Evaluate Entrepreneurial Tier promotion
  let bestTier = ENTREPRENEUR_TIERS[0];
  for (const tier of ENTREPRENEUR_TIERS) {
    if (
      fleet.length >= tier.minFleetCount &&
      ownedRoutes >= tier.minOwnedRoutes &&
      reputation >= tier.minReputation &&
      lifetimeRevenue >= tier.minLifetimeRevenue &&
      rankLevel >= tier.minRankLevel
    ) {
      bestTier = tier;
    }
  }

  if (bestTier.rankIndex > state.highestTierReachedIndex) {
    state.highestTierReachedIndex = bestTier.rankIndex;
    state.currentTierId = bestTier.id;
    tierChangedTo = bestTier;
    if (!state.claimedTierIds.includes(bestTier.id)) {
      state.claimedTierIds.push(bestTier.id);
      if (bestTier.cashBonusOnReach > 0) {
        cashRewardTotal = roundCurrency(cashRewardTotal + bestTier.cashBonusOnReach);
        state.totalRewardsEarned = roundCurrency(
          state.totalRewardsEarned + bestTier.cashBonusOnReach
        );
      }
    }
  }

  // 2. Evaluate Empire Milestones & Goals
  const checks: Record<string, boolean> = {
    ms_first_second_route: ownedRoutes >= 2,
    ms_second_kombi: fleet.length >= 2,
    ms_expand_corridor: ownedRoutes >= 4,
    ms_rank_l2: rankLevel >= 2,
    ms_build_facility: operationalStructuresCount >= 1,
    ms_hire_mechanic: hasDepotMechanic,
    ms_fleet_four: fleet.length >= 4,
    ms_serve_500_pax: totalCompletedJourneys >= 500,
    ms_all_five_routes: ownedRoutes >= 5,
  };

  for (const ms of state.milestones) {
    if (!ms.completed && checks[ms.id]) {
      ms.completed = true;
      ms.completedOnDay = currentDay;
      newlyCompletedMilestones.push(ms);
      cashRewardTotal = roundCurrency(cashRewardTotal + ms.rewardCash);
      reputationRewardTotal = roundCurrency(reputationRewardTotal + ms.rewardReputation);
      state.totalRewardsEarned = roundCurrency(state.totalRewardsEarned + ms.rewardCash);
    }
  }

  return {
    tierChangedTo,
    newlyCompletedMilestones,
    cashRewardTotal,
    reputationRewardTotal,
  };
}
