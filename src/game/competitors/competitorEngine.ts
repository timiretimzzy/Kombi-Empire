import { roundCurrency } from '../economy/finance';
import { getRouteById, HARARE_ROUTES } from '../routes/harareRoutes';
import type { RouteRuntimeState } from '../routes/routeManager';
import { SeededRng, type SeededRngState } from '../simulation/prng';
import type { FleetVehicle } from '../vehicles/types';
import {
  INITIAL_COMPETITORS,
  type CompetitorOperator,
} from './types';

export interface ActiveCompetitor extends CompetitorOperator {
  routeFares: Record<string, number>;
  dailyRevenueEstimate: number;
  aggressiveness: number; // 0.3..1.0
  lastActionNote: string;
}

export interface CorridorMarketSummary {
  routeId: string;
  playerSharePct: number;
  competitorSharePct: number;
  demandPressureMultiplier: number; // 0.78..1.22 fed into passengerSystem
  lowestRivalFare: number | null;
  leadingOperatorName: string;
  activeRivalNames: string[];
}

export interface CompetitorMarketState {
  rngState: SeededRngState;
  operators: ActiveCompetitor[];
  corridorMarkets: Record<string, CorridorMarketSummary>;
  lastEvaluatedDay: number;
}

export function createInitialCompetitorMarketState(
  seed: number = 20260606
): CompetitorMarketState {
  const rng = new SeededRng(seed);
  const operators: ActiveCompetitor[] = INITIAL_COMPETITORS.map((c) => {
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
        c.strategy === 'discount' ? 0.82 : c.strategy === 'volume' ? 0.68 : 0.48,
      lastActionNote:
        c.strategy === 'discount'
          ? 'Undercutting high-density commuter fares.'
          : c.strategy === 'premium'
            ? 'Running clean executive express shuttles.'
            : 'Flooding peak-hour departure slots.',
    };
  });

  const state: CompetitorMarketState = {
    rngState: rng.getState(),
    operators,
    corridorMarkets: {},
    lastEvaluatedDay: 1,
  };
  return state;
}

export function cloneCompetitorMarketState(
  state: CompetitorMarketState
): CompetitorMarketState {
  const corridorMarkets: Record<string, CorridorMarketSummary> = {};
  for (const [k, v] of Object.entries(state.corridorMarkets)) {
    corridorMarkets[k] = { ...v, activeRivalNames: [...v.activeRivalNames] };
  }
  return {
    rngState: { ...state.rngState },
    operators: state.operators.map((op) => ({
      ...op,
      primaryRouteIds: [...op.primaryRouteIds],
      routeFares: { ...op.routeFares },
    })),
    corridorMarkets,
    lastEvaluatedDay: state.lastEvaluatedDay,
  };
}

/**
 * Recomputes deterministic corridor market share & real competitive demand pressure multipliers
 * based on player fleet coverage, player fare vs rival fares, and company reputation.
 */
export function evaluateCorridorMarkets(params: {
  state: CompetitorMarketState;
  routeStates: readonly RouteRuntimeState[];
  fleet: readonly FleetVehicle[];
  companyReputation: number;
  companyName: string;
  priceCutEventActive?: boolean;
}): Record<string, number> {
  const {
    state,
    routeStates,
    fleet,
    companyReputation,
    companyName,
    priceCutEventActive = false,
  } = params;

  const demandMultipliers: Record<string, number> = {};

  for (const route of HARARE_ROUTES) {
    const rs = routeStates.find((r) => r.routeId === route.id);
    const owned = Boolean(rs?.owned);
    const playerFare = rs?.currentFare ?? route.baseFare;
    const playerFleetCount = fleet.filter(
      (v) =>
        v.assignedRouteId === route.id &&
        v.status !== 'maintenance' &&
        v.status !== 'broken_down'
    ).length;

    const rivals = state.operators.filter((op) => op.primaryRouteIds.includes(route.id));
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
      const repEdge = 0.7 + (op.reputation / 100) * 0.6;
      const score = rivalPresence * priceEdge * repEdge;
      rivalScoreTotal += score;
      if (score > topRivalScore) {
        topRivalScore = score;
        topRivalName = op.name;
      }
    }

    const playerPriceEdge = route.baseFare / Math.max(0.5, playerFare);
    const playerRepEdge = 0.7 + (Math.max(10, Math.min(100, companyReputation)) / 100) * 0.65;
    const playerScore = owned
      ? Math.max(0.4, playerFleetCount * 1.35 + 0.5) * playerPriceEdge * playerRepEdge
      : 0;

    const totalScore = Math.max(0.01, playerScore + rivalScoreTotal);
    const playerSharePct = Math.round((playerScore / totalScore) * 100);
    const competitorSharePct = Math.max(0, 100 - playerSharePct);

    // Translate market standing + fare competitiveness into a bounded real demand multiplier [0.78..1.20]
    let demandMult = 1.0;
    if (owned && lowestRivalFare !== null) {
      const fareGap = lowestRivalFare - playerFare; // positive when player is cheaper
      demandMult += Math.max(-0.16, Math.min(0.14, fareGap * 0.24));
      demandMult += ((companyReputation - 60) / 100) * 0.14;
      if (priceCutEventActive) {
        demandMult -= 0.08;
      }
    }
    const clampedMult = Number(Math.max(0.78, Math.min(1.2, demandMult)).toFixed(3));
    demandMultipliers[route.id] = clampedMult;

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
    };
  }

  return demandMultipliers;
}

/**
 * Daily deterministic competitor adaptation: rivals adjust fares, update reputation,
 * and scale fleets gradually in response to Harare market conditions.
 */
export function runDailyCompetitorAdaptation(params: {
  state: CompetitorMarketState;
  routeStates: readonly RouteRuntimeState[];
  currentDay: number;
}): string[] {
  const { state, routeStates, currentDay } = params;
  const rng = new SeededRng(state.rngState);
  const headlines: string[] = [];

  for (const op of state.operators) {
    for (const rid of op.primaryRouteIds) {
      const route = getRouteById(rid);
      const rs = routeStates.find((r) => r.routeId === rid);
      if (!route) continue;
      const curFare = op.routeFares[rid] ?? route.baseFare;
      const playerFare = rs?.currentFare ?? route.baseFare;

      if (op.strategy === 'discount' && rs?.owned && playerFare <= curFare) {
        const nextFare = roundCurrency(Math.max(route.minFare, curFare - 0.25));
        if (nextFare < curFare) {
          op.routeFares[rid] = nextFare;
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
        op.lastActionNote = `Added another kombi to Mbare/Chitungwiza high-volume rotations (${op.fleetCount} fleet).`;
        headlines.push(`${op.name} expanded its fleet to ${op.fleetCount} kombis.`);
      }
    }
    op.dailyRevenueEstimate = roundCurrency(
      op.fleetCount * (op.strategy === 'premium' ? 265 : op.strategy === 'volume' ? 235 : 195)
    );
  }

  state.lastEvaluatedDay = currentDay;
  state.rngState = rng.getState();
  return headlines;
}
