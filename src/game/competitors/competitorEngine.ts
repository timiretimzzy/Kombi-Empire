import { roundCurrency } from '../economy/finance';
import { getRouteById, HARARE_ROUTES } from '../routes/harareRoutes';
import type { RouteRuntimeState } from '../routes/routeManager';
import { SeededRng, type SeededRngState } from '../simulation/prng';
import type { FleetVehicle } from '../vehicles/types';
import { INITIAL_COMPETITORS, type CompetitorOperator } from './types';

export type RivalRelationship = 'hostile' | 'tense' | 'neutral' | 'cooperative';

export type CompetitiveActionId =
  | 'service_blitz'
  | 'rank_access_invest'
  | 'negotiate_truce'
  | 'hcoa_territory_petition'
  | 'invade_rival_corridor'
  | 'fare_match';

export interface ActiveCompetitor extends CompetitorOperator {
  routeFares: Record<string, number>;
  dailyRevenueEstimate: number;
  aggressiveness: number; // 0.3..1.0
  fleetQuality: number; // 40..98
  reliabilityScore: number; // 45..98
  financialStrength: number; // 0..100 (0 => insolvent & exits routes)
  relationship: RivalRelationship;
  insolvent: boolean;
  lastActionNote: string;
}

export interface CorridorDispute {
  id: string;
  routeId: string;
  routeName: string;
  rivalId: string;
  rivalName: string;
  startedDay: number;
  kind: 'route_invasion' | 'fare_war' | 'rank_bay_squeeze';
  summary: string;
  resolved: boolean;
}

export interface CorridorCompetitiveBoost {
  routeId: string;
  serviceBlitzUntilDay: number;
  rankAccessUntilDay: number;
  invasionPushUntilDay: number;
  truceRivalIds: string[];
}

export interface CorridorMarketSummary {
  routeId: string;
  playerSharePct: number;
  competitorSharePct: number;
  demandPressureMultiplier: number; // 0.68..1.25 fed into passengerSystem
  lowestRivalFare: number | null;
  leadingOperatorName: string;
  activeRivalNames: string[];
  threatLevel: 'low' | 'moderate' | 'high';
  shareDrivers: string[];
  disputedByRivalName: string | null;
}

export interface CompetitorMarketState {
  rngState: SeededRngState;
  operators: ActiveCompetitor[];
  corridorMarkets: Record<string, CorridorMarketSummary>;
  disputes: CorridorDispute[];
  corridorBoosts: Record<string, CorridorCompetitiveBoost>;
  nextDisputeSeq: number;
  lastEvaluatedDay: number;
}

export const COMPETITIVE_ACTION_SPECS: Record<
  CompetitiveActionId,
  { label: string; cost: number; description: string }
> = {
  service_blitz: {
    label: 'Express Service Quality Push',
    cost: 110,
    description: '+15% corridor competitiveness for 3 days & +2 Rep.',
  },
  rank_access_invest: {
    label: 'Secure Prime Loading Bay Access',
    cost: 160,
    description: '+12% loading share advantage on this corridor for 5 days.',
  },
  negotiate_truce: {
    label: 'Negotiate Rival Corridor Truce',
    cost: 95,
    description: 'Improves rival relationship to cooperative & resolves active fare/route dispute.',
  },
  hcoa_territory_petition: {
    label: 'HCOA Territory Petition',
    cost: 120,
    description: 'Uses Harare association influence to push invading rival off this corridor.',
  },
  invade_rival_corridor: {
    label: 'Launch Corridor Takeover Blitz',
    cost: 140,
    description: '+18% aggressive share push for 4 days & weakens entrenched rivals financially.',
  },
  fare_match: {
    label: 'Match Lowest Rival Fare',
    cost: 0,
    description: 'Matches the cheapest competing operator fare on this corridor immediately.',
  },
};

