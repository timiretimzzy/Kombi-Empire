import type { TimePeriod } from './types';
import type { RouteDirection } from '../vehicles/types';

/**
 * Centralized, configurable balancing tables for KE-D3 Passenger Demand, Queues,
 * Boarding/Alighting, Fare Elasticity, and Congestion Simulation.
 *
 * Design transparency note:
 * Corridor distances, base fares ($1.00–$2.50), fare bands, and market character follow
 * KE-D2 `HARARE_ROUTES` (`src/game/routes/harareRoutes.ts`). Time-of-day directional
 * curves, cohort sizes, patience thresholds, elasticity exponents, and congestion
 * slowdown bounds are documented gameplay tuning assumptions crafted for enjoyable,
 * legible tycoon feedback — not fabricated statistical surveys.
 */

export interface CorridorDemandProfile {
  routeId: string;
  /** Outbound (CBD -> Suburb) time-of-day demand multiplier per period */
  outboundPeriodMultipliers: Record<TimePeriod, number>;
  /** Return (Suburb -> CBD) time-of-day demand multiplier per period */
  returnPeriodMultipliers: Record<TimePeriod, number>;
  /**
   * Fare elasticity exponent (> 1 = price sensitive commuter corridor;
   * < 1 = higher willingness-to-pay commercial/suburban corridor).
   */
  elasticityExponent: number;
  /** Base patience in simulation minutes before waiting commuters abandon the queue */
  basePatienceSimMinutes: number;
  /** Maximum queue cap per origin direction before overflow deterrence */
  baseQueueCap: number;
  /** Corridor willingness-to-pay ceiling ratio relative to baseFare (e.g. 1.35x) */
  willingnessToPayCeilingRatio: number;
  /** Weighted commuter group/cohort size distribution (1..4 passengers travelling together) */
  cohortSizeWeights: readonly { value: number; weight: number }[];
  /** Comfort & reliability sensitivity weight (0.1..0.35) */
  serviceQualityWeight: number;
}

export const CORRIDOR_DEMAND_PROFILES: Record<string, CorridorDemandProfile> = {
  'mbare-cbd': {
    routeId: 'mbare-cbd',
    // Mbare Musika is busy both directions all day — strong market traffic in morning & midday + fierce evening rush
    outboundPeriodMultipliers: {
      dawn: 0.95,
      morning_peak: 1.45,
      midday: 1.15,
      evening_peak: 1.78,
      night: 0.34,
    },
    returnPeriodMultipliers: {
      dawn: 1.15,
      morning_peak: 1.85,
      midday: 1.12,
      evening_peak: 1.35,
      night: 0.28,
    },
    elasticityExponent: 1.45,
    basePatienceSimMinutes: 36,
    baseQueueCap: 46,
    willingnessToPayCeilingRatio: 1.32,
    cohortSizeWeights: [
      { value: 1, weight: 46 },
      { value: 2, weight: 34 },
      { value: 3, weight: 14 },
      { value: 4, weight: 6 },
    ],
    serviceQualityWeight: 0.14,
  },
  'glen-view-cbd': {
    routeId: 'glen-view-cbd',
    // Classic residential-industrial commuter swing: strong inbound AM, heavy outbound PM
    outboundPeriodMultipliers: {
      dawn: 0.55,
      morning_peak: 1.12,
      midday: 0.88,
      evening_peak: 1.88,
      night: 0.26,
    },
    returnPeriodMultipliers: {
      dawn: 1.05,
      morning_peak: 1.92,
      midday: 0.82,
      evening_peak: 0.95,
      night: 0.22,
    },
    elasticityExponent: 1.25,
    basePatienceSimMinutes: 42,
    baseQueueCap: 42,
    willingnessToPayCeilingRatio: 1.38,
    cohortSizeWeights: [
      { value: 1, weight: 50 },
      { value: 2, weight: 32 },
      { value: 3, weight: 13 },
      { value: 4, weight: 5 },
    ],
    serviceQualityWeight: 0.18,
  },
  'chitungwiza-cbd': {
    routeId: 'chitungwiza-cbd',
    // High-volume suburban dormitory town: massive morning inbound & evening outbound surges, higher patience on long haul
    outboundPeriodMultipliers: {
      dawn: 0.52,
      morning_peak: 1.08,
      midday: 0.94,
      evening_peak: 2.08,
      night: 0.30,
    },
    returnPeriodMultipliers: {
      dawn: 1.28,
      morning_peak: 2.15,
      midday: 0.90,
      evening_peak: 0.92,
      night: 0.24,
    },
    elasticityExponent: 1.35,
    basePatienceSimMinutes: 48,
    baseQueueCap: 54,
    willingnessToPayCeilingRatio: 1.35,
    cohortSizeWeights: [
      { value: 1, weight: 44 },
      { value: 2, weight: 34 },
      { value: 3, weight: 15 },
      { value: 4, weight: 7 },
    ],
    serviceQualityWeight: 0.20,
  },
  'warren-park-cbd': {
    routeId: 'warren-park-cbd',
    // Steady western residential commuter corridor
    outboundPeriodMultipliers: {
      dawn: 0.58,
      morning_peak: 1.15,
      midday: 0.86,
      evening_peak: 1.72,
      night: 0.25,
    },
    returnPeriodMultipliers: {
      dawn: 0.98,
      morning_peak: 1.78,
      midday: 0.84,
      evening_peak: 0.98,
      night: 0.22,
    },
    elasticityExponent: 1.22,
    basePatienceSimMinutes: 40,
    baseQueueCap: 38,
    willingnessToPayCeilingRatio: 1.38,
    cohortSizeWeights: [
      { value: 1, weight: 52 },
      { value: 2, weight: 30 },
      { value: 3, weight: 13 },
      { value: 4, weight: 5 },
    ],
    serviceQualityWeight: 0.19,
  },
  'avondale-cbd': {
    routeId: 'avondale-cbd',
    // Commercial/office/retail corridor: strong midday activity, lower price sensitivity, higher comfort/reliability expectation
    outboundPeriodMultipliers: {
      dawn: 0.48,
      morning_peak: 1.28,
      midday: 1.24,
      evening_peak: 1.56,
      night: 0.32,
    },
    returnPeriodMultipliers: {
      dawn: 0.72,
      morning_peak: 1.48,
      midday: 1.22,
      evening_peak: 1.34,
      night: 0.28,
    },
    elasticityExponent: 0.88,
    basePatienceSimMinutes: 34,
    baseQueueCap: 36,
    willingnessToPayCeilingRatio: 1.52,
    cohortSizeWeights: [
      { value: 1, weight: 58 },
      { value: 2, weight: 28 },
      { value: 3, weight: 10 },
      { value: 4, weight: 4 },
    ],
    serviceQualityWeight: 0.30,
  },
};

