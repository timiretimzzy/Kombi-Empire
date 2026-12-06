import { roundCurrency } from '../economy/finance';
import { CAMPAIGN_MISSIONS, CAMPAIGN_STAGES, getCampaignStageById, getMissionById } from './campaignMissions';
import type {
  ActiveMissionNavGuidance,
  ActiveMissionRun,
  CampaignMissionSummary,
  CampaignStageId,
  CampaignStageSpec,
  MissionBoardEntry,
  MissionDefinition,
  MissionDrivingEvent,
  MissionEvaluationResult,
  MissionMetricsSnapshot,
  MissionObjectiveDef,
  MissionSystemState,
  ObjectiveProgressView,
} from './types';

/**
 * Pure-TS Reusable Campaign Mission Engine (`KE-GAMEPLAY1`)
 * ---------------------------------------------------------
 * Deterministic, side-effect-free against DOM/WebGL, zero non-deterministic RNG,
 * strictly anti-farming (one-time reward locks + start-of-mission baselines).
 */

const VALID_MISSION_IDS: ReadonlySet<string> = new Set(CAMPAIGN_MISSIONS.map((m) => m.id));
const VALID_STAGE_IDS: ReadonlySet<string> = new Set(CAMPAIGN_STAGES.map((s) => s.id));

function createActiveRun(mission: MissionDefinition, metrics: MissionMetricsSnapshot): ActiveMissionRun {
  return {
    missionId: mission.id,
    status: 'active',
    startedOnDay: metrics.currentDay,
    elapsedSec: 0,
    baselineRevenueUsd: metrics.lifetimeRevenue,
    baselineLifetimePassengers: metrics.totalCompletedJourneys,
    enteredDriving: metrics.inDrivingMode,
    boardedCount: 0,
    deliveriesCount: 0,
    cleanDeliveriesCount: 0,
    deliveredPaxCumulative: 0,
    maxSingleTripDeliveredPax: 0,
    targetDeliveriesCount: 0,
    reachedTargetPoi: false,
    repairedInMission: false,
    collisionsCount: 0,
    citationsCount: 0,
    potholesCount: 0,
    maxSpeedSeenKmh: 0,
    failedReason: null,
    failedRecoveryHint: null,
    failedRuleId: null,
  };
}

export function createInitialMissionSystemState(options?: {
  autoStartFirstMission?: boolean;
  initialMetrics?: MissionMetricsSnapshot;
}): MissionSystemState {
  const firstMission = CAMPAIGN_MISSIONS[0];
  const baseMetrics: MissionMetricsSnapshot = options?.initialMetrics ?? {
    currentDay: 1,
    cash: 1450,
    lifetimeRevenue: 0,
    reputation: 42,
    fleetCount: 1,
    ownedRoutesCount: 1,
    rankLevel: 1,
    operationalStructuresCount: 0,
    mechanicCount: 0,
    totalCompletedJourneys: 0,
    maxVehicleConditionPct: 72,
    avgFleetConditionPct: 72,
    activeDrivenVehicleConditionPct: null,
    inDrivingMode: false,
  };

  return {
    activeMission:
      options?.autoStartFirstMission !== false && firstMission
        ? createActiveRun(firstMission, baseMetrics)
        : null,
    completedMissionIds: [],
    claimedOptionalBonusIds: [],
    failedAttemptsByMissionId: {},
    operatorXp: 0,
    currentStageId: 'newcomer',
    freePlayDeferred: false,
    lastCompletedMissionId: null,
  };
}

export function cloneMissionSystemState(state: MissionSystemState): MissionSystemState {
  return {
    activeMission: state.activeMission ? { ...state.activeMission } : null,
    completedMissionIds: [...state.completedMissionIds],
    claimedOptionalBonusIds: [...state.claimedOptionalBonusIds],
    failedAttemptsByMissionId: { ...state.failedAttemptsByMissionId },
    operatorXp: state.operatorXp,
    currentStageId: state.currentStageId,
    freePlayDeferred: Boolean(state.freePlayDeferred),
    lastCompletedMissionId: state.lastCompletedMissionId ?? null,
  };
}

/**
 * Safely hydrates optional saved `MissionSystemState` (100% backward compatible with
 * legacy V1..V12 saves that lack `missionState`).
 */