const EXTENDED_HARARE_RIVALS: CompetitorOperator[] = [
  ...INITIAL_COMPETITORS,
  {
    id: 'comp-chitungwiza-syndicate',
    name: 'Chitungwiza Express Syndicate',
    liveryColor: '#c75b39',
    strategy: 'volume',
    fleetCount: 5,
    reputation: 64,
    primaryRouteIds: ['chitungwiza-cbd', 'epworth-cbd', 'mbare-cbd'],
  },
  {
    id: 'comp-highfield-coop',
    name: 'Highfield Independent Co-op',
    liveryColor: '#2c7da0',
    strategy: 'discount',
    fleetCount: 3,
    reputation: 58,
    primaryRouteIds: ['warren-park-cbd', 'highfield-cbd', 'glen-view-cbd'],
  },
];

export function createInitialCompetitorMarketState(
  seed: number = 20260606
): CompetitorMarketState {
  const rng = new SeededRng(seed);
  const operators: ActiveCompetitor[] = EXTENDED_HARARE_RIVALS.map((c) => {
    const routeFares: Record<string, number> = {};
    for (const rid of c.primaryRouteIds) {
      const r = getRouteById(rid);
      if (!r) continue;
      const factor =
        c.strategy === 'discount' ? 0.9 : c.strategy === 'premium' ? 1.15 : 1.0;
      routeFares[rid] = roundCurrency(
        Math.max(r.minFare, Math.min(r.maxFare, r.baseFare * factor))
      );
    }
    return {
      ...c,
      primaryRouteIds: [...c.primaryRouteIds],
      routeFares,
      dailyRevenueEstimate: c.fleetCount * 220,
      aggressiveness:
        c.id === 'comp-chitungwiza-syndicate'
          ? 0.88
          : c.strategy === 'discount'
            ? 0.82
            : c.strategy === 'volume'
              ? 0.68
              : 0.48,
      fleetQuality: c.strategy === 'premium' ? 91 : c.strategy === 'volume' ? 68 : 56,
      reliabilityScore: c.strategy === 'premium' ? 88 : c.strategy === 'volume' ? 72 : 60,
      financialStrength: c.strategy === 'premium' ? 78 : c.strategy === 'volume' ? 72 : 55,
      relationship: c.strategy === 'discount' ? 'tense' : 'neutral',
      insolvent: false,
      lastActionNote:
        c.strategy === 'discount'
          ? 'Undercutting high-density commuter fares.'
          : c.strategy === 'premium'
            ? 'Running clean executive express shuttles.'
            : 'Flooding peak-hour departure slots.',
    };
  });

  return {
    rngState: rng.getState(),
    operators,
    corridorMarkets: {},
    disputes: [],
    corridorBoosts: {},
    nextDisputeSeq: 1,
    lastEvaluatedDay: 1,
  };
}

export function cloneCompetitorMarketState(
  state: CompetitorMarketState
): CompetitorMarketState {
  const corridorMarkets: Record<string, CorridorMarketSummary> = {};
  for (const [k, v] of Object.entries(state.corridorMarkets)) {
    corridorMarkets[k] = {
      ...v,
      activeRivalNames: [...v.activeRivalNames],
      shareDrivers: [...(v.shareDrivers ?? [])],
    };
  }
  const corridorBoosts: Record<string, CorridorCompetitiveBoost> = {};
  for (const [k, b] of Object.entries(state.corridorBoosts ?? {})) {
    corridorBoosts[k] = { ...b, truceRivalIds: [...b.truceRivalIds] };
  }
  return {
    rngState: { ...state.rngState },
    operators: state.operators.map((op) => ({
      ...op,
      primaryRouteIds: [...op.primaryRouteIds],
      routeFares: { ...op.routeFares },
    })),
    corridorMarkets,
    disputes: (state.disputes ?? []).map((d) => ({ ...d })),
    corridorBoosts,
    nextDisputeSeq: state.nextDisputeSeq ?? 1,
    lastEvaluatedDay: state.lastEvaluatedDay,
  };
}

function getBoost(state: CompetitorMarketState, routeId: string): CorridorCompetitiveBoost {
  if (!state.corridorBoosts) state.corridorBoosts = {};
  let b = state.corridorBoosts[routeId];
  if (!b) {
    b = {
      routeId,
      serviceBlitzUntilDay: 0,
      rankAccessUntilDay: 0,
      invasionPushUntilDay: 0,
      truceRivalIds: [],
    };
    state.corridorBoosts[routeId] = b;
  }
  return b;
}