export const FALLBACK_DEMAND_PROFILE: CorridorDemandProfile = {
  routeId: 'default',
  outboundPeriodMultipliers: {
    dawn: 0.65,
    morning_peak: 1.25,
    midday: 0.95,
    evening_peak: 1.65,
    night: 0.28,
  },
  returnPeriodMultipliers: {
    dawn: 0.90,
    morning_peak: 1.65,
    midday: 0.92,
    evening_peak: 1.15,
    night: 0.25,
  },
  elasticityExponent: 1.2,
  basePatienceSimMinutes: 26,
  baseQueueCap: 40,
  willingnessToPayCeilingRatio: 1.38,
  cohortSizeWeights: [
    { value: 1, weight: 50 },
    { value: 2, weight: 32 },
    { value: 3, weight: 13 },
    { value: 4, weight: 5 },
  ],
  serviceQualityWeight: 0.18,
};

export function getCorridorDemandProfile(routeId: string): CorridorDemandProfile {
  return CORRIDOR_DEMAND_PROFILES[routeId] ?? FALLBACK_DEMAND_PROFILE;
}

export function getCorridorPeriodMultiplier(
  routeId: string,
  direction: RouteDirection,
  period: TimePeriod
): number {
  const profile = getCorridorDemandProfile(routeId);
  return direction === 'outbound'
    ? profile.outboundPeriodMultipliers[period]
    : profile.returnPeriodMultipliers[period];
}

export const TRANSPORT_SIM_CONFIG = {
  /** Fixed simulation cadence (in sim minutes) for deterministic demand cohort generation */
  demandGenerationIntervalSimMinutes: 2.0,
  /** Maximum deterministic substep (sim minutes) per engine tick so 1x/2x/4x speeds behave identically */
  maxSubstepSimMinutes: 1.0,
  /** World road-graph speed scale calibrating 18x18 compact Harare diorama tiles to realistic 15-40 min trips */
  roadSpeedScale: 2.15,
  /** Share of corridor baseDemandPerHour arriving per travel direction (balanced for 1-3 kombis/corridor) */
  directionalBaseDemandShare: 0.28,
  /** Boarding time per passenger (sim minutes) at 1.0x rank & crew speed */
  baseBoardingSimMinutesPerPax: 0.45,
  /** Alighting time per passenger (sim minutes) at destination terminal or CBD bay */
  baseAlightingSimMinutesPerPax: 0.28,
  /** Minimum turnaround safety check & bay alignment dwell at suburban terminal (sim min) */
  terminalTurnaroundPrepSimMinutes: 1.2,
  /** Maximum wait dwell (sim min) at a rank/terminal when not yet full before departing */
  maxBoardingDwellSimMinutes: 12.0,
  /** Grace dwell (sim min) when queue is completely empty before departing with empty/partial load */
  emptyQueueDwellSimMinutes: 4.0,
  /** Smoothing time constant (sim minutes) for market perceived fare elasticity */
  fareElasticityResponseSimMinutes: 24.0,
  /** Bounds for fare elasticity demand multiplier */
  minFareDemandMultiplier: 0.24,
  maxFareDemandMultiplier: 1.42,
  /** Fare step increment in US$ for player pricing adjustments */
  fareStepUsd: 0.25,
  /** Reputation delta when a waiting passenger abandons the queue */
  abandonmentReputationPenaltyPerPax: 0.003,
  /** Reputation gain per completed passenger journey */
  completedJourneyReputationBonusPerPax: 0.022,
  /** Minimum owned-route demand share when no kombi is assigned (commuters mostly ride rivals until you deploy a kombi) */
  unservedCorridorDemandFactor: 0.14,
  /** Congestion parameters (Workstream G) */
  congestion: {
    /** Road class nominal vehicle capacity before saturation */
    segmentCapacityMajor: 3.0,
    segmentCapacityMinor: 2.0,
    segmentCapacityRankApron: 2.5,
    /** Ambient Harare background arterial traffic load by time period [0..1] */
    ambientPeriodLoad: {
      dawn: 0.22,
      morning_peak: 0.52,
      midday: 0.26,
      evening_peak: 0.56,
      night: 0.08,
    } as Record<TimePeriod, number>,
    /** Maximum speed slowdown at congestionIndex = 1.0 (min speed = 1 / (1 + 1.35) ≈ 0.425x) */
    maxSlowdownStrength: 1.35,
    /** Minimum allowed vehicle speed multiplier under severe congestion */
    minSpeedMultiplier: 0.42,
    /** Intersection delay amplification factor under high congestion */
    maxIntersectionExtraDelay: 0.32,
  },
} as const;