export function hydrateMissionSystemState(
  raw: Partial<MissionSystemState> | null | undefined,
  metrics: MissionMetricsSnapshot,
  isFreshDay1Save: boolean
): MissionSystemState {
  if (!raw || typeof raw !== 'object') {
    const fresh = createInitialMissionSystemState({
      autoStartFirstMission: isFreshDay1Save,
      initialMetrics: metrics,
    });
    fresh.currentStageId = computeEarnedCampaignStage(fresh, metrics).id;
    return fresh;
  }

  const completedMissionIds = Array.isArray(raw.completedMissionIds)
    ? Array.from(
        new Set(
          raw.completedMissionIds.filter(
            (id): id is string => typeof id === 'string' && VALID_MISSION_IDS.has(id)
          )
        )
      )
    : [];

  const claimedOptionalBonusIds = Array.isArray(raw.claimedOptionalBonusIds)
    ? Array.from(
        new Set(
          raw.claimedOptionalBonusIds.filter(
            (id): id is string => typeof id === 'string' && VALID_MISSION_IDS.has(id)
          )
        )
      )
    : [];

  const failedAttemptsByMissionId: Record<string, number> = {};
  if (raw.failedAttemptsByMissionId && typeof raw.failedAttemptsByMissionId === 'object') {
    for (const [k, v] of Object.entries(raw.failedAttemptsByMissionId)) {
      if (VALID_MISSION_IDS.has(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        failedAttemptsByMissionId[k] = Math.floor(v);
      }
    }
  }

  let activeMission: ActiveMissionRun | null = null;
  if (
    raw.activeMission &&
    typeof raw.activeMission === 'object' &&
    typeof raw.activeMission.missionId === 'string' &&
    VALID_MISSION_IDS.has(raw.activeMission.missionId)
  ) {
    const def = getMissionById(raw.activeMission.missionId)!;
    const base = createActiveRun(def, metrics);
    activeMission = {
      ...base,
      ...raw.activeMission,
      status: raw.activeMission.status === 'failed' ? 'failed' : 'active',
      elapsedSec: Number.isFinite(raw.activeMission.elapsedSec) ? Math.max(0, raw.activeMission.elapsedSec) : 0,
      failedReason: typeof raw.activeMission.failedReason === 'string' ? raw.activeMission.failedReason : null,
      failedRecoveryHint:
        typeof raw.activeMission.failedRecoveryHint === 'string' ? raw.activeMission.failedRecoveryHint : null,
      failedRuleId: typeof raw.activeMission.failedRuleId === 'string' ? raw.activeMission.failedRuleId : null,
    };
  }

  const stageId: CampaignStageId =
    typeof raw.currentStageId === 'string' && VALID_STAGE_IDS.has(raw.currentStageId)
      ? (raw.currentStageId as CampaignStageId)
      : 'newcomer';

  return {
    activeMission,
    completedMissionIds,
    claimedOptionalBonusIds,
    failedAttemptsByMissionId,
    operatorXp:
      typeof raw.operatorXp === 'number' && Number.isFinite(raw.operatorXp)
        ? Math.max(0, Math.floor(raw.operatorXp))
        : 0,
    currentStageId: stageId,
    freePlayDeferred: Boolean(raw.freePlayDeferred),
    lastCompletedMissionId:
      typeof raw.lastCompletedMissionId === 'string' && VALID_MISSION_IDS.has(raw.lastCompletedMissionId)
        ? raw.lastCompletedMissionId
        : null,
  };
}

export function computeEarnedCampaignStage(
  state: MissionSystemState,
  metrics: MissionMetricsSnapshot
): CampaignStageSpec {
  let best = CAMPAIGN_STAGES[0];
  for (const stage of CAMPAIGN_STAGES) {
    const reqMissionsOk = stage.requiredMissionIds.every((id) =>
      state.completedMissionIds.includes(id)
    );
    if (
      state.completedMissionIds.length >= stage.minCompletedMissions &&
      reqMissionsOk &&
      metrics.fleetCount >= stage.minFleetCount &&
      metrics.ownedRoutesCount >= stage.minOwnedRoutes &&
      metrics.reputation >= stage.minReputation &&
      metrics.rankLevel >= stage.minRankLevel &&
      metrics.lifetimeRevenue >= stage.minLifetimeRevenue &&
      metrics.operationalStructuresCount >= stage.minOperationalStructures &&
      metrics.totalCompletedJourneys >= stage.minLifetimePassengers
    ) {
      best = stage;
    }
  }
  return best;
}

export function getMissionLockReasons(
  mission: MissionDefinition,
  state: MissionSystemState,
  metrics: MissionMetricsSnapshot
): string[] {
  const reasons: string[] = [];
  for (const prereqId of mission.prerequisites.missionIds) {
    if (!state.completedMissionIds.includes(prereqId)) {
      const prereq = getMissionById(prereqId);
      reasons.push(`Complete "${prereq?.title ?? prereqId}"`);
    }
  }
  if (
    typeof mission.prerequisites.minReputation === 'number' &&
    metrics.reputation < mission.prerequisites.minReputation
  ) {
    reasons.push(`Need Rep ${mission.prerequisites.minReputation}+`);
  }
  const curStage = getCampaignStageById(state.currentStageId);
  if (
    typeof mission.prerequisites.minStageIndex === 'number' &&
    curStage.stageIndex < mission.prerequisites.minStageIndex
  ) {
    const targetStage = CAMPAIGN_STAGES.find((s) => s.stageIndex === mission.prerequisites.minStageIndex);
    reasons.push(`Reach Stage ${mission.prerequisites.minStageIndex} (${targetStage?.title ?? ''})`);
  }
  return reasons;
}

export function startCampaignMission(
  state: MissionSystemState,
  missionId: string,
  metrics: MissionMetricsSnapshot
): { ok: boolean; error?: string; mission?: MissionDefinition } {
  const mission = getMissionById(missionId);
  if (!mission) {
    return { ok: false, error: `Unknown mission "${missionId}".` };
  }
  if (state.completedMissionIds.includes(mission.id)) {
    return { ok: false, error: `"${mission.title}" is already completed.` };
  }
  const lockReasons = getMissionLockReasons(mission, state, metrics);
  if (lockReasons.length > 0) {
    return { ok: false, error: `Locked: ${lockReasons.join(' · ')}.` };
  }
  state.activeMission = createActiveRun(mission, metrics);
  state.freePlayDeferred = false;
  return { ok: true, mission };
}

export function abandonActiveCampaignMission(state: MissionSystemState): boolean {
  if (!state.activeMission) return false;
  state.activeMission = null;
  state.freePlayDeferred = true;
  return true;
}

export function retryActiveCampaignMission(
  state: MissionSystemState,
  metrics: MissionMetricsSnapshot
): { ok: boolean; error?: string; mission?: MissionDefinition } {
  const active = state.activeMission;
  if (!active) {
    return { ok: false, error: 'No active or failed mission to retry.' };
  }
  const mission = getMissionById(active.missionId);
  if (!mission) {
    state.activeMission = null;
    return { ok: false, error: 'Mission definition missing.' };
  }
  if (state.completedMissionIds.includes(mission.id)) {
    state.activeMission = null;
    return { ok: false, error: `"${mission.title}" is already completed.` };
  }
  state.activeMission = createActiveRun(mission, metrics);
  state.freePlayDeferred = false;
  return { ok: true, mission };
}

export function applyMissionDrivingEvent(
  state: MissionSystemState,
  event: MissionDrivingEvent
): void {
  const run = state.activeMission;
  if (!run || run.status !== 'active') return;
  const def = getMissionById(run.missionId);

  switch (event.kind) {
    case 'enter_driving':
      run.enteredDriving = true;
      break;
    case 'board_passengers':
      if (event.count > 0) {
        run.boardedCount += event.count;
      }
      break;
    case 'deliver_passengers':
      if (event.count > 0) {
        run.deliveriesCount += 1;
        run.deliveredPaxCumulative += event.count;
        run.maxSingleTripDeliveredPax = Math.max(run.maxSingleTripDeliveredPax, event.count);
        const matchesDest =
          !def?.destinationPoiId || !event.destinationPoiId || event.destinationPoiId === def.destinationPoiId;
        if (matchesDest) {
          run.targetDeliveriesCount += 1;
        }
        const cleanTrip =
          run.collisionsCount === 0 &&
          run.citationsCount === 0 &&
          !event.hadCollisionsThisTrip &&
          !event.hadCitationsThisTrip;
        if (cleanTrip) {
          run.cleanDeliveriesCount += 1;
        }
        if (def?.destinationPoiId && event.destinationPoiId === def.destinationPoiId) {
          const minPax = def.primaryObjectives.find((o) => o.kind === 'reach_poi_or_deliver')?.minPassengers ?? 0;
          if (event.count >= minPax) {
            run.reachedTargetPoi = true;
          }
        }
      }
      break;
    case 'reach_poi':
      if (def?.destinationPoiId && event.poiId === def.destinationPoiId) {
        const obj = def.primaryObjectives.find((o) => o.kind === 'reach_poi_or_deliver');
        const minPax = obj?.minPassengers ?? 0;
        if (event.passengersOnBoard >= minPax) {
          run.reachedTargetPoi = true;
        }
      }
      break;
    case 'repair_vehicle':
      run.repairedInMission = true;
      break;
    case 'collision':
      run.collisionsCount += 1;
      break;
    case 'pothole':
      run.potholesCount += 1;
      break;
    case 'speeding_citation':
      run.citationsCount += 1;
      break;
    case 'driving_step':
      if (event.dtSec > 0 && Number.isFinite(event.dtSec)) {
        run.elapsedSec = Number((run.elapsedSec + Math.min(0.25, event.dtSec)).toFixed(3));
      }
      if (Number.isFinite(event.speedKmh)) {
        run.maxSpeedSeenKmh = Math.max(run.maxSpeedSeenKmh, event.speedKmh);
      }
      break;
  }
}

export function evaluateObjectiveDef(
  obj: MissionObjectiveDef,
  run: ActiveMissionRun | null,
  metrics: MissionMetricsSnapshot
): ObjectiveProgressView {
  let current = 0;
  let completed = false;
  let failed = false;

  switch (obj.kind) {
    case 'enter_driving':
      current = run?.enteredDriving || metrics.inDrivingMode ? 1 : 0;
      completed = current >= obj.target;
      break;
    case 'board_passengers':
      current = (run?.boardedCount ?? 0) > 0 ? 1 : 0;
      completed = current >= obj.target;
      break;
    case 'deliver_passengers':
      current = obj.targetPoiId ? (run?.targetDeliveriesCount ?? 0) : (run?.deliveriesCount ?? 0);
      completed = current >= obj.target;
      break;
    case 'clean_delivery':
      current = run?.cleanDeliveriesCount ?? 0;
      completed = current >= obj.target;
      break;
    case 'deliver_pax_single_trip':
      current = run?.maxSingleTripDeliveredPax ?? 0;
      completed = current >= obj.target && (!obj.targetPoiId || (run?.targetDeliveriesCount ?? 0) >= 1);
      break;
    case 'deliver_pax_cumulative':
      current = run?.deliveredPaxCumulative ?? 0;
      completed = current >= obj.target;
      break;
    case 'reach_poi_or_deliver':
      current = run?.reachedTargetPoi ? 1 : 0;
      completed = current >= obj.target;
      break;
    case 'service_or_visit_workshop':
      current = run?.repairedInMission || run?.reachedTargetPoi ? 1 : 0;
      completed = current >= obj.target;
      break;
    case 'vehicle_condition_min': {
      const cond = metrics.activeDrivenVehicleConditionPct ?? metrics.maxVehicleConditionPct;
      current = Math.round(cond);
      completed = current >= obj.target;
      break;
    }
    case 'avg_fleet_condition_min':
      current = Math.round(metrics.avgFleetConditionPct);
      completed = current >= obj.target;
      break;
    case 'earn_shift_revenue': {
      const delta = run ? Math.max(0, metrics.lifetimeRevenue - run.baselineRevenueUsd) : 0;
      current = Math.floor(delta);
      completed = delta >= obj.target;
      break;
    }
    case 'hold_cash_min':
      current = Math.floor(metrics.cash);
      completed = metrics.cash >= obj.target;
      break;
    case 'reputation_min':
      current = Math.round(metrics.reputation);
      completed = metrics.reputation >= obj.target;
      break;
    case 'routes_owned_min':
      current = metrics.ownedRoutesCount;
      completed = current >= obj.target;
      break;
    case 'fleet_count_min':
      current = metrics.fleetCount;
      completed = current >= obj.target;
      break;
    case 'mechanic_or_rank_l2':
      current = metrics.mechanicCount >= 1 || metrics.rankLevel >= 2 ? 1 : 0;
      completed = current >= obj.target;
      break;
    case 'zero_collisions':
      current = run?.collisionsCount ?? 0;
      completed = current <= obj.target;
      failed = !completed;
      break;
    case 'zero_citations':
      current = run?.citationsCount ?? 0;
      completed = current <= obj.target;
      failed = !completed;
      break;
    case 'zero_potholes':
      current = run?.potholesCount ?? 0;
      completed = current <= obj.target;
      failed = !completed;
      break;
  }

  return {
    id: obj.id,
    label: obj.label,
    current,
    target: obj.target,
    completed,
    failed,
  };
}

export function evaluateCampaignMissions(
  state: MissionSystemState,
  metrics: MissionMetricsSnapshot
): MissionEvaluationResult {
  let completedMission: MissionDefinition | null = null;
  let optionalBonusEarned = false;
  let failedMission: MissionEvaluationResult['failedMission'] = null;
  let cashReward = 0;
  let reputationDelta = 0;
  let xpReward = 0;
  let characterTrustDeltas: MissionEvaluationResult['characterTrustDeltas'] = {};
  let stagePromotedTo: CampaignStageSpec | null = null;

  const run = state.activeMission;
  if (run && run.status === 'active') {
    const def = getMissionById(run.missionId);
    if (def) {
      // 1. Check failure rules first (authoritative consequences)
      const activeVehCond = metrics.activeDrivenVehicleConditionPct ?? metrics.maxVehicleConditionPct;
      for (const rule of def.failureRules) {
        let triggered = false;
        switch (rule.kind) {
          case 'time_expired':
            triggered = run.elapsedSec > rule.threshold;
            break;
          case 'collision_limit':
            triggered = run.collisionsCount >= rule.threshold;
            break;
          case 'citation_limit':
            triggered = run.citationsCount >= rule.threshold;
            break;
          case 'speed_limit':
            triggered = run.maxSpeedSeenKmh > rule.threshold;
            break;
          case 'condition_below':
            triggered = activeVehCond < rule.threshold;
            break;
          case 'cash_below':
            triggered = metrics.cash < rule.threshold;
            break;
        }
        if (triggered) {
          run.status = 'failed';
          run.failedReason = rule.reason;
          run.failedRecoveryHint = rule.recoveryHint;
          run.failedRuleId = rule.id;
          state.failedAttemptsByMissionId[def.id] = (state.failedAttemptsByMissionId[def.id] ?? 0) + 1;
          const pen = rule.reputationPenalty ?? 0;
          reputationDelta = roundCurrency(reputationDelta - pen);
          failedMission = {
            mission: def,
            reason: rule.reason,
            recoveryHint: rule.recoveryHint,
            reputationPenalty: pen,
          };
          break;
        }
      }

      // 2. If not failed, check primary objectives completion (anti-farming one-time reward lock)
      if (run.status === 'active') {
        const primaryViews = def.primaryObjectives.map((o) => evaluateObjectiveDef(o, run, metrics));
        if (primaryViews.every((v) => v.completed)) {
          const alreadyClaimed = state.completedMissionIds.includes(def.id);
          if (!alreadyClaimed) {
            state.completedMissionIds.push(def.id);
            state.lastCompletedMissionId = def.id;
            completedMission = def;
            cashReward = roundCurrency(cashReward + def.reward.cash);
            reputationDelta = roundCurrency(reputationDelta + def.reward.reputation);
            xpReward += def.reward.xp;
            state.operatorXp += def.reward.xp;
            characterTrustDeltas = { ...(def.reward.characterTrust ?? {}) };

            // Check optional objectives (one-time bonus lock)
            const optViews = def.optionalObjectives.map((o) => evaluateObjectiveDef(o, run, metrics));
            if (
              optViews.length > 0 &&
              optViews.every((v) => v.completed) &&
              !state.claimedOptionalBonusIds.includes(def.id)
            ) {
              state.claimedOptionalBonusIds.push(def.id);
              optionalBonusEarned = true;
              cashReward = roundCurrency(cashReward + def.optionalBonusReward.cash);
              reputationDelta = roundCurrency(reputationDelta + def.optionalBonusReward.reputation);
            }
          }
          // Clear active mission so player can celebrate, operate freely, or start next mission
          state.activeMission = null;
        }
      }
    }
  }

  // 3. Recompute earned 6-stage campaign progression
  const prevStage = getCampaignStageById(state.currentStageId);
  const earnedStage = computeEarnedCampaignStage(state, {
    ...metrics,
    reputation: Math.max(0, Math.min(100, metrics.reputation + reputationDelta)),
  });
  if (earnedStage.stageIndex > prevStage.stageIndex) {
    state.currentStageId = earnedStage.id;
    stagePromotedTo = earnedStage;
  }

  return {
    completedMission,
    optionalBonusEarned,
    failedMission,
    cashReward,
    reputationDelta,
    xpReward,
    characterTrustDeltas,
    stagePromotedTo,
  };
}

export function buildMissionBoard(
  state: MissionSystemState,
  metrics: MissionMetricsSnapshot
): MissionBoardEntry[] {
  return CAMPAIGN_MISSIONS.map((mission) => {
    const isActive = state.activeMission?.missionId === mission.id;
    const isCompleted = state.completedMissionIds.includes(mission.id);
    const run = isActive ? state.activeMission : null;
    const lockReasons = isCompleted ? [] : getMissionLockReasons(mission, state, metrics);

    let availability: MissionBoardEntry['availability'];
    if (isCompleted) {
      availability = 'completed';
    } else if (isActive && run?.status === 'failed') {
      availability = 'failed';
    } else if (isActive) {
      availability = 'active';
    } else if (lockReasons.length === 0) {
      availability = 'available';
    } else {
      availability = 'locked';
    }

    const primaryProgress = mission.primaryObjectives.map((o) =>
      isCompleted
        ? { id: o.id, label: o.label, current: o.target, target: o.target, completed: true }
        : evaluateObjectiveDef(o, run, metrics)
    );
    const optionalProgress = mission.optionalObjectives.map((o) =>
      isCompleted
        ? {
            id: o.id,
            label: o.label,
            current: state.claimedOptionalBonusIds.includes(mission.id) ? o.target : 0,
            target: o.target,
            completed: state.claimedOptionalBonusIds.includes(mission.id),
          }
        : evaluateObjectiveDef(o, run, metrics)
    );

    const remainingTimeSec =
      isActive && run && typeof mission.timeLimitSec === 'number'
        ? Math.max(0, Math.ceil(mission.timeLimitSec - run.elapsedSec))
        : null;

    return {
      mission,
      availability,
      lockReasons,
      primaryProgress,
      optionalProgress,
      optionalBonusClaimed: state.claimedOptionalBonusIds.includes(mission.id),
      failedReason: run?.failedReason ?? null,
      failedRecoveryHint: run?.failedRecoveryHint ?? null,
      remainingTimeSec,
    };
  });
}

export function buildCampaignMissionSummary(
  state: MissionSystemState,
  metrics: MissionMetricsSnapshot
): CampaignMissionSummary {
  const board = buildMissionBoard(state, metrics);
  const stage = getCampaignStageById(state.currentStageId);
  const nextStage = CAMPAIGN_STAGES.find((s) => s.stageIndex === stage.stageIndex + 1) ?? null;
  const activeEntry = board.find((b) => b.availability === 'active' || b.availability === 'failed') ?? null;
  const nextAvail = board.find((b) => b.availability === 'available') ?? null;
  const ch1Missions = CAMPAIGN_MISSIONS.filter((m) => m.chapterNumber === 1);
  const ch1Done = ch1Missions.filter((m) => state.completedMissionIds.includes(m.id)).length;

  return {
    stage,
    nextStage,
    operatorXp: state.operatorXp,
    completedCount: state.completedMissionIds.length,
    chapter1Total: ch1Missions.length,
    chapter1Completed: ch1Done,
    activeEntry,
    nextRecommendedMissionId: nextAvail?.mission.id ?? null,
    freePlayDeferred: state.freePlayDeferred,
  };
}

export function getActiveMissionNavGuidance(
  state: MissionSystemState
): ActiveMissionNavGuidance | null {
  const active = state.activeMission;
  if (!active || active.status !== 'active') return null;
  const def = getMissionById(active.missionId);
  if (!def?.destinationPoiId) return null;

  const reachObj = def.primaryObjectives.find((o) => o.kind === 'reach_poi_or_deliver');
  const deliverObj = def.primaryObjectives.find(
    (o) =>
      o.kind === 'deliver_passengers' ||
      o.kind === 'clean_delivery' ||
      o.kind === 'deliver_pax_single_trip' ||
      o.kind === 'deliver_pax_cumulative'
  );
  const boardObj = def.primaryObjectives.find((o) => o.kind === 'board_passengers');

  if (reachObj) {
    const minPassengers = Math.max(0, reachObj.minPassengers ?? 0);
    return {
      poiId: def.destinationPoiId,
      requiresPassengersFirst: minPassengers > 0,
      minPassengers,
      overrideTripDestination: true,
    };
  }
  if (deliverObj || boardObj) {
    const minPassengers = Math.max(
      1,
      deliverObj?.minPassengers ??
        (deliverObj?.kind === 'deliver_pax_single_trip' ? deliverObj.target : 1)
    );
    return {
      poiId: def.destinationPoiId,
      requiresPassengersFirst: true,
      minPassengers,
      overrideTripDestination: false,
    };
  }
  return {
    poiId: def.destinationPoiId,
    requiresPassengersFirst: false,
    minPassengers: 0,
    overrideTripDestination: false,
  };
}