/**
 * Recomputes deterministic corridor market share & real competitive demand pressure multipliers
 * based on fleet presence, vehicle condition/quality, reliability, fare, rank level, boosts, and reputation.
 */
export function evaluateCorridorMarkets(params: {
  state: CompetitorMarketState;
  routeStates: readonly RouteRuntimeState[];
  fleet: readonly FleetVehicle[];
  companyReputation: number;
  companyName: string;
  currentDay?: number;
  rankLevel?: 1 | 2 | 3;
  priceCutEventActive?: boolean;
}): Record<string, number> {
  const {
    state,
    routeStates,
    fleet,
    companyReputation,
    companyName,
    currentDay = 1,
    rankLevel = 1,
    priceCutEventActive = false,
  } = params;

  const demandMultipliers: Record<string, number> = {};
  const disputes = state.disputes ?? [];

  for (const route of HARARE_ROUTES) {
    const rs = routeStates.find((r) => r.routeId === route.id);
    const owned = Boolean(rs?.owned);
    const playerFare = rs?.currentFare ?? route.baseFare;
    const assignedHealthy = fleet.filter(
      (v) =>
        v.assignedRouteId === route.id &&
        v.status !== 'maintenance' &&
        v.status !== 'broken_down'
    );
    const playerFleetCount = assignedHealthy.length;
    const avgCondition =
      assignedHealthy.length > 0
        ? assignedHealthy.reduce((sum, v) => sum + v.condition, 0) / assignedHealthy.length
        : 75;

    const boost = state.corridorBoosts?.[route.id];
    const activeDispute = disputes.find((d) => d.routeId === route.id && !d.resolved);

    const rivals = state.operators.filter(
      (op) => !op.insolvent && op.primaryRouteIds.includes(route.id)
    );
    let rivalScoreTotal = 0;
    let lowestRivalFare: number | null = null;
    let topRivalName = '';
    let topRivalScore = -1;

    for (const op of rivals) {
      const baseOpFare = op.routeFares[route.id] ?? route.baseFare;
      const effectiveRivalFare = priceCutEventActive
        ? roundCurrency(Math.max(route.minFare, baseOpFare - 0.25))
        : baseOpFare;

      if (lowestRivalFare === null || effectiveRivalFare < lowestRivalFare) {
        lowestRivalFare = effectiveRivalFare;
      }

      const rivalPresence = Math.max(1, op.fleetCount / Math.max(1, op.primaryRouteIds.length));
      const priceEdge = route.baseFare / Math.max(0.5, effectiveRivalFare);
      const qualityEdge = 0.72 + ((op.fleetQuality ?? 70) / 100) * 0.48;
      const repEdge = 0.7 + (op.reputation / 100) * 0.55;
      const truceFactor = boost?.truceRivalIds.includes(op.id) ? 0.85 : 1.0;
      const score = rivalPresence * priceEdge * qualityEdge * repEdge * truceFactor;
      rivalScoreTotal += score;
      if (score > topRivalScore) {
        topRivalScore = score;
        topRivalName = op.name;
      }
    }

    const playerPriceEdge = route.baseFare / Math.max(0.5, playerFare);
    const playerQualityEdge = 0.72 + (Math.max(20, Math.min(100, avgCondition)) / 100) * 0.48;
    const playerRepEdge = 0.7 + (Math.max(10, Math.min(100, companyReputation)) / 100) * 0.6;
    const rankTerminalBonus = 1 + (rankLevel - 1) * 0.08;
    let boostMult = 1.0;
    const shareDrivers: string[] = [];

    if (playerFleetCount > 0) {
      shareDrivers.push(`${playerFleetCount} active kombi(s) (avg ${Math.round(avgCondition)}% condition)`);
    } else if (owned) {
      shareDrivers.push('No kombis currently running this corridor');
    }

    if (boost && boost.serviceBlitzUntilDay >= currentDay) {
      boostMult += 0.15;
      shareDrivers.push('Express Service Push (+15%)');
    }
    if (boost && boost.rankAccessUntilDay >= currentDay) {
      boostMult += 0.12;
      shareDrivers.push('Prime Loading Bay Access (+12%)');
    }
    if (boost && boost.invasionPushUntilDay >= currentDay) {
      boostMult += 0.18;
      shareDrivers.push('Corridor Takeover Blitz (+18%)');
    }
    if (activeDispute) {
      shareDrivers.push(`Active dispute with ${activeDispute.rivalName}`);
    }

    const playerScore = owned
      ? Math.max(0.4, playerFleetCount * 1.4 + 0.55) *
        playerPriceEdge *
        playerQualityEdge *
        playerRepEdge *
        rankTerminalBonus *
        boostMult
      : 0;

    const totalScore = Math.max(0.01, playerScore + rivalScoreTotal);
    const playerSharePct = Math.round((playerScore / totalScore) * 100);
    const competitorSharePct = Math.max(0, 100 - playerSharePct);

    // Real bounded demand pressure [0.70..1.25] directly affecting passenger arrival & capture
    let demandMult = 1.0;
    if (owned && lowestRivalFare !== null) {
      const fareGap = lowestRivalFare - playerFare;
      demandMult += Math.max(-0.18, Math.min(0.15, fareGap * 0.25));
      demandMult += ((companyReputation - 60) / 100) * 0.14;
      demandMult += (boostMult - 1.0) * 0.65;
      if (priceCutEventActive) demandMult -= 0.08;
      if (activeDispute) demandMult -= 0.06;
    } else if (owned && rivals.length === 0) {
      demandMult = 1.12;
      shareDrivers.push('Uncontested corridor monopoly (+12% demand)');
    }

    const clampedMult = Number(Math.max(0.7, Math.min(1.25, demandMult)).toFixed(3));
    demandMultipliers[route.id] = clampedMult;

    const threatLevel: 'low' | 'moderate' | 'high' =
      activeDispute || (rivals.length >= 2 && playerSharePct < 45)
        ? 'high'
        : rivals.length >= 1 && playerSharePct < 60
          ? 'moderate'
          : 'low';

    state.corridorMarkets[route.id] = {
      routeId: route.id,
      playerSharePct,
      competitorSharePct,
      demandPressureMultiplier: clampedMult,
      lowestRivalFare,
      leadingOperatorName:
        playerScore >= topRivalScore && owned
          ? companyName
          : topRivalName || companyName,
      activeRivalNames: rivals.map((r) => r.name),
      threatLevel,
      shareDrivers,
      disputedByRivalName: activeDispute?.rivalName ?? null,
    };
  }

  return demandMultipliers;
}

