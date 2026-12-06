import type { StoryCharacterId } from '../story/types';

/**
 * Pure-TS Campaign Mission & 6-Stage Empire Progression Types (`KE-GAMEPLAY1`)
 * ---------------------------------------------------------------------------
 * ZERO DOM / Three.js / Canvas / non-deterministic RNG dependencies.
 */

export type MissionCategory =
  | 'passenger_service'
  | 'driving'
  | 'time_challenge'
  | 'emergency'
  | 'business'
  | 'reputation'
  | 'competition'
  | 'expansion';

export type CampaignStageId =
  | 'newcomer'
  | 'independent_operator'
  | 'established_operator'
  | 'route_owner'
  | 'fleet_owner'
  | 'transport_empire';

export interface CampaignStageSpec {
  id: CampaignStageId;
  stageIndex: number; // 1..6
  title: string;
  shortGoal: string;
  minCompletedMissions: number;
  requiredMissionIds: readonly string[];
  minFleetCount: number;
  minOwnedRoutes: number;
  minReputation: number;
  minRankLevel: 1 | 2 | 3;
  minLifetimeRevenue: number;
  minOperationalStructures: number;
  minLifetimePassengers: number;
  unlockSummary: string;
}

export type MissionObjectiveKind =
  | 'enter_driving'
  | 'board_passengers'
  | 'deliver_passengers'
  | 'clean_delivery'
  | 'deliver_pax_single_trip'
  | 'deliver_pax_cumulative'
  | 'reach_poi_or_deliver'
  | 'service_or_visit_workshop'
  | 'vehicle_condition_min'
  | 'earn_shift_revenue'
  | 'hold_cash_min'
  | 'reputation_min'
  | 'routes_owned_min'
  | 'fleet_count_min'
  | 'mechanic_or_rank_l2'
  | 'zero_collisions'
  | 'zero_citations'
  | 'zero_potholes'
  | 'avg_fleet_condition_min';

export interface MissionObjectiveDef {
  id: string;
  label: string;
  kind: MissionObjectiveKind;
  target: number;
  /** Optional required destination POI id for delivery/arrival checks */
  targetPoiId?: string;
  /** Optional minimum passengers onboard for a single delivery or arrival */
  minPassengers?: number;
}

export interface MissionFailureRule {
  id: string;
  kind:
    | 'time_expired'
    | 'collision_limit'
    | 'citation_limit'
    | 'speed_limit'
    | 'condition_below'
    | 'cash_below';
  threshold: number;
  reason: string;
  recoveryHint: string;
  reputationPenalty?: number;
}

export interface MissionPrerequisites {
  missionIds: readonly string[];
  minReputation?: number;
  minStageIndex?: number;
}

export interface MissionReward {
  cash: number;
  reputation: number;
  xp: number;
  characterTrust?: Partial<Record<StoryCharacterId, number>>;
  unlockSummary: string;
}

export interface MissionDefinition {
  id: string;
  chapterNumber: number;
  sequenceIndex: number;
  category: MissionCategory;
  title: string;
  briefing: string;
  giverId: StoryCharacterId;
  difficulty: 1 | 2 | 3 | 4 | 5;
  prerequisites: MissionPrerequisites;
  destinationPoiId?: string;
  destinationName?: string;
  timeLimitSec?: number;
  primaryObjectives: readonly MissionObjectiveDef[];
  optionalObjectives: readonly MissionObjectiveDef[];
  failureRules: readonly MissionFailureRule[];
  reward: MissionReward;
  optionalBonusReward: {
    cash: number;
    reputation: number;
    label: string;
  };
  nextMissionId?: string;
}

export interface ObjectiveProgressView {
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
  failed?: boolean;
}

