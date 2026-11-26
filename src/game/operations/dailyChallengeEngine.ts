import { roundCurrency } from '../economy/finance';

export type DailyChallengeKind =
  | 'daily_passengers'
  | 'daily_trips'
  | 'daily_revenue'
  | 'daily_fleet_condition';

export interface DailyChallenge {
  id: string;
  day: number;
  title: string;
  description: string;
  kind: DailyChallengeKind;
  target: number;
  current: number;
  rewardCash: number;
  rewardReputation: number;
  completed: boolean;
  rewardClaimed: boolean;
}

export interface DailyOperatingReview {
  day: number;
  revenue: number;
  fixedCosts: number;
  operatingNet: number;
  passengersServed: number;
  tripsCompleted: number;
  topKombiName: string;
  topKombiRevenue: number;
  challengesCompleted: number;
}

export interface DailyOperationsState {
  activeDay: number;
  challenges: DailyChallenge[];
  totalChallengesCompleted: number;
  lastDayReview: DailyOperatingReview | null;
}

export interface DailyChallengeEvalResult {
  newlyCompleted: DailyChallenge[];
  totalCashReward: number;
  totalRepReward: number;
}

export function generateDailyChallengesForDay(params: {
  day: number;
  fleetCount: number;
  ownedRouteCount: number;
}): DailyChallenge[] {
  const { day, fleetCount, ownedRouteCount } = params;
  const scale = Math.max(1, Math.min(8, Math.round(fleetCount / 3)));

  const paxTarget = 35 * scale + ((day * 7) % 15);
  const revTarget = roundCurrency(110 * scale + ownedRouteCount * 15);
  const tripTarget = Math.max(2, 2 * scale + (day % 2));

  // Deterministic rotation across 3 distinct Harare daily operating rhythms
  const pattern = day % 3;
  if (pattern === 1) {
    return [
      {
        id: `dc-d${day}-pax`,
        day,
        title: 'Harare Commuter Rush Target',
        description: `Carry ${paxTarget} commuters across Harare before midnight.`,
        kind: 'daily_passengers',
        target: paxTarget,
        current: 0,
        rewardCash: roundCurrency(40 + scale * 16),
        rewardReputation: 0.8,
        completed: false,
        rewardClaimed: false,
      },
      {
        id: `dc-d${day}-cond`,
        day,
        title: 'Clean Roadworthy Fleet Standard',
        description: `Complete ${tripTarget} round-trips while keeping avg fleet condition >= 72%.`,
        kind: 'daily_fleet_condition',
        target: tripTarget,
        current: 0,
        rewardCash: roundCurrency(35 + scale * 14),
        rewardReputation: 0.8,
        completed: false,
        rewardClaimed: false,
      },
    ];
  }

  if (pattern === 2) {
    return [
      {
        id: `dc-d${day}-rev`,
        day,
        title: 'Daily Farebox Benchmark',
        description: `Collect US$${revTarget.toFixed(0)} in daily farebox revenue.`,
        kind: 'daily_revenue',
        target: revTarget,
        current: 0,
        rewardCash: roundCurrency(45 + scale * 18),
        rewardReputation: 0.8,
        completed: false,
        rewardClaimed: false,
      },
      {
        id: `dc-d${day}-trips`,
        day,
        title: 'Corridor Dispatch Cadence',
        description: `Complete ${tripTarget + 1} full round-trips across your routes today.`,
        kind: 'daily_trips',
        target: tripTarget + 1,
        current: 0,
        rewardCash: roundCurrency(38 + scale * 14),
        rewardReputation: 0.6,
        completed: false,
        rewardClaimed: false,
      },
    ];
  }

  return [
    {
      id: `dc-d${day}-pax`,
      day,
      title: 'Peak Hour Crowd Clear',
      description: `Transport ${paxTarget + 10} Harare passengers today.`,
      kind: 'daily_passengers',
      target: paxTarget + 10,
      current: 0,
      rewardCash: roundCurrency(48 + scale * 18),
      rewardReputation: 1.0,
      completed: false,
      rewardClaimed: false,
    },
    {
      id: `dc-d${day}-rev`,
      day,
      title: 'Strong Cashbox Close',
      description: `Reach US$${(revTarget + 25).toFixed(0)} in today's gross fare revenue.`,
      kind: 'daily_revenue',
      target: revTarget + 25,
      current: 0,
      rewardCash: roundCurrency(42 + scale * 16),
      rewardReputation: 0.8,
      completed: false,
      rewardClaimed: false,
    },
  ];
}

export function createInitialDailyOperationsState(
  day: number = 1,
  fleetCount: number = 3,
  ownedRouteCount: number = 3
): DailyOperationsState {
  return {
    activeDay: day,
    challenges: generateDailyChallengesForDay({ day, fleetCount, ownedRouteCount }),
    totalChallengesCompleted: 0,
    lastDayReview: null,
  };
}

export function cloneDailyOperationsState(state: DailyOperationsState): DailyOperationsState {
  return {
    activeDay: state.activeDay,
    challenges: state.challenges.map((c) => ({ ...c })),
    totalChallengesCompleted: state.totalChallengesCompleted,
    lastDayReview: state.lastDayReview ? { ...state.lastDayReview } : null,
  };
}

export function evaluateDailyChallenges(params: {
  state: DailyOperationsState;
  dailyPassengers: number;
  dailyTrips: number;
  dailyRevenue: number;
  avgFleetConditionPct: number;
}): DailyChallengeEvalResult {
  const { state, dailyPassengers, dailyTrips, dailyRevenue, avgFleetConditionPct } = params;
  const newlyCompleted: DailyChallenge[] = [];
  let totalCashReward = 0;
  let totalRepReward = 0;

  for (const ch of state.challenges) {
    if (ch.kind === 'daily_passengers') {
      ch.current = Math.floor(dailyPassengers);
    } else if (ch.kind === 'daily_trips') {
      ch.current = Math.floor(dailyTrips);
    } else if (ch.kind === 'daily_revenue') {
      ch.current = Math.floor(dailyRevenue);
    } else if (ch.kind === 'daily_fleet_condition') {
      ch.current = avgFleetConditionPct >= 72 ? Math.floor(dailyTrips) : 0;
    }

    if (!ch.rewardClaimed && ch.current >= ch.target) {
      ch.completed = true;
      ch.rewardClaimed = true;
      state.totalChallengesCompleted += 1;
      newlyCompleted.push({ ...ch });
      totalCashReward = roundCurrency(totalCashReward + ch.rewardCash);
      totalRepReward = roundCurrency(totalRepReward + ch.rewardReputation);
    }
  }

  return { newlyCompleted, totalCashReward, totalRepReward };
}