/**
 * Executes a player competitive action on an owned corridor.
 */
export function applyCompetitiveAction(params: {
  state: CompetitorMarketState;
  routeId: string;
  actionId: CompetitiveActionId;
  currentDay: number;
  hcoaMember: boolean;
}): { ok: boolean; cost: number; reputationDelta: number; message: string; error?: string; targetFare?: number } {
  const { state, routeId, actionId, currentDay, hcoaMember } = params;
  const route = getRouteById(routeId);
  if (!route) return { ok: false, cost: 0, reputationDelta: 0, message: '', error: 'Route not found.' };
  const spec = COMPETITIVE_ACTION_SPECS[actionId];
  const boost = getBoost(state, routeId);
  const rivals = state.operators.filter((op) => !op.insolvent && op.primaryRouteIds.includes(routeId));

  if (actionId === 'service_blitz') {
    boost.serviceBlitzUntilDay = Math.max(boost.serviceBlitzUntilDay, currentDay + 3);
    return {
      ok: true,
      cost: spec.cost,
      reputationDelta: 2,
      message: `Launched 3-day Express Service Push on ${route.name} (+15% competitiveness, +2 Rep).`,
    };
  }

  if (actionId === 'rank_access_invest') {
    boost.rankAccessUntilDay = Math.max(boost.rankAccessUntilDay, currentDay + 5);
    return {
      ok: true,
      cost: spec.cost,
      reputationDelta: 1,
      message: `Secured prime front loading bay priority on ${route.name} for 5 days (+12% share).`,
    };
  }

  if (actionId === 'negotiate_truce') {
    if (rivals.length === 0) {
      return { ok: false, cost: 0, reputationDelta: 0, message: '', error: 'No active rivals on this corridor.' };
    }
    const target = rivals[0];
    target.relationship = 'cooperative';
    if (!boost.truceRivalIds.includes(target.id)) boost.truceRivalIds.push(target.id);
    for (const d of state.disputes) {
      if (d.routeId === routeId && !d.resolved) d.resolved = true;
    }
    target.lastActionNote = `Agreed to cooperative timetable with player on ${route.name}.`;
    return {
      ok: true,
      cost: spec.cost,
      reputationDelta: 1.5,
      message: `Negotiated corridor timetable truce with ${target.name} on ${route.name}.`,
    };
  }

  if (actionId === 'hcoa_territory_petition') {
    if (!hcoaMember) {
      return {
        ok: false,
        cost: 0,
        reputationDelta: 0,
        message: '',
        error: 'Join the Harare Commuter Operators Association (HCOA) first to file territory petitions.',
      };
    }
    if (rivals.length === 0) {
      return { ok: false, cost: 0, reputationDelta: 0, message: '', error: 'No competing rival to petition on this corridor.' };
    }
    const invader = rivals.find((r) => r.primaryRouteIds.length > 1) ?? rivals[0];
    if (invader.primaryRouteIds.length > 1) {
      invader.primaryRouteIds = invader.primaryRouteIds.filter((id) => id !== routeId);
      delete invader.routeFares[routeId];
      invader.lastActionNote = `Withdrew from ${route.name} after HCOA territory ruling.`;
    } else {
      invader.financialStrength = Math.max(0, invader.financialStrength - 20);
    }
    for (const d of state.disputes) {
      if (d.routeId === routeId && !d.resolved) d.resolved = true;
    }
    return {
      ok: true,
      cost: spec.cost,
      reputationDelta: 1,
      message: `HCOA upheld your corridor petition — ${invader.name} backed off ${route.name}!`,
    };
  }

  if (actionId === 'invade_rival_corridor') {
    boost.invasionPushUntilDay = Math.max(boost.invasionPushUntilDay, currentDay + 4);
    let weakenedName = 'rivals';
    for (const r of rivals) {
      r.financialStrength = Math.max(0, r.financialStrength - 18);
      r.relationship = 'hostile';
      weakenedName = r.name;
      if (r.financialStrength <= 12 && r.primaryRouteIds.length > 1) {
        r.primaryRouteIds = r.primaryRouteIds.filter((id) => id !== routeId);
        r.lastActionNote = `Forced off ${route.name} by player's corridor blitz!`;
      } else if (r.financialStrength <= 0) {
        r.insolvent = true;
        r.primaryRouteIds = [];
        r.lastActionNote = 'Declared insolvent after prolonged Harare route war.';
      }
    }
    return {
      ok: true,
      cost: spec.cost,
      reputationDelta: 0.5,
      message: `Launched 4-day Corridor Takeover Blitz on ${route.name}, pressuring ${weakenedName}!`,
    };
  }

  // fare_match
  const market = state.corridorMarkets[routeId];
  if (!market || market.lowestRivalFare === null) {
    return { ok: false, cost: 0, reputationDelta: 0, message: '', error: 'No rival fare to match on this corridor.' };
  }
  return {
    ok: true,
    cost: 0,
    reputationDelta: 0.5,
    targetFare: market.lowestRivalFare,
    message: `Matched lowest rival fare of US$${market.lowestRivalFare.toFixed(2)} on ${route.name}.`,
  };
}

