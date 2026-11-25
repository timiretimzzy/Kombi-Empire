import type { RouteDefinition } from '../routes/harareRoutes';
import { computeFareElasticityMultiplier } from './passengerSystem';
import type { TimePeriod } from './types';

const PERIOD_DEMAND_MULTIPLIERS: Record<TimePeriod, number> = {
  dawn: 0.72,
  morning_peak: 1.48,
  midday: 0.85,
  evening_peak: 1.52,
  night: 0.32,
};

export function getPeriodDemandMultiplier(period: TimePeriod): number {
  return PERIOD_DEMAND_MULTIPLIERS[period];
}

/**
 * Pure calculation of expected new commuters arriving at a route's rank bay
 * over `deltaSimMinutes` (delegates fare elasticity to KE-D3 corridor elasticity model).
 */
export function computePassengerArrivals(params: {
  route: RouteDefinition;
  period: TimePeriod;
  companyReputation: number; // 0..100
  deltaSimMinutes: number;
  fareCharged?: number;
}): number {
  const {
    route,
    period,
    companyReputation,
    deltaSimMinutes,
    fareCharged = route.baseFare,
  } = params;

  if (deltaSimMinutes <= 0) return 0;

  const periodMult = getPeriodDemandMultiplier(period);
  const fareFactor = computeFareElasticityMultiplier(route, fareCharged);
  const repFactor = 0.78 + (Math.max(0, Math.min(100, companyReputation)) / 100) * 0.44;
  const competitionShare = 1 - route.competitionLevel * 0.35;

  const hourlyArrivals =
    route.baseDemandPerHour *
    periodMult *
    fareFactor *
    repFactor *
    competitionShare;

  return hourlyArrivals * (deltaSimMinutes / 60);
}