export interface ActiveMissionRun {
  missionId: string;
  status: 'active' | 'failed';
  startedOnDay: number;
  elapsedSec: number;
  /** Baselines captured when mission starts so prior progress cannot cheese business goals */
  baselineRevenueUsd: number;
  baselineLifetimePassengers: number;
  /** Live mission-attempt telemetry */
  enteredDriving: boolean;
  boardedCount: number;
  deliveriesCount: number;
  cleanDeliveriesCount: number;
  deliveredPaxCumulative: number;
  maxSingleTripDeliveredPax: number;
  targetDeliveriesCount: number;
  reachedTargetPoi: boolean;
  repairedInMission: boolean;
  collisionsCount: number;
  citationsCount: number;
  potholesCount: number;
  maxSpeedSeenKmh: number;
  failedReason: string | null;
  failedRecoveryHint: string | null;
  failedRuleId: string | null;
}

export interface MissionSystemState {
  activeMission: ActiveMissionRun | null;
  completedMissionIds: string[];
  claimedOptionalBonusIds: string[];
  failedAttemptsByMissionId: Record<string, number>;
  operatorXp: number;
  currentStageId: CampaignStageId;
  freePlayDeferred: boolean;
  lastCompletedMissionId: string | null;
}

export interface MissionMetricsSnapshot {
  currentDay: number;
  cash: number;
  lifetimeRevenue: number;
  reputation: number;
  fleetCount: number;
  ownedRoutesCount: number;
  rankLevel: 1 | 2 | 3;
  operationalStructuresCount: number;
  mechanicCount: number;
  totalCompletedJourneys: number;
  maxVehicleConditionPct: number;
  avgFleetConditionPct: number;
  activeDrivenVehicleConditionPct: number | null;
  inDrivingMode: boolean;
}

export type MissionDrivingEvent =
  | { kind: 'enter_driving' }
  | { kind: 'board_passengers'; count: number; stopPoiId?: string }
  | {
      kind: 'deliver_passengers';
      count: number;
      destinationPoiId?: string;
      fareEarnedUsd: number;
      hadCollisionsThisTrip?: boolean;
      hadCitationsThisTrip?: boolean;
    }
  | { kind: 'reach_poi'; poiId: string; passengersOnBoard: number }
  | { kind: 'repair_vehicle'; newConditionPct: number }
  | { kind: 'collision' }
  | { kind: 'pothole' }
  | { kind: 'speeding_citation' }
  | { kind: 'driving_step'; dtSec: number; speedKmh: number; vehicleConditionPct: number };

export interface MissionEvaluationResult {
  completedMission: MissionDefinition | null;
  optionalBonusEarned: boolean;
  failedMission: {
    mission: MissionDefinition;
    reason: string;
    recoveryHint: string;
    reputationPenalty: number;
  } | null;
  cashReward: number;
  reputationDelta: number;
  xpReward: number;
  characterTrustDeltas: Partial<Record<StoryCharacterId, number>>;
  stagePromotedTo: CampaignStageSpec | null;
}

export interface ActiveMissionNavGuidance {
  poiId: string;
  /** True when mission requires boarding passengers first if below minPassengers */
  requiresPassengersFirst: boolean;
  minPassengers: number;
  /** True for reach-POI missions (e.g. M1.7 Machipisa duel) that override route trip destination once minPassengers are onboard */
  overrideTripDestination: boolean;
}

export interface MissionBoardEntry {
  mission: MissionDefinition;
  availability: 'active' | 'failed' | 'available' | 'completed' | 'locked';
  lockReasons: string[];
  primaryProgress: ObjectiveProgressView[];
  optionalProgress: ObjectiveProgressView[];
  optionalBonusClaimed: boolean;
  failedReason: string | null;
  failedRecoveryHint: string | null;
  remainingTimeSec: number | null;
}

export interface CampaignMissionSummary {
  stage: CampaignStageSpec;
  nextStage: CampaignStageSpec | null;
  operatorXp: number;
  completedCount: number;
  chapter1Total: number;
  chapter1Completed: number;
  activeEntry: MissionBoardEntry | null;
  nextRecommendedMissionId: string | null;
  freePlayDeferred: boolean;
}