/**
 * Daily deterministic competitor adaptation: rivals invade lucrative corridors,
 * adjust fares, scale fleets, or exit corridors when financially stretched.
 */
export function runDailyCompetitorAdaptation(params: {
  state: CompetitorMarketState;
  routeStates: readonly RouteRuntimeState[];
  currentDay: number;
}): string[] {
  const { state, routeStates, currentDay } = params;
  const rng = new SeededRng(state.rngState);
  const headlines: string[] = [];
  if (!state.disputes) state.disputes = [];

  for (const op of state.operators) {
    if (op.insolvent) continue;

    // 1. Active route invasion: aggressive rival enters a profitable player-owned corridor!
    if (
      currentDay >= 3 &&
      op.aggressiveness >= 0.72 &&
      op.relationship !== 'cooperative' &&
      op.primaryRouteIds.length < 4 &&
      rng.nextFloat() < 0.24
    ) {
      const targetRs = routeStates.find(
        (rs) => rs.owned && rs.revenueToday > 120 && !op.primaryRouteIds.includes(rs.routeId)
      );
      if (targetRs) {
        const targetRoute = getRouteById(targetRs.routeId);
        if (targetRoute) {
          op.primaryRouteIds.push(targetRoute.id);
          op.routeFares[targetRoute.id] = roundCurrency(
            Math.max(targetRoute.minFare, targetRs.currentFare - (op.strategy === 'discount' ? 0.25 : 0))
          );
          op.lastActionNote = `Invaded ${targetRoute.name} targeting your commuter base!`;
          state.disputes.unshift({
            id: `disp-${state.nextDisputeSeq++}`,
            routeId: targetRoute.id,
            routeName: targetRoute.name,
            rivalId: op.id,
            rivalName: op.name,
            startedDay: currentDay,
            kind: 'route_invasion',
            summary: `${op.name} moved kombis onto ${targetRoute.name} at US$${op.routeFares[targetRoute.id].toFixed(2)}.`,
            resolved: false,
          });
          if (state.disputes.length > 12) state.disputes.length = 12;
          headlines.push(`Route Invasion: ${op.name} entered ${targetRoute.name} at US$${op.routeFares[targetRoute.id].toFixed(2)}!`);
        }
      }
    }

    // 2. Per-corridor fare & fleet dynamics
    for (const rid of op.primaryRouteIds) {
      const route = getRouteById(rid);
      const rs = routeStates.find((r) => r.routeId === rid);
      if (!route) continue;
      const curFare = op.routeFares[rid] ?? route.baseFare;
      const playerFare = rs?.currentFare ?? route.baseFare;

      if (op.strategy === 'discount' && rs?.owned && playerFare <= curFare && op.relationship !== 'cooperative') {
        const nextFare = roundCurrency(Math.max(route.minFare, curFare - 0.25));
        if (nextFare < curFare) {
          op.routeFares[rid] = nextFare;
          op.financialStrength = Math.max(10, op.financialStrength - 4);
          op.lastActionNote = `Cut ${route.name} fare to US$${nextFare.toFixed(2)} to defend budget riders.`;
          headlines.push(`${op.name} trimmed ${route.name} fare to US$${nextFare.toFixed(2)}.`);
        }
      } else if (op.strategy === 'premium' && rng.nextFloat() < 0.28) {
        const nextFare = roundCurrency(Math.min(route.maxFare, route.baseFare + 0.25));
        op.routeFares[rid] = nextFare;
        op.reputation = Math.min(92, roundCurrency(op.reputation + 0.6));
        op.lastActionNote = `Upgraded cabin comfort on ${route.name} at US$${nextFare.toFixed(2)}.`;
      } else if (op.strategy === 'volume' && currentDay % 4 === 0 && op.fleetCount < 9 && rng.nextFloat() < 0.35) {
        op.fleetCount += 1;
        op.lastActionNote = `Added another kombi to high-volume rotations (${op.fleetCount} fleet).`;
        headlines.push(`${op.name} expanded its fleet to ${op.fleetCount} kombis.`);
      }
    }

    // 3. Financial health check: weak rival leaves contested route or folds
    if (op.financialStrength <= 18 && op.primaryRouteIds.length > 1) {
      const droppedId = op.primaryRouteIds.pop()!;
      const dropped = getRouteById(droppedId);
      op.lastActionNote = `Withdrew from ${dropped?.name ?? droppedId} to cut losses.`;
      headlines.push(`${op.name} pulled out of ${dropped?.name ?? droppedId} due to tight margins!`);
    }

    op.dailyRevenueEstimate = roundCurrency(
      op.fleetCount * (op.strategy === 'premium' ? 265 : op.strategy === 'volume' ? 235 : 195)
    );
  }

  state.lastEvaluatedDay = currentDay;
  state.rngState = rng.getState();
  return headlines;
}
