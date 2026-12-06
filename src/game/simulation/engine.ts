import {
  applyCompetitiveAction,
  cloneCompetitorMarketState,
  createInitialCompetitorMarketState,
  evaluateCorridorMarkets,
  runDailyCompetitorAdaptation,
  type CompetitiveActionId,
  type CompetitorMarketState,
} from '../competitors/competitorEngine';
import {
  applyDriverItemRenewal,
  applyTripComplianceWear,
  applyVehicleItemRenewal,
  cloneComplianceState,
  COMPLIANCE_COSTS,
  createInitialComplianceState,
  DRIVER_COMPLIANCE_COSTS,
  ensureDriverComplianceProfile,
  ensureVehicleComplianceProfile,
  evaluateRoadsideEncounterForTrip,
  rollDailyEnforcementLevel,
  summarizeVehicleCompliance,
  type ComplianceItemKey,
  type ComplianceSummaryForVehicle,
  type ComplianceSystemState,
  type DriverComplianceItemKey,
  type RoadsideEncounterRecord,
} from '../compliance/complianceEngine';
import {
  advanceDailyZimbabweChaos,
  cloneZimbabweChaosState,
  createInitialZimbabweChaosState,
  maybeTriggerZimbabweIncident,
  resolveZimbabweIncident as resolveZimIncidentDomain,
  restockSmallChangeFloat,
  setFuelPurchasingSource,
  type FuelMarketSnapshot,
  type ZimbabweChaosState,
} from '../operations/zimbabweChaosEngine';
import {
  getStructureDefinition,
  RANK_LEVEL_SPECS,
} from '../construction/catalog';
import {
  computeConstructionBonuses,
  getNextRankUpgradeSpec,
  tickStructuresConstruction,
  validateStructurePlacement,
  type ConstructionAggregateBonuses,
  type PlacedStructure,
  type RotationDeg,
} from '../construction/manager';
import {
  calculateFuelCost,
  DEFAULT_FUEL_PRICE_PER_LITRE,
  roundCurrency,
} from '../economy/finance';
import {
  cloneFinanceLedgerState,
  createInitialFinanceLedgerState,
  recordDailyStatement,
  recordLedgerTransaction,
  verifyLedgerReconciliation,
  type FinanceLedgerState,
  type TransactionCategory,
} from '../economy/ledger';
import {
  cloneCreditFacilityState,
  computeDailyDebtService,
  computeMaxCreditLimit,
  computeTotalDebt,
  createInitialCreditFacilityState,
  evaluateDistressStatus,
  payOffLoanEarly,
  processDailyLoanInstallments,
  takeLoanOffer,
  type ActiveLoan,
  type CreditFacilityState,
  type LoanActionResult,
  type LoanOfferId,
} from '../economy/loans';
import {
  cloneDrivingMasteryState,
  createInitialDrivingMasteryState,
  evaluateDrivingMastery,
  type DrivingMasteryLevels,
  type DrivingMasteryState,
} from '../driving/drivingMastery';
import {
  createFreshBetaStarterEmployees,
  createInitialEmployees,
} from '../employees/roster';
import {
  assignStaffToVehicle,
  calculateCompanyDailyPayroll,
  cloneStaffSystemState,
  computeVehicleCrewEffects,
  createInitialStaffSystemState,
  dismissStaffMember,
  hireStaffCandidate,
  refreshCandidatePool,
  rejectStaffCandidate,
  resetDailyStaffCounters,
  resolveStaffIncident,
  sendEmployeeToRest,
  setEmployeeShift,
  STAFF_CONFIG,
  tickStaffOperations,
  type StaffActionResult,
} from '../employees/staffManager';
import type {
  Employee,
  ShiftPattern,
  StaffIncident,
  StaffSystemState,
  VehicleCrewEffects,
} from '../employees/types';
import {
  cloneEventSystemState,
  createInitialEventSystemState,
  getActiveEventModifiers,
  respondToActiveEvent,
  tickEventSystem,
  triggerEventById,
  type ActiveHarareEvent,
  type EventActionResult,
  type EventSystemState,
} from '../events/eventEngine';
import {
  cloneProgressionState,
  createInitialProgressionState,
  evaluateProgression,
  getTierSpecById,
  type ProgressionState,
} from '../progression/progressionEngine';
import {
  clonePlaystyleState,
  computePlaystylePerks,
  createInitialPlaystyleState,
  evaluatePlaystyleBadges,
  type PlaystyleAggregatePerks,
  type PlaystyleState,
} from '../progression/playstylePerks';
import {
  cloneDailyOperationsState,
  createInitialDailyOperationsState,
  evaluateDailyChallenges,
  generateDailyChallengesForDay,
  type DailyOperationsState,
} from '../operations/dailyChallengeEngine';
import {
  cloneAssociationState,
  createInitialAssociationState,
  executeAssociationAction,
  getAssociationModifiers,
  type AssociationActionId,
  type AssociationActionResult,
  type AssociationState,
} from '../politics/associationEngine';
import {
  computeCampaignConsequences,
  type CampaignConsequenceModifiers,
} from '../story/consequences';
import {
  evaluateEmpireLegacy,
  evaluatePostCampaignChallenges,
  type EmpireLegacyAssessment,
  type EmpireLegacyInput,
  type PostCampaignChallenge,
} from '../story/endings';
import { getChapterByNumber } from '../story/chapters';
import {
  cloneStoryState,
  computeStoryRelationshipPerks,
  createInitialStoryState,
  evaluateStoryProgress,
  getDecisionEndingEligibilities,
  resolveStoryDecision,
  type StoryChoiceActionResult,
  type StoryRelationshipPerks,
} from '../story/storyEngine';
import type {
  EndingEligibilityStatus,
  StoryCharacterId,
  StoryObjectiveStatus,
  StoryState,
} from '../story/types';
import {
  applyConductReputationDelta,
  evaluateDailyReputationConduct,
  type DailyReputationConductResult,
} from './reputationEngine';
import {
  cloneMetropolitanWorldState,
  computeOffscreenLegDistanceKm,
  createInitialMetropolitanWorldState,
  getDistrictById,
  isDistrictUnlocked,
  unlockMetropolitanDistrict,
  type DistrictUnlockResult,
  type MetropolitanDistrictId,
  type MetropolitanWorldState,
} from '../world/metropolitanHarare';
import {
  getRouteById,
  HARARE_ROUTES,
  resolveRouteDirectionalPath,
  type RouteDefinition,
} from '../routes/harareRoutes';
import { advanceAlongRoadPolyline } from '../routes/pathfinding';
import { HARARE_ROAD_GRAPH, type RoadGraph } from '../routes/roadGraph';
import {
  assignVehicleToOwnedRoute,
  attemptAcquireRoute,
  computeRouteCoverageSummary,
  createInitialRouteStates,
  dispatchAssignedVehicle,
  isRouteOwned,
  type RouteActionResult,
  type RouteCoverageSummary,
  type RouteRuntimeState,
} from '../routes/routeManager';
import {
  createDefaultOwnershipHistory,
  createFreshBetaStarterFleet,
  createInitialFleet,
  getVehicleArchetype,
} from '../vehicles/catalog';
import { computeEffectiveVehicleStats } from '../vehicles/components';
import {
  applyVehicleLivery,
  computeRefuelCost,
  computeRepairCost,
  computeVehicleResaleValue,
  installOrBuyComponent,
  purchaseNewVehicle,
  type GarageActionResult,
} from '../vehicles/garage';
import type { FleetVehicle, VehicleArchetypeId } from '../vehicles/types';
import { GameClock, type ClockState } from './clock';
import {
  computeNetworkCongestion,
  resolveVehicleCurrentSegmentId,
  type NetworkCongestionState,
} from './congestion';
import { createHarareMap, createInitialPedestrians, type HarareMapData } from './harareMap';
import {
  advanceVehicleAlightingTransfer,
  advanceVehicleBoardingTransfer,
  beginVehicleAlightingAtStop,
  claimPassengersForBoarding,
  clampRouteFare,
  cloneManifest,
  clonePassengerSimulationState,
  computeFareElasticityMultiplier,
  countCohortsPax,
  countManifestAlighting,
  countManifestBoarding,
  countManifestOnboard,
  createEmptyManifest,
  createInitialPassengerSimulationState,
  makeQueueKey,
  resetDailyQueueStats,
  returnVehiclePassengersToOriginQueues,
  summarizeQueue,
  tickPassengerDemandAndQueues,
  verifyPassengerConservation,
  type ConservationCheckResult,
  type PassengerCohort,
  type PassengerSimulationState,
  type QueueMetricsSummary,
} from './passengerSystem';
import {
  cloneOnboardingGuideState,
  createInitialOnboardingGuideState,
  hydrateOnboardingGuideState,
  markOnboardingStepComplete,
  type OnboardingGuideState,
  type OnboardingStepId,
} from './onboardingGuide';
import {
  abandonActiveCampaignMission,
  applyMissionDrivingEvent,
  buildCampaignMissionSummary,
  buildMissionBoard,
  cloneMissionSystemState,
  createInitialMissionSystemState,
  evaluateCampaignMissions,
  getActiveMissionNavGuidance,
  hydrateMissionSystemState,
  retryActiveCampaignMission,
  startCampaignMission,
} from '../missions/missionEngine';
import { getMissionById } from '../missions/campaignMissions';
import type {
  ActiveMissionNavGuidance,
  CampaignMissionSummary,
  MissionBoardEntry,
  MissionDrivingEvent,
  MissionMetricsSnapshot,
  MissionSystemState,
} from '../missions/types';
import { TRANSPORT_SIM_CONFIG } from './transportConfig';
import type {
  CampaignMode,
  CommuterRankState,
  CompanyProfile,
  OperatorOriginId,
  PedestrianAgent,
  SimNotification,
  SimSpeed,
} from './types';

export interface CityTransportSummary {
  totalWaitingPassengers: number;
  rankWaitingPassengers: number;
  suburbanWaitingPassengers: number;
  totalOnboardPassengers: number;
  totalBoardingPassengers: number;
  totalAlightingPassengers: number;
  totalCompletedJourneys: number;
  totalAbandonedPassengers: number;
  averageWaitSimMinutes: number;
  longestRankWaitSimMinutes: number;
  cityCongestionIndex: number;
  cityCongestionSeverity: NetworkCongestionState['citySeverity'];
}

export interface SimulationSnapshot {
  clock: ClockState;
  formattedTime: string;
  timePeriod: ReturnType<GameClock['getTimePeriod']>;
  daylightFactor: number;
  company: CompanyProfile;
  rank: CommuterRankState;
  fleet: FleetVehicle[];
  routes: RouteDefinition[];
  routeStates: RouteRuntimeState[];
  routeCoverage: RouteCoverageSummary;
  roadGraph: RoadGraph;
  employees: Employee[];
  /** KE-D4 authoritative staff recruitment, shifts, fatigue, incidents & payroll */
  staffState: StaffSystemState;
  dailyPayrollEstimate: {
    baseWages: number;
    overtimePay: number;
    totalPayroll: number;
  };
  openIncidentCount: number;
  /** KE-D5 authoritative transaction ledger, P&L history & loans/credit facility */
  financeLedger: FinanceLedgerState;
  creditFacility: CreditFacilityState;
  creditSummary: {
    totalDebt: number;
    dailyDebtService: number;
    maxCreditLimit: number;
    availableCredit: number;
  };
  /** KE-D6 AI competitors, Harare random events & transparent reputation breakdown */
  competitorState: CompetitorMarketState;
  eventState: EventSystemState;
  reputationBreakdown: {
    overallScore: number;
    serviceReliabilityPct: number;
    fleetConditionAvgPct: number;
    staffMoraleAvgPct: number;
    infrastructureScore: number;
    marketShareAvgPct: number;
  };
  /** KE-BETA3 transparent conduct-driven daily reputation assessment (no arbitrary decay) */
  reputationConductSummary: DailyReputationConductResult | null;
  /** KE-D7 entrepreneurial tiers, unlocks & empire milestones */
  progression: ProgressionState;
  /** KE-D10 Greater Harare 16-district metropolitan world & off-screen transit counters */
  metropolitanWorld: MetropolitanWorldState;
  /** KE-D11 / KE-BETA2 / KE-BETA3 12-chapter story progression, 8 characters, persistent consequences & earned legacy */
  storyState: StoryState;
  activeStoryObjectives: StoryObjectiveStatus[];
  storyDecisionPending: boolean;
  storySecondaryDecisionPending: boolean;
  endingEligibilities: Record<string, EndingEligibilityStatus>;
  campaignConsequences: CampaignConsequenceModifiers;
  empireLegacy: EmpireLegacyAssessment;
  postCampaignChallenges: PostCampaignChallenge[];
  /** KE-D17 Daily operating challenges & end-of-day operating review */
  dailyOps: DailyOperationsState;
  /** KE-D18 Harare Commuter Operators Association (HCOA) & transport politics */
  association: AssociationState;
  /** KE-D19 Playstyle mastery badges & active philosophy perks */
  playstyle: PlaystyleState;
  playstylePerks: PlaystyleAggregatePerks;
  /** KE-D22 Zimbabwean vehicle & driver compliance + ZRP/VID roadside encounters */
  compliance: ComplianceSystemState;
  complianceSummaries: Record<string, ComplianceSummaryForVehicle>;
  /** KE-D24 Zimbabwean operating chaos, seasonality, road conditions, fuel & USD/ZiG float */
  zimbabweChaos: ZimbabweChaosState;
  /** ADR-013 / KE-BETA1 Open-World Driving career stats, mastery & active driven vehicle ID */
  drivingStats: DrivingCareerStats;
  drivingMasterySummary: DrivingMasteryLevels;
  /** KE-PLAY1 progressive first-shift onboarding guide state */
  onboardingGuide: OnboardingGuideState;
  /** KE-GAMEPLAY1 structured campaign mission & 6-stage empire progression state */
  missionState: MissionSystemState;
  missionBoard: MissionBoardEntry[];
  missionSummary: CampaignMissionSummary;
  storyRelationshipPerks: StoryRelationshipPerks;
  playerDrivenVehicleId: string | null;
  placedStructures: PlacedStructure[];
  constructionBonuses: ConstructionAggregateBonuses;
  pedestrians: PedestrianAgent[];
  notifications: SimNotification[];
  /** KE-D3 authoritative passenger demand, queues, pricing, accounting & congestion */
  passengerState: PassengerSimulationState;
  queueSummaries: QueueMetricsSummary[];
  congestion: NetworkCongestionState;
  cityTransportStats: CityTransportSummary;
}

export interface ActivePassengerTrip {
  originPoiId: string;
  originName: string;
  destinationPoiId: string;
  destinationName: string;
  routeId: string;
  passengerCount: number;
  farePerPassenger: number;
  estimatedFareUsd: number;
}

export function cloneActivePassengerTrip(
  trip: ActivePassengerTrip | null | undefined
): ActivePassengerTrip | null {
  if (!trip || typeof trip !== 'object') return null;
  if (
    typeof trip.originPoiId !== 'string' ||
    typeof trip.originName !== 'string' ||
    typeof trip.destinationPoiId !== 'string' ||
    typeof trip.destinationName !== 'string' ||
    typeof trip.routeId !== 'string'
  ) {
    return null;
  }
  const passengerCount =
    typeof trip.passengerCount === 'number' && Number.isFinite(trip.passengerCount)
      ? Math.max(0, Math.floor(trip.passengerCount))
      : 0;
  const farePerPassenger =
    typeof trip.farePerPassenger === 'number' && Number.isFinite(trip.farePerPassenger)
      ? roundCurrency(Math.max(0, trip.farePerPassenger))
      : 0;
  const estimatedFareUsd =
    typeof trip.estimatedFareUsd === 'number' && Number.isFinite(trip.estimatedFareUsd)
      ? roundCurrency(Math.max(0, trip.estimatedFareUsd))
      : roundCurrency(passengerCount * farePerPassenger);
  return {
    originPoiId: trip.originPoiId,
    originName: trip.originName,
    destinationPoiId: trip.destinationPoiId,
    destinationName: trip.destinationName,
    routeId: trip.routeId,
    passengerCount,
    farePerPassenger,
    estimatedFareUsd,
  };
}

export interface DrivingCareerStats {
  totalPlayerDrivenKm: number;
  totalDrivingFaresUsd: number;
  totalDrivingPassengers: number;
  completedDrivingContractIds: string[];
  discoveredDistrictIds: string[];
  mastery?: DrivingMasteryState;
  activePassengerTrip?: ActivePassengerTrip | null;
}

export function createInitialDrivingCareerStats(): DrivingCareerStats {
  return {
    totalPlayerDrivenKm: 0,
    totalDrivingFaresUsd: 0,
    totalDrivingPassengers: 0,
    completedDrivingContractIds: [],
    discoveredDistrictIds: ['cbd'],
    mastery: createInitialDrivingMasteryState(),
    activePassengerTrip: null,
  };
}

export function cloneDrivingCareerStats(s: DrivingCareerStats): DrivingCareerStats {
  return {
    totalPlayerDrivenKm: s.totalPlayerDrivenKm,
    totalDrivingFaresUsd: s.totalDrivingFaresUsd,
    totalDrivingPassengers: s.totalDrivingPassengers,
    completedDrivingContractIds: [...(s.completedDrivingContractIds ?? [])],
    discoveredDistrictIds: [...(s.discoveredDistrictIds ?? ['cbd'])],
    mastery: cloneDrivingMasteryState(s.mastery),
    activePassengerTrip: cloneActivePassengerTrip(s.activePassengerTrip),
  };
}

export interface SimulationEngineOptions {
  starterOwnedRouteIds?: readonly string[];
  seed?: number;
  seedInitialStarterQueues?: boolean;
  /** KE-BETA1: 'fresh_beta' starts from zero (1 battered H100, 1 route, $1,250-$1,950 cash, Tier 1 Hustler) */
  campaignMode?: CampaignMode;
  companyName?: string;
  operatorOriginId?: OperatorOriginId;
}

export class SimulationEngine {
  public readonly map: HarareMapData;
  public readonly roadGraph: RoadGraph;
  private readonly clock: GameClock;
  private company: CompanyProfile;
  private rank: CommuterRankState;
  private fleet: FleetVehicle[];
  private routeStates: RouteRuntimeState[];
  private employees: Employee[];
  private staffState: StaffSystemState;
  private financeLedger: FinanceLedgerState;
  private creditFacility: CreditFacilityState;
  private competitorState: CompetitorMarketState;
  private eventState: EventSystemState;
  private progression: ProgressionState;
  private metropolitanWorld: MetropolitanWorldState;
  private storyState: StoryState;
  private dailyOpsState: DailyOperationsState;
  private associationState: AssociationState;
  private playstyleState: PlaystyleState;
  private complianceState: ComplianceSystemState;
  private zimbabweChaosState: ZimbabweChaosState;
  private drivingStats: DrivingCareerStats;
  private onboardingGuide: OnboardingGuideState;
  private missionState: MissionSystemState;
  private playerDrivenVehicleId: string | null = null;
  private placedStructures: PlacedStructure[];
  private pedestrians: PedestrianAgent[];
  private notifications: SimNotification[];
  private passengerState: PassengerSimulationState;
  private congestion: NetworkCongestionState;
  private lastReputationConductSummary: DailyReputationConductResult | null = null;
  private notificationSeq = 1;
  private structureSeq = 1;

  constructor(options?: SimulationEngineOptions) {
    this.map = createHarareMap();
    this.roadGraph = HARARE_ROAD_GRAPH;
    const isFreshBeta = options?.campaignMode === 'fresh_beta';
    const originId: OperatorOriginId = options?.operatorOriginId ?? 'rank_protege';
    const cleanCompanyName =
      options?.companyName && options.companyName.trim().length >= 2
        ? options.companyName.trim().slice(0, 32)
        : isFreshBeta
          ? 'Sunbeam Commuters'
          : 'Harare Sun Transport';

    const startingCash = isFreshBeta
      ? originId === 'savings_hustler'
        ? 1950
        : originId === 'mechanic_protege'
          ? 1250
          : 1450
      : 11200;
    const startingRep = isFreshBeta
      ? originId === 'rank_protege'
        ? 42
        : originId === 'mechanic_protege'
          ? 40
          : 36
      : 64;

    this.clock = new GameClock({
      day: 1,
      minuteOfDay: isFreshBeta ? 6 * 60 : 7 * 60 + 15,
      paused: false,
      speed: 1,
    });

    this.employees = isFreshBeta ? createFreshBetaStarterEmployees() : createInitialEmployees();
    this.staffState = createInitialStaffSystemState(
      options?.seed ? options.seed + 404 : 20260404,
      startingRep
    );
    if (isFreshBeta) {
      this.staffState.lastDailyPayrollTotal = 36;
    }
    this.financeLedger = createInitialFinanceLedgerState(startingCash);
    this.creditFacility = createInitialCreditFacilityState();
    this.competitorState = createInitialCompetitorMarketState(
      options?.seed ? options.seed + 606 : 20260606
    );
    this.eventState = createInitialEventSystemState(
      options?.seed ? options.seed + 707 : 20260707
    );
    this.progression = createInitialProgressionState(isFreshBeta);
    this.metropolitanWorld = createInitialMetropolitanWorldState();
    this.storyState = createInitialStoryState();
    if (isFreshBeta) {
      if (originId === 'rank_protege') {
        this.storyState.relationships.mai_rudo.score += 8;
        this.storyState.relationships.mai_rudo.rememberedNotes.push(
          'Started as Auntie Mai Rudo’s mentored Bay 1 protégé.'
        );
      } else if (originId === 'mechanic_protege') {
        this.storyState.relationships.tee_moyo.score += 14;
        this.storyState.relationships.tee_moyo.rememberedNotes.push(
          'Trained beside Tee Moyo in his Southerton grease pit.'
        );
      } else {
        this.storyState.relationships.chipo_dube.score += 12;
        this.storyState.relationships.chipo_dube.rememberedNotes.push(
          'Built disciplined startup savings with Chipo Dube’s ledger guidance.'
        );
      }
    }
    this.routeStates = createInitialRouteStates(
      options?.starterOwnedRouteIds ?? (isFreshBeta ? ['mbare-cbd'] : undefined)
    );
    this.fleet = isFreshBeta
      ? createFreshBetaStarterFleet(
          originId === 'mechanic_protege' ? 80 : originId === 'savings_hustler' ? 66 : 72
        )
      : createInitialFleet();
    this.dailyOpsState = createInitialDailyOperationsState(
      1,
      this.fleet.length,
      this.routeStates.filter((r) => r.owned).length
    );
    this.associationState = createInitialAssociationState();
    this.playstyleState = createInitialPlaystyleState();
    this.complianceState = createInitialComplianceState(
      this.fleet,
      this.employees,
      options?.seed ? options.seed + 2222 : 20262222
    );
    this.zimbabweChaosState = createInitialZimbabweChaosState(
      options?.seed ? options.seed + 2424 : 20262424
    );
    this.drivingStats = createInitialDrivingCareerStats();
    this.onboardingGuide = createInitialOnboardingGuideState({
      completed: !isFreshBeta,
      day: 1,
    });
    this.placedStructures = [];

    this.company = {
      name: cleanCompanyName,
      tierTitle: isFreshBeta ? 'Hustler' : 'The Operator',
      reputation: startingRep,
      campaignId: `camp_${Date.now().toString(36)}_${Math.floor(Math.abs(options?.seed ?? 101))}`,
      campaignMode: isFreshBeta ? 'fresh_beta' : 'classic_sandbox',
      operatorOriginId: originId,
      finances: {
        cash: startingCash,
        dailyRevenue: isFreshBeta ? 0 : 82,
        dailyFuelCost: isFreshBeta ? 0 : 19.4,
        dailyWageCost: 0,
        dailyRankFees: isFreshBeta ? 14 : 42,
        dailyMaintenanceCost: 0,
        totalTripsToday: isFreshBeta ? 0 : 4,
        totalPassengersToday: isFreshBeta ? 0 : 59,
        lifetimeRevenue: isFreshBeta ? 0 : 82,
        fuelPricePerLitre: DEFAULT_FUEL_PRICE_PER_LITRE,
      },
    };

    const lvl1 = RANK_LEVEL_SPECS[1];
    this.rank = {
      id: 'rank-harare-central',
      name: 'Mbare–CBD Central Rank',
      district: 'Harare Central',
      level: 1,
      maxQueuePerBay: lvl1.maxQueuePerBay,
      boardingSpeedMultiplier: lvl1.boardingSpeedMultiplier,
      centerTile: { x: 8.8, y: 7.0 },
      footprint: { minX: 5.2, minY: 6.0, maxX: 11.6, maxY: 8.3 },
      dailyDepartures: isFreshBeta ? 0 : 4,
      marshalStatus: 'Level 1 — Basic Informal Dispatch',
      bays: [
        {
          bayNumber: 1,
          label: 'BAY 1 · MBARE',
          routeId: 'mbare-cbd',
          tile: { x: 7.2, y: 7.95 },
          waitingPassengers: 0,
          occupiedByVehicleId: isFreshBeta ? 'kombi-1' : null,
        },
        {
          bayNumber: 2,
          label: 'BAY 2 · GLEN VIEW',
          routeId: 'glen-view-cbd',
          tile: { x: 8.8, y: 7.95 },
          waitingPassengers: 0,
          occupiedByVehicleId: isFreshBeta ? null : 'kombi-2',
        },
        {
          bayNumber: 3,
          label: 'BAY 3 · AVONDALE',
          routeId: 'avondale-cbd',
          tile: { x: 10.4, y: 7.95 },
          waitingPassengers: 0,
          occupiedByVehicleId: null,
        },
      ],
    };

    // Initialize deterministic KE-D3 passenger queues, pricing & conservation ledger
    this.passengerState = createInitialPassengerSimulationState({
      seed: options?.seed,
      routeStates: this.routeStates,
      seedInitialStarterQueues: options?.seedInitialStarterQueues,
    });

    // Hydrate starter kombis' onboard passengers into real PassengerCohorts (100% conservation from tick 0)
    this.hydrateStarterVehicleManifests();

    this.pedestrians = createInitialPedestrians();
    this.notifications = isFreshBeta
      ? [
          this.makeNotification(
            'rank',
            `06:00 AM at Bay 1 — ${cleanCompanyName} is open! "First Light" is loading Mbare commuters.`
          ),
          this.makeNotification(
            'operations',
            'Tip: Click "Drive" anytime to take the wheel on real Harare streets, or manage fares & expansion from Central Rank.'
          ),
        ]
      : [
          this.makeNotification(
            'rank',
            'Harare Central Rank (Level 1) active. Morning commuters are queuing across CBD bays.'
          ),
          this.makeNotification(
            'operations',
            'Mbare Express (AEK 4821) en route along Simon Mazorodze Rd.'
          ),
        ];

    this.syncFleetInitialPositions();
    this.syncRankBayCountersFromQueues();
    evaluateCorridorMarkets({
      state: this.competitorState,
      routeStates: this.routeStates,
      fleet: this.fleet,
      companyReputation: this.company.reputation,
      companyName: this.company.name,
    });
    this.congestion = this.recomputeCongestion();
    this.missionState = createInitialMissionSystemState({
      autoStartFirstMission: isFreshBeta,
      initialMetrics: this.buildMissionMetrics(),
    });
  }

  private hydrateStarterVehicleManifests(): void {
    for (const v of this.fleet) {
      const route = getRouteById(v.assignedRouteId);
      v.manifest = createEmptyManifest();
      if (!route || v.passengersOnBoard <= 0) {
        v.passengersOnBoard = 0;
        continue;
      }
      const clampedCount = Math.min(v.capacity, Math.max(0, Math.floor(v.passengersOnBoard)));
      const cohort: PassengerCohort = {
        id: `pax-${this.passengerState.nextCohortSeq++}`,
        routeId: route.id,
        direction: v.routeDirection,
        originNodeId: v.routeDirection === 'outbound' ? route.originNodeId : route.destinationNodeId,
        destinationNodeId:
          v.routeDirection === 'outbound' ? route.destinationNodeId : route.originNodeId,
        count: clampedCount,
        createdAtTotalSimMin: 0,
        waitingSimMinutes: 2.5,
        patienceSimMinutes: 28,
        maxWillingFare: roundCurrency(route.baseFare * 1.25),
        fareLockedPerPax: route.baseFare,
        state: 'onboard',
      };
      v.manifest.onboardCohorts.push(cohort);
      v.passengersOnBoard = clampedCount;
      this.passengerState.accounting.totalGenerated += clampedCount;
      this.passengerState.accounting.totalBoarded += clampedCount;
    }
  }

  private syncFleetInitialPositions(): void {
    for (const vehicle of this.fleet) {
      const route = getRouteById(vehicle.assignedRouteId);
      if (!route) continue;
      const path = resolveRouteDirectionalPath(route, vehicle.routeDirection, this.roadGraph);
      if (!path.reachable || path.polyline.length < 2) continue;
      const step = advanceAlongRoadPolyline(
        path.polyline,
        path.intersectionPointIndices,
        vehicle.waypointIndex,
        vehicle.segmentProgress,
        0
      );
      vehicle.position = step.position;
      vehicle.heading = step.heading;
      vehicle.headingAngleRad = step.headingAngleRad;
      vehicle.waypointIndex = step.waypointIndex;
      vehicle.segmentProgress = step.segmentProgress;
      const edgeIdx = Math.min(path.edges.length - 1, Math.floor(step.waypointIndex / 2));
      vehicle.currentRoadName = path.edges[edgeIdx]?.roadName ?? 'Central Rank Apron';
    }
  }

  private syncRankBayCountersFromQueues(): void {
    for (const bay of this.rank.bays) {
      const bayNodeId = `cbd_bay_${bay.bayNumber}`;
      let totalWaitingAtBay = 0;
      for (const q of Object.values(this.passengerState.queues)) {
        if (q.direction === 'outbound' && q.originNodeId === bayNodeId) {
          totalWaitingAtBay += countCohortsPax(q.cohorts);
        }
      }
      bay.waitingPassengers = totalWaitingAtBay;
    }
  }

  private recomputeCongestion(): NetworkCongestionState {
    const bonuses = this.getConstructionBonuses();
    const effectiveMaxQueuePerBay =
      this.rank.maxQueuePerBay + Math.floor(bonuses.extraQueueCapacity / 3);
    const rankTotalWaiting = this.rank.bays.reduce((s, b) => s + b.waitingPassengers, 0);
    return computeNetworkCongestion({
      graph: this.roadGraph,
      fleet: this.fleet,
      period: this.clock.getTimePeriod(),
      rankTotalWaiting,
      rankTotalCapacity: effectiveMaxQueuePerBay * this.rank.bays.length,
    });
  }

  public getClock(): GameClock {
    return this.clock;
  }

  public isPaused(): boolean {
    return this.clock.isPaused();
  }

  public setPaused(paused: boolean): void {
    this.clock.setPaused(paused);
  }

  public togglePause(): boolean {
    return this.clock.togglePause();
  }

  public getSpeed(): SimSpeed {
    return this.clock.getSpeed();
  }

  public setSpeed(speed: SimSpeed): void {
    this.clock.setSpeed(speed);
  }

  public getFleet(): readonly FleetVehicle[] {
    return this.fleet;
  }

  public getVehicleById(id: string): FleetVehicle | undefined {
    return this.fleet.find((v) => v.id === id);
  }

  public getEmployees(): readonly Employee[] {
    return this.employees;
  }

  public getStaffState(): StaffSystemState {
    return cloneStaffSystemState(this.staffState);
  }

  public getFinanceLedger(): FinanceLedgerState {
    return cloneFinanceLedgerState(this.financeLedger);
  }

  public getCreditFacility(): CreditFacilityState {
    return cloneCreditFacilityState(this.creditFacility);
  }

  public getCompetitorState(): CompetitorMarketState {
    return cloneCompetitorMarketState(this.competitorState);
  }

  public getEventState(): EventSystemState {
    return cloneEventSystemState(this.eventState);
  }

  public getProgressionState(): ProgressionState {
    return cloneProgressionState(this.progression);
  }

  public getMetropolitanWorld(): MetropolitanWorldState {
    return cloneMetropolitanWorldState(this.metropolitanWorld);
  }

  public getStoryState(): StoryState {
    return cloneStoryState(this.storyState);
  }

  public getDailyOperationsState(): DailyOperationsState {
    return cloneDailyOperationsState(this.dailyOpsState);
  }

  public getAssociationState(): AssociationState {
    return cloneAssociationState(this.associationState);
  }

  public getPlaystyleState(): PlaystyleState {
    return clonePlaystyleState(this.playstyleState);
  }

  public performAssociationAction(actionId: AssociationActionId): AssociationActionResult {
    const avgCond =
      this.fleet.length > 0
        ? this.fleet.reduce((s, v) => s + (v.condition / Math.max(1, v.maxCondition)) * 100, 0) /
          this.fleet.length
        : 100;
    const res = executeAssociationAction({
      state: this.associationState,
      actionId,
      availableCash: this.company.finances.cash,
      currentDay: this.clock.getDay(),
      avgFleetConditionPct: avgCond,
    });
    if (!res.ok) return res;

    if (res.cost > 0) {
      this.applyCashChange('event', -res.cost, res.message, actionId);
    }
    if (res.reputationDelta !== 0) {
      this.company.reputation = Math.max(
        10,
        Math.min(100, roundCurrency(this.company.reputation + res.reputationDelta))
      );
    }
    if (res.moraleBoostAllStaff > 0 || res.fatigueReliefAllStaff > 0) {
      for (const emp of this.employees) {
        emp.morale = Math.min(100, roundCurrency(emp.morale + res.moraleBoostAllStaff));
        emp.fatigue = Math.max(0, roundCurrency(emp.fatigue - res.fatigueReliefAllStaff));
      }
    }
    this.pushNotification('progression', res.message);
    this.evaluateEmpireProgression();
    return res;
  }

  public dismissStoryOnboarding(): void {
    this.storyState.onboardingDismissed = true;
  }

  public markOnboardingStep(stepId: OnboardingStepId): boolean {
    return markOnboardingStepComplete(this.onboardingGuide, stepId, this.clock.getDay());
  }

  public setOnboardingSkipped(skipped: boolean): void {
    this.onboardingGuide.skipped = Boolean(skipped);
  }

  public setOnboardingMinimized(minimized: boolean): void {
    this.onboardingGuide.minimized = Boolean(minimized);
  }

  public restartOnboardingGuide(): void {
    this.onboardingGuide = createInitialOnboardingGuideState({ completed: false });
  }

  public getActivePassengerTrip(): ActivePassengerTrip | null {
    return cloneActivePassengerTrip(this.drivingStats.activePassengerTrip);
  }

  public setActivePassengerTrip(trip: ActivePassengerTrip | null): void {
    this.drivingStats.activePassengerTrip = cloneActivePassengerTrip(trip);
  }

  public startCampaignMission(missionId: string): {
    ok: boolean;
    error?: string;
    message?: string;
  } {
    const res = startCampaignMission(this.missionState, missionId, this.buildMissionMetrics());
    if (!res.ok || !res.mission) {
      return { ok: false, error: res.error ?? 'Could not start mission.' };
    }
    const msg = `Mission started: ${res.mission.title} — ${res.mission.briefing}`;
    this.pushNotification('progression', msg);
    this.evaluateAndApplyMissions();
    return { ok: true, message: msg };
  }

  public abandonCampaignMission(): boolean {
    const ok = abandonActiveCampaignMission(this.missionState);
    if (ok) {
      this.pushNotification('operations', 'Mission paused. Operate freely and resume from Missions anytime.');
    }
    return ok;
  }

  public retryCampaignMission(): {
    ok: boolean;
    error?: string;
    message?: string;
  } {
    const res = retryActiveCampaignMission(this.missionState, this.buildMissionMetrics());
    if (!res.ok || !res.mission) {
      return { ok: false, error: res.error ?? 'Could not retry mission.' };
    }
    const msg = `Retrying mission: ${res.mission.title}.`;
    this.pushNotification('progression', msg);
    this.evaluateAndApplyMissions();
    return { ok: true, message: msg };
  }

  public recordMissionDrivingEvent(event: MissionDrivingEvent): void {
    applyMissionDrivingEvent(this.missionState, event);
    this.evaluateAndApplyMissions();
  }

  public getActiveMissionDestinationPoiId(): string | null {
    const active = this.missionState.activeMission;
    if (!active || active.status !== 'active') return null;
    const def = getMissionById(active.missionId);
    return def?.destinationPoiId ?? null;
  }

  public getActiveMissionNavGuidance(): ActiveMissionNavGuidance | null {
    return getActiveMissionNavGuidance(this.missionState);
  }

  private buildMissionMetrics(): MissionMetricsSnapshot {
    const maxCond =
      this.fleet.length > 0
        ? Math.max(...this.fleet.map((v) => (v.condition / Math.max(1, v.maxCondition)) * 100))
        : 0;
    const avgCond =
      this.fleet.length > 0
        ? this.fleet.reduce((s, v) => s + (v.condition / Math.max(1, v.maxCondition)) * 100, 0) /
          this.fleet.length
        : 0;
    const drivenVeh = this.playerDrivenVehicleId
      ? this.fleet.find((v) => v.id === this.playerDrivenVehicleId)
      : null;
    const drivenCond = drivenVeh
      ? (drivenVeh.condition / Math.max(1, drivenVeh.maxCondition)) * 100
      : null;
    const opStructures = this.placedStructures.filter(
      (s) => s.state === 'operational'
    ).length;
    const mechanicCount = this.employees.filter(
      (e) => e.role === 'mechanic' && e.status !== 'suspended'
    ).length;

    return {
      currentDay: this.clock.getDay(),
      cash: this.company?.finances?.cash ?? 0,
      lifetimeRevenue: this.company?.finances?.lifetimeRevenue ?? 0,
      reputation: this.company?.reputation ?? 40,
      fleetCount: this.fleet.length,
      ownedRoutesCount: (this.routeStates ?? []).filter((r) => r.owned).length,
      rankLevel: this.rank?.level ?? 1,
      operationalStructuresCount: opStructures,
      mechanicCount,
      totalCompletedJourneys: this.passengerState?.accounting?.totalCompleted ?? 0,
      maxVehicleConditionPct: maxCond,
      avgFleetConditionPct: avgCond,
      activeDrivenVehicleConditionPct: drivenCond,
      inDrivingMode: Boolean(this.playerDrivenVehicleId),
    };
  }

  private evaluateAndApplyMissions(): void {
    const evalRes = evaluateCampaignMissions(this.missionState, this.buildMissionMetrics());
    if (evalRes.cashReward > 0 && evalRes.completedMission) {
      this.applyCashChange(
        'progression_reward',
        evalRes.cashReward,
        `Mission complete: ${evalRes.completedMission.title}${evalRes.optionalBonusEarned ? ' (+Bonus)' : ''}`,
        evalRes.completedMission.id
      );
    }
    if (evalRes.reputationDelta !== 0) {
      this.company.reputation = applyConductReputationDelta(
        this.company.reputation,
        evalRes.reputationDelta,
        evalRes.completedMission ? 'story_chapter' : 'compliance_violation'
      );
    }
    for (const [charId, delta] of Object.entries(evalRes.characterTrustDeltas)) {
      const rel = this.storyState.relationships[charId as keyof typeof this.storyState.relationships];
      if (rel && typeof delta === 'number' && delta !== 0) {
        rel.score = Math.max(-100, Math.min(100, roundCurrency(rel.score + delta)));
      }
    }
    if (evalRes.completedMission) {
      const bonusTxt = evalRes.optionalBonusEarned
        ? ` + ${evalRes.completedMission.optionalBonusReward.label}`
        : '';
      this.pushNotification(
        'progression',
        `Mission Complete: ${evalRes.completedMission.title} (+US$${evalRes.cashReward}${bonusTxt})!`
      );
    }
    if (evalRes.failedMission) {
      this.pushNotification(
        'operations',
        `Mission Failed (${evalRes.failedMission.mission.title}): ${evalRes.failedMission.reason}`
      );
    }
    if (evalRes.stagePromotedTo) {
      this.pushNotification(
        'progression',
        `Campaign Stage ${evalRes.stagePromotedTo.stageIndex}: ${evalRes.stagePromotedTo.title} — ${evalRes.stagePromotedTo.unlockSummary}`
      );
    }
  }

  public unlockDistrict(districtId: MetropolitanDistrictId): DistrictUnlockResult {
    const res = unlockMetropolitanDistrict({
      state: this.metropolitanWorld,
      districtId,
      availableCash: this.company.finances.cash,
      reputation: this.company.reputation,
      currentChapter: this.storyState.currentChapterNumber,
    });
    if (!res.ok) return res;

    if (res.cost > 0) {
      this.applyCashChange('route_license', -res.cost, res.message, districtId);
    }
    this.company.reputation = Math.min(100, roundCurrency(this.company.reputation + 1.5));
    this.pushNotification('progression', res.message);
    this.evaluateEmpireProgression();
    return res;
  }

  private buildEmpireLegacyInput(): EmpireLegacyInput {
    return {
      cash: this.company.finances.cash,
      totalDebt: computeTotalDebt(this.creditFacility),
      lifetimeRevenue: this.company.finances.lifetimeRevenue,
      reputation: this.company.reputation,
      fleetCount: this.fleet.length,
      distinctArchetypesOwned: new Set(this.fleet.map((v) => v.archetypeId)).size,
      ownedRouteCount: this.routeStates.filter((r) => r.owned).length,
      unlockedDistrictCount: this.metropolitanWorld.unlockedDistrictIds.length,
      discoveredDistrictCount: this.drivingStats.discoveredDistrictIds?.length ?? 1,
      drivingContractsCompleted: this.drivingStats.mastery?.totalContractsCompleted ?? 0,
      operationalStructuresCount: this.placedStructures.filter(
        (s) => s.state === 'operational'
      ).length,
      totalComplianceViolations: this.complianceState.history.filter(
        (e) => e.outcome !== 'routine_pass'
      ).length,
      storyState: this.storyState,
    };
  }

  public makeStoryDecision(
    decisionId: string,
    choiceId: string
  ): StoryChoiceActionResult {
    const res = resolveStoryDecision({
      state: this.storyState,
      decisionId,
      choiceId,
      availableCash: this.company.finances.cash,
      currentDay: this.clock.getDay(),
      legacyInput: this.buildEmpireLegacyInput(),
    });
    if (!res.ok) return res;

    if (res.cashDelta !== 0) {
      this.applyCashChange('progression_reward', res.cashDelta, res.message, decisionId);
    }
    if (res.reputationDelta !== 0) {
      this.company.reputation = applyConductReputationDelta(
        this.company.reputation,
        res.reputationDelta,
        'story_decision'
      );
    }
    for (const dId of res.unlockDistrictIds) {
      unlockMetropolitanDistrict({
        state: this.metropolitanWorld,
        districtId: dId,
        availableCash: this.company.finances.cash,
        reputation: this.company.reputation,
        currentChapter: this.storyState.currentChapterNumber,
        bypassCostAndChecks: true,
      });
    }
    this.pushNotification('progression', res.message);
    this.evaluateEmpireProgression();
    return res;
  }

  private buildStoryMetrics() {
    return {
      journeysCompleted: this.passengerState.accounting.totalCompleted,
      routesOwned: this.routeStates.filter((r) => r.owned).length,
      fleetCount: this.fleet.length,
      reputation: this.company.reputation,
      rankLevel: this.rank.level,
      operationalStructures: this.placedStructures.filter((s) => s.state === 'operational')
        .length,
      mechanicCount: this.employees.filter((e) => e.role === 'mechanic').length,
      staffCount: this.employees.length,
      offscreenTripsCompleted: this.metropolitanWorld.totalOffscreenTripsCompleted,
      districtsUnlocked: this.metropolitanWorld.unlockedDistrictIds.length,
      drivingContractsCompleted: this.drivingStats.mastery?.totalContractsCompleted ?? 0,
      districtsDiscovered: this.drivingStats.discoveredDistrictIds?.length ?? 1,
      currentDay: this.clock.getDay(),
    };
  }

  public getActiveStoryFlags(): readonly string[] {
    return this.storyState.flags;
  }

  public getCampaignConsequences(): CampaignConsequenceModifiers {
    return computeCampaignConsequences(this.storyState);
  }

  public evaluateEmpireProgression(): void {
    const res = evaluateProgression({
      state: this.progression,
      fleet: this.fleet,
      routeStates: this.routeStates,
      reputation: this.company.reputation,
      lifetimeRevenue: this.company.finances.lifetimeRevenue,
      rankLevel: this.rank.level,
      operationalStructuresCount: this.placedStructures.filter(
        (s) => s.state === 'operational'
      ).length,
      hasDepotMechanic: this.employees.some((e) => e.role === 'mechanic'),
      totalCompletedJourneys: this.passengerState.accounting.totalCompleted,
      currentDay: this.clock.getDay(),
    });

    const curTier = getTierSpecById(this.progression.currentTierId);
    this.company.tierTitle = curTier.title;

    if (res.tierChangedTo) {
      if (res.tierChangedTo.cashBonusOnReach > 0) {
        this.applyCashChange(
          'progression_reward',
          res.tierChangedTo.cashBonusOnReach,
          `Promoted to ${res.tierChangedTo.title} tier grant`
        );
      }
      this.pushNotification(
        'progression',
        `Promoted to ${res.tierChangedTo.title}! ${res.tierChangedTo.tagline}`
      );
    }

    for (const ms of res.newlyCompletedMilestones) {
      if (ms.rewardCash > 0) {
        this.applyCashChange(
          'progression_reward',
          ms.rewardCash,
          `Milestone achieved: ${ms.title}`
        );
      }
      if (ms.rewardReputation > 0) {
        this.company.reputation = applyConductReputationDelta(
          this.company.reputation,
          ms.rewardReputation,
          'milestone'
        );
      }
      this.pushNotification(
        'progression',
        `Milestone Complete: ${ms.title} (+US$${ms.rewardCash}, +${ms.rewardReputation} Rep)!`
      );
    }

    // Track B + C: Evaluate 12-Chapter Story progression & physical Greater Harare district unlocks
    const storyEval = evaluateStoryProgress(this.storyState, this.buildStoryMetrics());
    if (storyEval.chapterCompleted) {
      if (storyEval.cashReward > 0) {
        this.applyCashChange(
          'progression_reward',
          storyEval.cashReward,
          `Story Ch.${storyEval.chapterCompleted.chapterNumber} complete: ${storyEval.chapterCompleted.title}`
        );
      }
      if (storyEval.reputationReward > 0) {
        this.company.reputation = applyConductReputationDelta(
          this.company.reputation,
          storyEval.reputationReward,
          'story_chapter'
        );
      }
      for (const distId of storyEval.unlockDistrictIds) {
        unlockMetropolitanDistrict({
          state: this.metropolitanWorld,
          districtId: distId,
          availableCash: this.company.finances.cash,
          reputation: this.company.reputation,
          currentChapter: this.storyState.currentChapterNumber,
          bypassCostAndChecks: true,
        });
      }
      this.pushNotification(
        'progression',
        `Story Chapter ${storyEval.chapterCompleted.chapterNumber} Complete: ${storyEval.chapterCompleted.completionSummary}`
      );
    }

    // KE-GAMEPLAY1: Evaluate active campaign mission & 6-stage progression
    this.evaluateAndApplyMissions();

    // KE-D17: Evaluate Daily Operating Challenges
    const avgFleetCond =
      this.fleet.length > 0
        ? this.fleet.reduce((s, v) => s + (v.condition / Math.max(1, v.maxCondition)) * 100, 0) /
          this.fleet.length
        : 100;
    const dailyEval = evaluateDailyChallenges({
      state: this.dailyOpsState,
      dailyPassengers: this.company.finances.totalPassengersToday,
      dailyTrips: this.company.finances.totalTripsToday,
      dailyRevenue: this.company.finances.dailyRevenue,
      avgFleetConditionPct: avgFleetCond,
    });
    for (const doneCh of dailyEval.newlyCompleted) {
      if (doneCh.rewardCash > 0) {
        this.applyCashChange('progression_reward', doneCh.rewardCash, `Daily Challenge: ${doneCh.title}`, doneCh.id);
      }
      if (doneCh.rewardReputation > 0) {
        this.company.reputation = applyConductReputationDelta(
          this.company.reputation,
          doneCh.rewardReputation,
          'daily_challenge'
        );
      }
      this.pushNotification(
        'progression',
        `Daily Challenge Complete: ${doneCh.title} (+US$${doneCh.rewardCash}, +${doneCh.rewardReputation} Rep)!`
      );
    }

    // KE-D19: Evaluate Playstyle Mastery Badges
    const badgeEval = evaluatePlaystyleBadges({
      state: this.playstyleState,
      totalCompletedJourneys: this.passengerState.accounting.totalCompleted,
      quantumCount: this.fleet.filter((v) => v.archetypeId === 'newer_hiace').length,
      reputation: this.company.reputation,
      operationalStructuresCount: this.placedStructures.filter((s) => s.state === 'operational')
        .length,
      rankLevel: this.rank.level,
      unlockedDistrictsCount: this.metropolitanWorld.unlockedDistrictIds.length,
      offscreenTripsCompleted: this.metropolitanWorld.totalOffscreenTripsCompleted,
      isCouncilSeat: this.associationState.tier === 'council_seat',
    });
    for (const badge of badgeEval.newlyUnlocked) {
      if (badge.rewardCash > 0) {
        this.applyCashChange('progression_reward', badge.rewardCash, `Playstyle Mastery: ${badge.title}`, badge.id);
      }
      if (badge.rewardReputation > 0) {
        this.company.reputation = Math.min(
          100,
          roundCurrency(this.company.reputation + badge.rewardReputation)
        );
      }
      this.pushNotification(
        'progression',
        `Playstyle Mastery Unlocked: ${badge.title} (${badge.perkSummary})!`
      );
    }
  }

  public triggerCityEvent(definitionId: string): ActiveHarareEvent {
    const evt = triggerEventById({
      state: this.eventState,
      definitionId,
      day: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
    });
    this.pushNotification('event', `Harare Alert: ${evt.title} — ${evt.description}`);
    return evt;
  }

  public respondToEvent(optionId: string): EventActionResult {
    const res = respondToActiveEvent({
      state: this.eventState,
      optionId,
      availableCash: this.company.finances.cash,
    });
    if (!res.ok) return res;

    if (res.cashDelta !== 0) {
      this.applyCashChange('event', res.cashDelta, res.message);
    }
    if (res.reputationDelta !== 0) {
      this.company.reputation = Math.max(
        10,
        Math.min(100, roundCurrency(this.company.reputation + res.reputationDelta))
      );
    }
    this.pushNotification('event', res.message);
    return res;
  }

  public verifyLedgerReconciliation() {
    return verifyLedgerReconciliation(this.financeLedger, this.company.finances.cash);
  }

  /**
   * Single authoritative cash mutation channel: every inflow/outflow updates company cash,
   * appends an immutable ledger transaction, and refreshes financial distress status.
   */
  protected applyCashChange(
    category: TransactionCategory,
    delta: number,
    description: string,
    entityId?: string
  ): void {
    const roundedDelta = roundCurrency(delta);
    if (Math.abs(roundedDelta) < 0.005) return;
    this.company.finances.cash = roundCurrency(this.company.finances.cash + roundedDelta);
    recordLedgerTransaction({
      ledger: this.financeLedger,
      day: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
      category,
      amount: roundedDelta,
      balanceAfter: this.company.finances.cash,
      description,
      entityId,
    });
    this.creditFacility.distressStatus = evaluateDistressStatus(
      this.company.finances.cash,
      this.creditFacility
    );
  }

  // =========================================================================
  // LOANS & CREDIT FACILITY ACTIONS (KE-D5)
  // =========================================================================

  public takeLoan(offerId: LoanOfferId): LoanActionResult<{ loan: ActiveLoan }> {
    const campaignConseq = computeCampaignConsequences(this.storyState);
    const res = takeLoanOffer({
      state: this.creditFacility,
      offerId,
      currentCash: this.company.finances.cash,
      reputation: this.company.reputation,
      fleetCount: this.fleet.length,
      rankLevel: this.rank.level,
      currentDay: this.clock.getDay(),
      creditScoreBonus: campaignConseq.creditScoreBonus,
    });
    if (!res.ok || !res.data) return res;

    this.applyCashChange(
      'loan_disbursement',
      res.cashDelta,
      `${res.data.loan.name} (${res.data.loan.lenderName})`,
      res.data.loan.loanId
    );
    this.pushNotification('finance', res.message);
    return res;
  }

  public payOffLoan(loanId: string): LoanActionResult<{ loan: ActiveLoan; paidAmount: number }> {
    const res = payOffLoanEarly({
      state: this.creditFacility,
      loanId,
      availableCash: this.company.finances.cash,
    });
    if (!res.ok || !res.data) return res;

    this.applyCashChange(
      'loan_repayment',
      res.cashDelta,
      `Early payoff: ${res.data.loan.name}`,
      res.data.loan.loanId
    );
    this.pushNotification('finance', res.message);
    return res;
  }

  public getVehicleCrewEffects(vehicleId: string): VehicleCrewEffects | null {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return null;
    return computeVehicleCrewEffects({
      vehicle,
      employees: this.employees,
      period: this.clock.getTimePeriod(),
    });
  }

  // =========================================================================
  // STAFF RECRUITMENT, SHIFTS, FATIGUE, INCIDENTS & PAYROLL ACTIONS (KE-D4)
  // =========================================================================

  public hireStaffCandidate(candidateId: string): StaffActionResult<{ employee: Employee }> {
    const res = hireStaffCandidate({
      state: this.staffState,
      employees: this.employees,
      candidateId,
      availableCash: this.company.finances.cash,
      currentDay: this.clock.getDay(),
    });
    if (!res.ok) return res;

    this.applyCashChange('staff_recruitment', -res.cost, `Recruited ${res.data?.employee.fullName ?? 'staff'}`, res.data?.employee.id);
    this.pushNotification('staff', res.message);
    this.evaluateAndApplyMissions();
    return res;
  }

  public rejectStaffCandidate(candidateId: string): StaffActionResult {
    const res = rejectStaffCandidate(this.staffState, candidateId);
    if (res.ok) {
      this.pushNotification('staff', res.message);
    }
    return res;
  }

  public refreshStaffCandidates(): StaffActionResult {
    const cost = STAFF_CONFIG.candidateRefreshCost;
    if (this.company.finances.cash < cost) {
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Need US$${cost} to advertise and refresh the recruitment pool.`,
      };
    }
    this.applyCashChange('staff_recruitment', -cost, 'Harare staff recruitment advertising');
    refreshCandidatePool(this.staffState, this.clock.getDay(), this.company.reputation);
    const msg = `Published Harare recruitment call: 5 fresh candidates arrived (-US$${cost}).`;
    this.pushNotification('staff', msg);
    return { ok: true, cost, message: msg };
  }

  public dismissStaffMember(employeeId: string): StaffActionResult {
    const res = dismissStaffMember({
      employees: this.employees,
      fleet: this.fleet,
      employeeId,
    });
    if (res.ok) {
      this.pushNotification('staff', res.message);
    }
    return res;
  }

  public assignStaffToVehicle(
    employeeId: string,
    vehicleId: string | null
  ): StaffActionResult<{ employeeId: string; vehicleId: string | null }> {
    const res = assignStaffToVehicle({
      employees: this.employees,
      fleet: this.fleet,
      employeeId,
      vehicleId,
    });
    if (res.ok) {
      this.pushNotification('staff', res.message);
    }
    return res;
  }

  public setStaffShift(employeeId: string, shift: ShiftPattern): StaffActionResult {
    const res = setEmployeeShift(this.employees, employeeId, shift);
    if (res.ok) {
      this.pushNotification('staff', res.message);
    }
    return res;
  }

  public restStaffMember(employeeId: string): StaffActionResult {
    const res = sendEmployeeToRest(this.employees, employeeId);
    if (res.ok) {
      this.pushNotification('staff', res.message);
    }
    return res;
  }

  public resolveStaffIncident(
    incidentId: string,
    optionId: string
  ): StaffActionResult<{ incident: StaffIncident; reputationDelta: number }> {
    const res = resolveStaffIncident({
      state: this.staffState,
      employees: this.employees,
      incidentId,
      optionId,
      availableCash: this.company.finances.cash,
    });
    if (!res.ok) return res;

    if (res.cost > 0) {
      this.applyCashChange('staff_incident', -res.cost, res.message, incidentId);
    }
    if (res.data && res.data.reputationDelta !== 0) {
      this.company.reputation = Math.max(
        10,
        Math.min(100, roundCurrency(this.company.reputation + res.data.reputationDelta))
      );
    }
    this.pushNotification('staff', res.message);
    return res;
  }

  public getRank(): CommuterRankState {
    return this.rank;
  }

  public getCompany(): CompanyProfile {
    return this.company;
  }

  public getPlacedStructures(): readonly PlacedStructure[] {
    return this.placedStructures;
  }

  public getConstructionBonuses(): ConstructionAggregateBonuses {
    return computeConstructionBonuses(this.placedStructures);
  }

  public getRouteStates(): readonly RouteRuntimeState[] {
    return this.routeStates;
  }

  public getOwnedRouteIds(): string[] {
    return this.routeStates.filter((rs) => rs.owned).map((rs) => rs.routeId);
  }

  public isRouteOwned(routeId: string): boolean {
    return isRouteOwned(this.routeStates, routeId);
  }

  public getRouteCoverage(): RouteCoverageSummary {
    return computeRouteCoverageSummary(this.fleet, this.routeStates);
  }

  public getPassengerState(): PassengerSimulationState {
    return clonePassengerSimulationState(this.passengerState);
  }

  public getCongestion(): NetworkCongestionState {
    return this.congestion;
  }

  public verifyPassengerConservation(): ConservationCheckResult {
    return verifyPassengerConservation(this.passengerState, this.fleet);
  }

  public getRouteFare(routeId: string): number {
    const pricing = this.passengerState.pricing[routeId];
    if (pricing) return pricing.setFare;
    return getRouteById(routeId)?.baseFare ?? 1.0;
  }

  /**
   * Adjusts an owned corridor's passenger fare within its legal [minFare, maxFare] band (Workstream F).
   * Smoothed fare elasticity responds cleanly over simulation time without instability.
   */
  public setRouteFare(
    routeId: string,
    proposedFare: number
  ): RouteActionResult<{ routeId: string; fare: number; demandMultiplier: number }> {
    const route = getRouteById(routeId);
    if (!route) {
      return { ok: false, cost: 0, message: '', error: `Unknown corridor: ${routeId}.` };
    }
    if (!this.isRouteOwned(routeId)) {
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Acquire ${route.name} before adjusting its fare.`,
      };
    }

    const clamped = clampRouteFare(route, proposedFare);
    let pricing = this.passengerState.pricing[routeId];
    if (!pricing) {
      pricing = {
        routeId,
        setFare: clamped,
        effectiveFare: clamped,
        demandMultiplier: computeFareElasticityMultiplier(route, clamped),
      };
      this.passengerState.pricing[routeId] = pricing;
    } else {
      pricing.setFare = clamped;
    }

    const rs = this.routeStates.find((r) => r.routeId === routeId);
    if (rs) {
      rs.currentFare = clamped;
    }

    const targetMult = computeFareElasticityMultiplier(route, clamped);
    const msg = `Set ${route.name} fare to US$${clamped.toFixed(2)} (target demand ${Math.round(targetMult * 100)}%).`;
    this.pushNotification('operations', msg);
    return {
      ok: true,
      cost: 0,
      message: msg,
      data: { routeId, fare: clamped, demandMultiplier: targetMult },
    };
  }

  public adjustRouteFareByStep(
    routeId: string,
    direction: 'up' | 'down'
  ): RouteActionResult<{ routeId: string; fare: number; demandMultiplier: number }> {
    const cur = this.getRouteFare(routeId);
    const delta =
      direction === 'up'
        ? TRANSPORT_SIM_CONFIG.fareStepUsd
        : -TRANSPORT_SIM_CONFIG.fareStepUsd;
    return this.setRouteFare(routeId, roundCurrency(cur + delta));
  }

  // =========================================================================
  // ROAD NETWORK, ROUTE ACQUISITION & FLEET DISPATCH ACTIONS (KE-D2)
  // =========================================================================

  public acquireRoute(routeId: string): RouteActionResult<{ route: RouteDefinition }> {
    const targetRoute = getRouteById(routeId);
    if (targetRoute && !isDistrictUnlocked(this.metropolitanWorld, targetRoute.district)) {
      const dist = getDistrictById(targetRoute.district);
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Unlock ${dist?.name ?? targetRoute.district} district on the Greater Harare Map (Chapter ${dist?.minChapter ?? 2}+) before licensing this route.`,
      };
    }

    const res = attemptAcquireRoute({
      routeId,
      routeStates: this.routeStates,
      availableCash: this.company.finances.cash,
      currentDay: this.clock.getState().day,
    });
    if (!res.ok) return res;

    this.applyCashChange('route_license', -res.cost, `Acquired ${res.data?.route.name ?? routeId} corridor license`, routeId);
    this.company.reputation = Math.min(100, roundCurrency(this.company.reputation + 1.5));
    this.pushNotification('operations', res.message);
    this.evaluateAndApplyMissions();
    return res;
  }

  public assignVehicleToRoute(
    vehicleId: string,
    routeId: string,
    dispatchImmediately: boolean = false
  ): RouteActionResult<{ vehicleId: string; routeId: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) {
      return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    }

    // Validate before touching passengers by using pure routeManager transition
    const prevRoute = vehicle.assignedRouteId;
    const prevManifest = cloneManifest(vehicle.manifest);
    const prevPaxCount = vehicle.passengersOnBoard;

    const res = assignVehicleToOwnedRoute({
      vehicle,
      routeId,
      routeStates: this.routeStates,
      graph: this.roadGraph,
      dispatchImmediately,
    });
    if (!res.ok) {
      vehicle.manifest = prevManifest;
      vehicle.passengersOnBoard = prevPaxCount;
      return res;
    }

    // Preserve 100% passenger conservation: return any boarding/onboard passengers from previous assignment to their origin queue!
    if (prevRoute !== routeId || countManifestBoarding(vehicle.manifest) > 0 || countManifestOnboard(vehicle.manifest) > 0) {
      returnVehiclePassengersToOriginQueues(this.passengerState, vehicle);
    }
    const newRoute = getRouteById(routeId);
    if (newRoute) {
      vehicle.metropolitan = {
        simTier: 'local_3d',
        offscreenLegDistanceKm: computeOffscreenLegDistanceKm(newRoute.distanceKm),
        offscreenProgressKm: 0,
        etaSimMinutes: 0,
        currentDistrictId: 'cbd',
        currentLocationLabel: 'Harare CBD Central Rank',
        corridorProgress01: 0,
      };
    }

    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }

    this.syncRankBayCountersFromQueues();
    this.congestion = this.recomputeCongestion();
    this.pushNotification('operations', res.message);
    this.evaluateAndApplyMissions();
    return res;
  }

  public dispatchVehicle(
    vehicleId: string
  ): RouteActionResult<{ vehicleId: string; routeId: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) {
      return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    }

    // Ensure no passenger is stranded mid-boarding step when manually dispatched
    while (vehicle.manifest.boardingQueue.length > 0) {
      const c = vehicle.manifest.boardingQueue.shift()!;
      const curOnboard = countManifestOnboard(vehicle.manifest);
      if (curOnboard + c.count <= vehicle.capacity) {
        c.state = 'onboard';
        vehicle.manifest.onboardCohorts.push(c);
      } else {
        c.state = 'waiting';
        const q = this.passengerState.queues[makeQueueKey(c.routeId, c.direction)];
        if (q) q.cohorts.unshift(c);
      }
    }
    vehicle.manifest.transferTimerSimMinutes = 0;
    vehicle.passengersOnBoard = countManifestOnboard(vehicle.manifest);

    const res = dispatchAssignedVehicle({
      vehicle,
      routeStates: this.routeStates,
      graph: this.roadGraph,
    });
    if (!res.ok) return res;

    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }

    this.syncRankBayCountersFromQueues();
    this.congestion = this.recomputeCongestion();
    this.pushNotification('operations', res.message);
    this.evaluateAndApplyMissions();
    return res;
  }

  public triggerVehicleBreakdown(
    vehicleId: string,
    reason: string = 'Mechanical breakdown on route'
  ): RouteActionResult<{ vehicleId: string; passengersReturned: number }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) {
      return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    }
    const returned = returnVehiclePassengersToOriginQueues(this.passengerState, vehicle);
    vehicle.status = 'broken_down';
    vehicle.awaitingDispatch = false;
    if (vehicle.metropolitan) {
      vehicle.metropolitan.simTier = 'local_3d';
      vehicle.metropolitan.etaSimMinutes = 0;
    }
    vehicle.condition = Math.max(15, roundCurrency(vehicle.condition - 12));
    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }
    this.syncRankBayCountersFromQueues();
    this.congestion = this.recomputeCongestion();
    const msg = `${vehicle.name} broke down (${reason}). ${returned > 0 ? `${returned} passengers safely returned to rank queue.` : 'No passengers aboard.'}`;
    this.pushNotification('operations', msg);
    return { ok: true, cost: 0, message: msg, data: { vehicleId, passengersReturned: returned } };
  }

  public setVehicleMaintenance(
    vehicleId: string,
    inMaintenance: boolean
  ): RouteActionResult<{ vehicleId: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) {
      return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    }
    if (inMaintenance) {
      returnVehiclePassengersToOriginQueues(this.passengerState, vehicle);
      vehicle.status = 'maintenance';
      vehicle.awaitingDispatch = false;
      for (const bay of this.rank.bays) {
        if (bay.occupiedByVehicleId === vehicleId) {
          bay.occupiedByVehicleId = null;
        }
      }
      this.syncRankBayCountersFromQueues();
      this.congestion = this.recomputeCongestion();
      const msg = `${vehicle.name} pulled off route for workshop maintenance.`;
      this.pushNotification('operations', msg);
      return { ok: true, cost: 0, message: msg, data: { vehicleId } };
    }

    vehicle.status = 'idle';
    vehicle.awaitingDispatch = true;
    const msg = `${vehicle.name} cleared from maintenance and ready for dispatch.`;
    this.pushNotification('operations', msg);
    return { ok: true, cost: 0, message: msg, data: { vehicleId } };
  }

  // =========================================================================
  // GARAGE & MODULAR VEHICLE ACTIONS (KE-D1)
  // =========================================================================

  public buyVehicle(
    archetypeId: VehicleArchetypeId,
    routeId: string,
    customName?: string
  ): GarageActionResult<FleetVehicle> {
    if (!this.isRouteOwned(routeId)) {
      const r = getRouteById(routeId);
      return {
        ok: false,
        error: `Cannot assign new kombi to unowned route ${r?.name ?? routeId}. Acquire the route first.`,
      };
    }
    const res = purchaseNewVehicle({
      archetypeId,
      routeId,
      customName,
      availableCash: this.company.finances.cash,
      existingFleet: this.fleet,
      companyReputation: this.company.reputation,
      currentDay: this.clock.getDay(),
    });
    if (!res.ok || !res.data) return res;

    this.applyCashChange('vehicle_purchase', -res.cost, `Purchased ${res.data.name}`, res.data.id);
    this.fleet.push(res.data);
    this.congestion = this.recomputeCongestion();
    this.pushNotification('operations', res.message);
    this.evaluateAndApplyMissions();
    return res;
  }

  public renameVehicle(vehicleId: string, proposedName: string): GarageActionResult<{ name: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };
    const clean = proposedName.replace(/\s+/g, ' ').trim();
    if (clean.length < 2 || clean.length > 28) {
      return { ok: false, error: 'Kombi name must be between 2 and 28 characters.' };
    }
    const prev = vehicle.name;
    vehicle.name = clean;
    const msg = `Renamed ${prev} to "${clean}" (${vehicle.registrationPlate}).`;
    this.pushNotification('operations', msg);
    return { ok: true, cost: 0, message: msg, data: { name: clean } };
  }

  public sellVehicle(vehicleId: string): GarageActionResult<{ refund: number }> {
    if (this.fleet.length <= 1) {
      return { ok: false, error: 'You cannot sell your last remaining kombi.' };
    }
    const idx = this.fleet.findIndex((v) => v.id === vehicleId);
    if (idx === -1) {
      return { ok: false, error: 'Vehicle not found.' };
    }
    const vehicle = this.fleet[idx];
    returnVehiclePassengersToOriginQueues(this.passengerState, vehicle);
    for (const emp of this.employees) {
      if (emp.assignedVehicleId === vehicleId) {
        emp.assignedVehicleId = null;
        if (emp.status === 'working') emp.status = 'available';
      }
    }
    const refund = computeVehicleResaleValue(vehicle);
    this.fleet.splice(idx, 1);

    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }

    this.applyCashChange('vehicle_sale', refund, `Sold ${vehicle.name}`, vehicle.id);
    this.syncRankBayCountersFromQueues();
    this.congestion = this.recomputeCongestion();
    const message = `Sold ${vehicle.name} (${vehicle.registrationPlate}) for +$${refund.toFixed(0)}.`;
    this.pushNotification('revenue', message);
    return { ok: true, cost: -refund, message, data: { refund } };
  }

  public buyAndInstallVehicleComponent(
    vehicleId: string,
    componentId: string
  ): GarageActionResult<{ alreadyOwned: boolean }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const res = installOrBuyComponent({
      vehicle,
      componentId,
      availableCash: this.company.finances.cash,
      companyReputation: this.company.reputation,
    });
    if (!res.ok) return res;

    if (res.cost > 0) {
      this.applyCashChange('upgrade', -res.cost, `Installed ${componentId} on ${vehicle.name}`, vehicle.id);
      if (!vehicle.ownership) vehicle.ownership = createDefaultOwnershipHistory(vehicle.archetypeId, 1);
      vehicle.ownership.upgradesSpentLifetime = roundCurrency(
        vehicle.ownership.upgradesSpentLifetime + res.cost
      );
    }
    this.pushNotification('operations', res.message);
    return res;
  }

  public customizeVehiclePaint(
    vehicleId: string,
    primaryColor: string,
    stripeColor: string,
    accentColor: string,
    presetId?: string
  ): GarageActionResult {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const res = applyVehicleLivery({
      vehicle,
      primaryColor,
      stripeColor,
      accentColor,
      presetId,
      availableCash: this.company.finances.cash,
    });
    if (!res.ok) return res;

    if (res.cost > 0) {
      this.applyCashChange('upgrade', -res.cost, `Repainted ${vehicle.name}`, vehicle.id);
    }
    this.pushNotification('operations', res.message);
    return res;
  }

  public repairVehicle(vehicleId: string): GarageActionResult {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const bonuses = this.getConstructionBonuses();
    const crewEffects = computeVehicleCrewEffects({
      vehicle,
      employees: this.employees,
      period: this.clock.getTimePeriod(),
    });
    const baseRepairCost = computeRepairCost(vehicle, bonuses.hasMaintenanceWorkshop);
    const campaignConseq = computeCampaignConsequences(this.storyState);
    const mechanicMultiplier = Math.max(
      0.62,
      (1 - crewEffects.depotRepairDiscountBonus) * campaignConseq.repairCostMult
    );
    const cost = roundCurrency(baseRepairCost * mechanicMultiplier);
    if (cost <= 0) {
      return { ok: false, error: `${vehicle.name} is already at maximum condition.` };
    }
    if (this.company.finances.cash < cost) {
      return {
        ok: false,
        error: `Insufficient funds for repair: need $${cost.toFixed(2)}, have $${this.company.finances.cash.toFixed(2)}.`,
      };
    }

    this.applyCashChange('maintenance', -cost, `Repaired ${vehicle.name}`, vehicle.id);
    if (!vehicle.ownership) vehicle.ownership = createDefaultOwnershipHistory(vehicle.archetypeId, 1);
    vehicle.ownership.maintenanceSpentLifetime = roundCurrency(
      vehicle.ownership.maintenanceSpentLifetime + cost
    );
    this.company.finances.dailyMaintenanceCost = roundCurrency(
      this.company.finances.dailyMaintenanceCost + cost
    );
    vehicle.condition = vehicle.maxCondition;
    const msg = `Repaired ${vehicle.name} to ${vehicle.maxCondition}% condition (-$${cost.toFixed(2)}).`;
    this.pushNotification('operations', msg);
    this.recordMissionDrivingEvent({
      kind: 'repair_vehicle',
      newConditionPct: (vehicle.condition / Math.max(1, vehicle.maxCondition)) * 100,
    });
    return { ok: true, cost, message: msg };
  }

  public refuelVehicle(vehicleId: string): GarageActionResult {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const bonuses = this.getConstructionBonuses();
    const rawCost = computeRefuelCost(vehicle, this.company.finances.fuelPricePerLitre);
    const cost = roundCurrency(rawCost * (1 - bonuses.fuelDiscountRatio));
    if (cost <= 0) {
      return { ok: false, error: `${vehicle.name} fuel tank is already full.` };
    }
    if (this.company.finances.cash < cost) {
      return {
        ok: false,
        error: `Insufficient funds for fuel: need $${cost.toFixed(2)}.`,
      };
    }

    this.applyCashChange('fuel', -cost, `Refueled ${vehicle.name}`, vehicle.id);
    this.company.finances.dailyFuelCost = roundCurrency(
      this.company.finances.dailyFuelCost + cost
    );
    vehicle.fuelLevelLitres = vehicle.fuelCapacityLitres;
    const msg = `Refueled ${vehicle.name} to ${vehicle.fuelCapacityLitres}L (-$${cost.toFixed(2)}).`;
    this.pushNotification('operations', msg);
    return { ok: true, cost, message: msg };
  }

  // =========================================================================
  // WORLD CONSTRUCTION & RANK DEVELOPMENT ACTIONS (KE-D1)
  // =========================================================================

  public validatePlacement(
    structureId: string,
    gridX: number,
    gridY: number,
    rotationDeg: RotationDeg
  ) {
    return validateStructurePlacement({
      map: this.map,
      placedStructures: this.placedStructures,
      structureId,
      gridX,
      gridY,
      rotationDeg,
      availableCash: this.company.finances.cash,
    });
  }

  public constructStructure(
    structureId: string,
    gridX: number,
    gridY: number,
    rotationDeg: RotationDeg = 0
  ): GarageActionResult<PlacedStructure> {
    const check = this.validatePlacement(structureId, gridX, gridY, rotationDeg);
    if (!check.valid) {
      return { ok: false, error: check.reason ?? 'Invalid placement.' };
    }

    const def = getStructureDefinition(structureId)!;
    this.applyCashChange('construction', -check.totalCost, `Built ${def.displayName}`, def.id);

    const instance: PlacedStructure = {
      instanceId: `struct-${this.structureSeq++}`,
      structureId: def.id,
      gridX: Math.floor(gridX),
      gridY: Math.floor(gridY),
      rotationDeg,
      level: 1,
      state: 'under_construction',
      constructionProgress: 0,
      condition: 100,
    };

    this.placedStructures.push(instance);
    const msg = `Started construction of ${def.displayName} (-$${check.totalCost}).`;
    this.pushNotification('construction', msg);
    return { ok: true, cost: check.totalCost, message: msg, data: instance };
  }

  public upgradePlacedStructure(instanceId: string): GarageActionResult<PlacedStructure> {
    const inst = this.placedStructures.find((s) => s.instanceId === instanceId);
    if (!inst) return { ok: false, error: 'Structure not found.' };
    if (inst.state !== 'operational') {
      return { ok: false, error: 'Wait until construction completes before upgrading.' };
    }
    const def = getStructureDefinition(inst.structureId);
    if (!def || inst.level >= def.maxLevel) {
      return { ok: false, error: 'Structure is already at maximum level.' };
    }
    const nextSpec = def.levels.find((l) => l.level === inst.level + 1);
    if (!nextSpec) return { ok: false, error: 'Next upgrade level not defined.' };

    if (this.company.finances.cash < nextSpec.upgradeCost) {
      return {
        ok: false,
        error: `Insufficient funds: need $${nextSpec.upgradeCost}, have $${this.company.finances.cash.toFixed(0)}.`,
      };
    }

    this.applyCashChange('construction', -nextSpec.upgradeCost, `Upgraded ${def.displayName} to L${inst.level + 1}`, inst.instanceId);
    inst.level += 1;
    if (nextSpec.reputationBonus) {
      this.company.reputation = Math.min(
        100,
        roundCurrency(this.company.reputation + nextSpec.reputationBonus)
      );
    }
    const msg = `Upgraded ${def.displayName} to Level ${inst.level}: ${nextSpec.title} (-$${nextSpec.upgradeCost}).`;
    this.pushNotification('construction', msg);
    return { ok: true, cost: nextSpec.upgradeCost, message: msg, data: inst };
  }

  public demolishStructure(instanceId: string): GarageActionResult<{ refund: number }> {
    const idx = this.placedStructures.findIndex((s) => s.instanceId === instanceId);
    if (idx === -1) return { ok: false, error: 'Structure not found.' };

    const inst = this.placedStructures[idx];
    const def = getStructureDefinition(inst.structureId);
    if (!def || !def.canDemolish) {
      return { ok: false, error: 'This structure cannot be demolished.' };
    }

    const totalInvested = def.acquisitionCost + def.constructionCost;
    const refund = roundCurrency(totalInvested * def.demolishRefundRatio);
    this.placedStructures.splice(idx, 1);
    this.applyCashChange('demolition', refund, `Salvage refund: ${def.displayName}`, inst.instanceId);
    const msg = `Demolished ${def.displayName} (+$${refund.toFixed(0)} salvage).`;
    this.pushNotification('construction', msg);
    return { ok: true, cost: -refund, message: msg, data: { refund } };
  }

  public upgradeCentralRank(): GarageActionResult<{ newLevel: 1 | 2 | 3 }> {
    const nextSpec = getNextRankUpgradeSpec(this.rank.level);
    if (!nextSpec) {
      return { ok: false, error: 'Central Kombi Rank is already at maximum Level 3 (Major Terminal).' };
    }
    if (this.company.finances.cash < nextSpec.upgradeCost) {
      return {
        ok: false,
        error: `Insufficient funds to upgrade rank: need $${nextSpec.upgradeCost}, have $${this.company.finances.cash.toFixed(0)}.`,
      };
    }

    this.applyCashChange('construction', -nextSpec.upgradeCost, `Upgraded Central Rank to L${nextSpec.level}`, this.rank.id);
    this.rank.level = nextSpec.level;
    this.rank.maxQueuePerBay = nextSpec.maxQueuePerBay;
    this.rank.boardingSpeedMultiplier = nextSpec.boardingSpeedMultiplier;
    this.rank.marshalStatus = nextSpec.title;
    this.company.reputation = Math.min(
      100,
      roundCurrency(this.company.reputation + nextSpec.reputationBonus)
    );

    const msg = `Upgraded Harare Central Rank to ${nextSpec.title} (-$${nextSpec.upgradeCost})!`;
    this.pushNotification('rank', msg);
    return { ok: true, cost: nextSpec.upgradeCost, message: msg, data: { newLevel: nextSpec.level } };
  }

  private computeCityTransportStats(
    queueSummaries: readonly QueueMetricsSummary[]
  ): CityTransportSummary {
    let rankWaiting = 0;
    let suburbanWaiting = 0;
    let longestRankWait = 0;

    for (const q of queueSummaries) {
      if (q.direction === 'outbound') {
        rankWaiting += q.waitingPassengers;
        if (q.longestWaitSimMin > longestRankWait) {
          longestRankWait = q.longestWaitSimMin;
        }
      } else {
        suburbanWaiting += q.waitingPassengers;
      }
    }

    let totalOnboard = 0;
    let totalBoarding = 0;
    let totalAlighting = 0;
    for (const v of this.fleet) {
      totalOnboard += countManifestOnboard(v.manifest);
      totalBoarding += countManifestBoarding(v.manifest);
      totalAlighting += countManifestAlighting(v.manifest);
    }

    const acc = this.passengerState.accounting;
    let liveWaitSum = acc.completedWaitSumSimMin;
    let liveWaitSamples = acc.completedWaitSamples;
    for (const q of Object.values(this.passengerState.queues)) {
      for (const c of q.cohorts) {
        liveWaitSum += c.waitingSimMinutes * c.count;
        liveWaitSamples += c.count;
      }
    }
    const avgWait = liveWaitSamples > 0 ? Number((liveWaitSum / liveWaitSamples).toFixed(1)) : 0;

    return {
      totalWaitingPassengers: rankWaiting + suburbanWaiting,
      rankWaitingPassengers: rankWaiting,
      suburbanWaitingPassengers: suburbanWaiting,
      totalOnboardPassengers: totalOnboard,
      totalBoardingPassengers: totalBoarding,
      totalAlightingPassengers: totalAlighting,
      totalCompletedJourneys: acc.totalCompleted,
      totalAbandonedPassengers: acc.totalAbandoned,
      averageWaitSimMinutes: avgWait,
      longestRankWaitSimMinutes: Number(longestRankWait.toFixed(1)),
      cityCongestionIndex: this.congestion.cityAverageIndex,
      cityCongestionSeverity: this.congestion.citySeverity,
    };
  }

  public getSnapshot(): SimulationSnapshot {
    const queueSummaries = Object.values(this.passengerState.queues).map(summarizeQueue);
    return {
      clock: this.clock.getState(),
      formattedTime: this.clock.getFormattedTime(),
      timePeriod: this.clock.getTimePeriod(),
      daylightFactor: this.clock.getDaylightFactor(),
      company: {
        ...this.company,
        finances: { ...this.company.finances },
      },
      rank: {
        ...this.rank,
        bays: this.rank.bays.map((b) => ({ ...b, tile: { ...b.tile } })),
      },
      fleet: this.fleet.map((v) => ({
        ...v,
        position: { ...v.position },
        customization: { ...v.customization },
        installedComponents: { ...v.installedComponents },
        ownedComponentIds: [...v.ownedComponentIds],
        manifest: cloneManifest(v.manifest),
        metropolitan: v.metropolitan ? { ...v.metropolitan } : undefined,
        ownership: v.ownership
          ? { ...v.ownership }
          : createDefaultOwnershipHistory(v.archetypeId, 1),
      })),
      routes: HARARE_ROUTES,
      routeStates: this.routeStates.map((rs) => ({ ...rs })),
      routeCoverage: this.getRouteCoverage(),
      roadGraph: this.roadGraph,
      employees: this.employees.map((e) => ({
        ...e,
        traits: [...e.traits],
        attributes: { ...e.attributes },
      })),
      staffState: cloneStaffSystemState(this.staffState),
      dailyPayrollEstimate: calculateCompanyDailyPayroll(this.employees, this.staffState),
      openIncidentCount: this.staffState.incidents.filter((i) => i.status === 'open').length,
      financeLedger: cloneFinanceLedgerState(this.financeLedger),
      creditFacility: cloneCreditFacilityState(this.creditFacility),
      creditSummary: (() => {
        const totalDebt = computeTotalDebt(this.creditFacility);
        const tierSpec = getTierSpecById(this.progression.currentTierId);
        const campaignConseq = computeCampaignConsequences(this.storyState);
        const baseLimit = computeMaxCreditLimit(
          this.company.reputation,
          this.fleet.length,
          this.rank.level,
          Math.min(850, this.creditFacility.creditScore + campaignConseq.creditScoreBonus)
        );
        const maxCreditLimit = Math.round(
          (baseLimit * (1 + tierSpec.creditLimitBonusPct / 100)) / 100
        ) * 100;
        return {
          totalDebt,
          dailyDebtService: computeDailyDebtService(this.creditFacility),
          maxCreditLimit,
          availableCredit: Math.max(0, roundCurrency(maxCreditLimit - totalDebt)),
        };
      })(),
      competitorState: cloneCompetitorMarketState(this.competitorState),
      eventState: cloneEventSystemState(this.eventState),
      reputationBreakdown: this.computeReputationBreakdown(),
      reputationConductSummary: this.lastReputationConductSummary,
      progression: cloneProgressionState(this.progression),
      metropolitanWorld: cloneMetropolitanWorldState(this.metropolitanWorld),
      storyState: cloneStoryState(this.storyState),
      dailyOps: cloneDailyOperationsState(this.dailyOpsState),
      association: cloneAssociationState(this.associationState),
      playstyle: clonePlaystyleState(this.playstyleState),
      playstylePerks: computePlaystylePerks(
        this.storyState.companyPhilosophy,
        this.playstyleState
      ),
      compliance: cloneComplianceState(this.complianceState),
      complianceSummaries: (() => {
        const summaries: Record<string, ComplianceSummaryForVehicle> = {};
        const day = this.clock.getDay();
        const period = this.clock.getTimePeriod();
        const auditActive =
          this.associationState.lastSafetyAuditDay > 0 &&
          day - this.associationState.lastSafetyAuditDay <= 4;
        for (const v of this.fleet) {
          const drv = v.driverId
            ? this.employees.find((e) => e.id === v.driverId) ?? null
            : null;
          summaries[v.id] = summarizeVehicleCompliance({
            state: this.complianceState,
            vehicle: v,
            driver: drv,
            currentDay: day,
            timePeriod: period,
            safetyAuditActive: auditActive,
          });
        }
        return summaries;
      })(),
      zimbabweChaos: cloneZimbabweChaosState(this.zimbabweChaosState),
      drivingStats: cloneDrivingCareerStats(this.drivingStats),
      drivingMasterySummary: this.getDrivingMasterySummary(),
      onboardingGuide: cloneOnboardingGuideState(this.onboardingGuide),
      ...(() => {
        const mMetrics = this.buildMissionMetrics();
        return {
          missionState: cloneMissionSystemState(this.missionState),
          missionBoard: buildMissionBoard(this.missionState, mMetrics),
          missionSummary: buildCampaignMissionSummary(this.missionState, mMetrics),
        };
      })(),
      storyRelationshipPerks: computeStoryRelationshipPerks(this.storyState),
      campaignConsequences: computeCampaignConsequences(this.storyState),
      playerDrivenVehicleId: this.playerDrivenVehicleId,
      ...(() => {
        const preview = evaluateStoryProgress(
          cloneStoryState(this.storyState),
          this.buildStoryMetrics()
        );
        const legacyInput = this.buildEmpireLegacyInput();
        const activeCh = getChapterByNumber(this.storyState.currentChapterNumber);
        const endingEligibilities = getDecisionEndingEligibilities(
          activeCh.decision,
          legacyInput
        );
        return {
          activeStoryObjectives: preview.objectiveStatuses,
          storyDecisionPending: preview.decisionPending,
          storySecondaryDecisionPending: preview.secondaryDecisionPending,
          endingEligibilities,
          empireLegacy: evaluateEmpireLegacy(legacyInput),
          postCampaignChallenges: evaluatePostCampaignChallenges(legacyInput),
        };
      })(),
      placedStructures: this.placedStructures.map((s) => ({ ...s })),
      constructionBonuses: this.getConstructionBonuses(),
      pedestrians: this.pedestrians,
      notifications: this.notifications,
      passengerState: clonePassengerSimulationState(this.passengerState),
      queueSummaries,
      congestion: this.congestion,
      cityTransportStats: this.computeCityTransportStats(queueSummaries),
    };
  }

  /**
   * KE-BETA1: Cleanly resets this engine instance to a brand-new campaign (fresh_beta or classic_sandbox)
   * without breaking any external references to `SimulationEngine`.
   */
  public resetToFreshCampaign(options: SimulationEngineOptions): void {
    const fresh = new SimulationEngine(options);
    this.restoreFromState(fresh.getSnapshot());
  }

  /**
   * Restores mutable simulation state from a deserialized save payload (V4 or migrated V1/V2/V3).
   */
  public restoreFromState(payload: {
    clock: ClockState;
    company: CompanyProfile;
    rank: CommuterRankState;
    fleet: FleetVehicle[];
    routeStates?: RouteRuntimeState[];
    employees: Employee[];
    staffState?: StaffSystemState;
    financeLedger?: FinanceLedgerState;
    creditFacility?: CreditFacilityState;
    competitorState?: CompetitorMarketState;
    eventState?: EventSystemState;
    progression?: ProgressionState;
    metropolitanWorld?: MetropolitanWorldState;
    storyState?: StoryState;
    dailyOps?: DailyOperationsState;
    association?: AssociationState;
    playstyle?: PlaystyleState;
    compliance?: ComplianceSystemState;
    zimbabweChaos?: ZimbabweChaosState;
    drivingStats?: DrivingCareerStats;
    onboardingGuide?: OnboardingGuideState;
    missionState?: MissionSystemState;
    placedStructures: PlacedStructure[];
    notifications: SimNotification[];
    passengerState?: PassengerSimulationState;
  }): void {
    this.clock.setState(payload.clock);
    this.company = {
      ...payload.company,
      finances: { ...payload.company.finances },
    };
    this.rank = {
      ...payload.rank,
      bays: payload.rank.bays.map((b) => ({ ...b, tile: { ...b.tile } })),
    };
    this.routeStates =
      Array.isArray(payload.routeStates) && payload.routeStates.length > 0
        ? payload.routeStates.map((rs) => ({ ...rs }))
        : createInitialRouteStates();
    this.fleet = payload.fleet.map((v) => ({
      ...v,
      position: { ...v.position },
      customization: { ...v.customization },
      installedComponents: { ...v.installedComponents },
      ownedComponentIds: [...v.ownedComponentIds],
      routeDirection: v.routeDirection === 'return' ? 'return' : 'outbound',
      awaitingDispatch: Boolean(v.awaitingDispatch),
      currentRoadName: v.currentRoadName ?? 'Harare Arterial',
      manifest: v.manifest ? cloneManifest(v.manifest) : createEmptyManifest(),
      metropolitan: v.metropolitan ? { ...v.metropolitan } : undefined,
      ownership: v.ownership
        ? { ...v.ownership }
        : createDefaultOwnershipHistory(v.archetypeId, 1),
    }));
    this.employees = payload.employees.map((e) => ({
      ...e,
      traits: Array.isArray(e.traits) ? [...e.traits] : [],
      shift: e.shift ?? 'full_day',
      status: e.status ?? 'working',
      fatigue: typeof e.fatigue === 'number' ? e.fatigue : 10,
      morale: typeof e.morale === 'number' ? e.morale : 78,
      hoursWorkedToday: typeof e.hoursWorkedToday === 'number' ? e.hoursWorkedToday : 0,
      overtimeHoursToday: typeof e.overtimeHoursToday === 'number' ? e.overtimeHoursToday : 0,
      hiredOnDay: typeof e.hiredOnDay === 'number' ? e.hiredOnDay : 1,
      attributes: { ...e.attributes },
    }));
    this.staffState = payload.staffState
      ? cloneStaffSystemState(payload.staffState)
      : createInitialStaffSystemState(20260404, this.company.reputation);
    this.financeLedger = payload.financeLedger
      ? cloneFinanceLedgerState(payload.financeLedger)
      : createInitialFinanceLedgerState(this.company.finances.cash);
    this.creditFacility = payload.creditFacility
      ? cloneCreditFacilityState(payload.creditFacility)
      : createInitialCreditFacilityState();
    this.creditFacility.distressStatus = evaluateDistressStatus(
      this.company.finances.cash,
      this.creditFacility
    );
    this.competitorState = payload.competitorState
      ? cloneCompetitorMarketState(payload.competitorState)
      : createInitialCompetitorMarketState();
    this.eventState = payload.eventState
      ? cloneEventSystemState(payload.eventState)
      : createInitialEventSystemState();
    this.progression = payload.progression
      ? cloneProgressionState(payload.progression)
      : createInitialProgressionState();
    this.metropolitanWorld = payload.metropolitanWorld
      ? cloneMetropolitanWorldState(payload.metropolitanWorld)
      : createInitialMetropolitanWorldState();
    this.storyState = payload.storyState
      ? cloneStoryState(payload.storyState)
      : createInitialStoryState();
    this.dailyOpsState = payload.dailyOps
      ? cloneDailyOperationsState(payload.dailyOps)
      : createInitialDailyOperationsState(
          this.clock.getDay(),
          this.fleet.length,
          this.routeStates.filter((r) => r.owned).length
        );
    this.associationState = payload.association
      ? cloneAssociationState(payload.association)
      : createInitialAssociationState();
    this.playstyleState = payload.playstyle
      ? clonePlaystyleState(payload.playstyle)
      : createInitialPlaystyleState();
    this.complianceState = payload.compliance
      ? cloneComplianceState(payload.compliance)
      : createInitialComplianceState(this.fleet, this.employees);
    this.zimbabweChaosState = payload.zimbabweChaos
      ? cloneZimbabweChaosState(payload.zimbabweChaos)
      : createInitialZimbabweChaosState();
    this.drivingStats = payload.drivingStats
      ? cloneDrivingCareerStats(payload.drivingStats)
      : createInitialDrivingCareerStats();
    const isVeteranRestored =
      this.clock.getDay() > 1 ||
      this.company.finances.lifetimeRevenue > 0 ||
      this.drivingStats.totalDrivingPassengers > 0;
    this.onboardingGuide = hydrateOnboardingGuideState(
      payload.onboardingGuide,
      isVeteranRestored,
      this.clock.getDay()
    );
    this.playerDrivenVehicleId = null;
    this.company.tierTitle = getTierSpecById(this.progression.currentTierId).title;
    evaluateCorridorMarkets({
      state: this.competitorState,
      routeStates: this.routeStates,
      fleet: this.fleet,
      companyReputation: this.company.reputation,
      companyName: this.company.name,
      priceCutEventActive: getActiveEventModifiers(this.eventState).priceCutActive,
    });
    this.placedStructures = payload.placedStructures.map((s) => ({ ...s }));
    this.notifications = [...payload.notifications];

    if (payload.passengerState) {
      this.passengerState = clonePassengerSimulationState(payload.passengerState);
      // Sync vehicle passenger counts strictly from restored manifests
      for (const v of this.fleet) {
        v.passengersOnBoard = countManifestOnboard(v.manifest);
      }
    } else {
      this.passengerState = createInitialPassengerSimulationState({
        routeStates: this.routeStates,
        seedInitialStarterQueues: true,
      });
      this.hydrateStarterVehicleManifests();
    }

    this.syncRankBayCountersFromQueues();
    this.congestion = this.recomputeCongestion();
    this.missionState = hydrateMissionSystemState(
      payload.missionState,
      this.buildMissionMetrics(),
      !isVeteranRestored
    );
  }

  /**
   * Advances simulation deterministically by `dtRealSeconds`, substepping in fixed <= 1.0 sim-minute
   * quanta so 1x, 2x, and 4x speeds produce consistent boarding, patience, congestion & financial outcomes.
   */
  public tick(dtRealSeconds: number): void {
    const safeDt = Math.max(0, Math.min(0.25, dtRealSeconds));
    const tickRes = this.clock.advance(safeDt);

    if (tickRes.deltaSimMinutes <= 0) {
      return;
    }

    const totalDtSim = tickRes.deltaSimMinutes;
    const period = tickRes.period;
    const maxStep = TRANSPORT_SIM_CONFIG.maxSubstepSimMinutes;

    // Precompute per-tick invariants once (instead of 6x inside 4x speed substeps!)
    const bonuses = this.getConstructionBonuses();
    const assocMods = getAssociationModifiers(this.associationState, this.clock.getDay());
    const psPerks = computePlaystylePerks(this.storyState.companyPhilosophy, this.playstyleState);
    const campaignConseq = computeCampaignConsequences(this.storyState);
    const initialEventMods = getActiveEventModifiers(this.eventState);
    const competitorDemandMults = evaluateCorridorMarkets({
      state: this.competitorState,
      routeStates: this.routeStates,
      fleet: this.fleet,
      companyReputation: this.company.reputation,
      companyName: this.company.name,
      currentDay: this.clock.getDay(),
      rankLevel: this.rank.level,
      priceCutEventActive: initialEventMods.priceCutActive,
    });
    const employeeById = new Map<string, Employee>();
    const activeMechanics: Employee[] = [];
    for (const e of this.employees) {
      employeeById.set(e.id, e);
      if (e.role === 'mechanic' && e.status !== 'suspended' && e.status !== 'off_shift') {
        activeMechanics.push(e);
      }
    }

    let remaining = totalDtSim;
    while (remaining > 1e-9) {
      const dtSim = Math.min(maxStep, remaining);
      remaining -= dtSim;
      this.stepSimulationQuanta(
        dtSim,
        period,
        bonuses,
        assocMods,
        psPerks,
        campaignConseq,
        competitorDemandMults,
        employeeById,
        activeMechanics
      );
    }

    // Refresh congestion & progression milestones once per tick
    this.congestion = this.recomputeCongestion();
    this.evaluateEmpireProgression();

    // Advance ambient Harare pedestrians
    this.tickPedestrians(safeDt * this.clock.getSpeed());

    // End-of-day ledger settlement on rollover
    if (tickRes.dayRolledOver) {
      this.settleOperatingDay();
    }
  }

  private stepSimulationQuanta(
    dtSim: number,
    period: ReturnType<GameClock['getTimePeriod']>,
    bonuses: ConstructionAggregateBonuses,
    assocMods: ReturnType<typeof getAssociationModifiers>,
    psPerks: PlaystyleAggregatePerks,
    campaignConseq: CampaignConsequenceModifiers,
    competitorDemandMults: Record<string, number>,
    employeeById: ReadonlyMap<string, Employee>,
    activeMechanics: readonly Employee[]
  ): void {
    // 0. Advance active construction sites -> operational
    const completedStructures = tickStructuresConstruction(this.placedStructures, dtSim);
    for (const done of completedStructures) {
      const def = getStructureDefinition(done.structureId);
      const lvl1 = def?.levels[0];
      if (lvl1?.reputationBonus) {
        this.company.reputation = Math.min(
          100,
          roundCurrency(this.company.reputation + lvl1.reputationBonus)
        );
      }
      this.pushNotification(
        'construction',
        `Construction complete: ${def?.displayName ?? done.structureId} is now operational!`
      );
    }

    const extraQueuePerRoute = Math.floor(bonuses.extraQueueCapacity / 3) + (this.rank.level - 1) * 10;
    const patienceBonusMult = 1 + (this.rank.level - 1) * 0.14 + Math.min(0.25, bonuses.extraQueueCapacity * 0.008);

    // 0b. Advance KE-D6 Harare random events & compute active event modifiers
    const evTick = tickEventSystem({
      state: this.eventState,
      dtSimMinutes: dtSim,
      day: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
    });
    if (evTick.startedEvent) {
      this.pushNotification(
        'event',
        `Harare Alert: ${evTick.startedEvent.title} — open Market tab to respond.`
      );
    }
    if (evTick.endedEvent) {
      this.pushNotification('event', `Event ended: ${evTick.endedEvent.title}.`);
    }
    const eventMods = getActiveEventModifiers(this.eventState);
    const fuelSourceMult =
      this.zimbabweChaosState.fuelMarket.selectedSource === 'express_vendor'
        ? 1.12
        : this.zimbabweChaosState.fuelMarket.selectedSource === 'depot_bowser'
          ? 0.94
          : 1.0;
    this.company.finances.fuelPricePerLitre = roundCurrency(
      DEFAULT_FUEL_PRICE_PER_LITRE *
        eventMods.fuelPriceMultiplier *
        this.zimbabweChaosState.fuelMarket.retailPriceMultiplier *
        fuelSourceMult
    );

    const effectiveGlobalDemandMult =
      eventMods.demandMultiplier *
      this.zimbabweChaosState.season.demandMultiplier *
      (1 + assocMods.demandStabilityBonus + psPerks.demandBonusRatio + campaignConseq.routeDemandBonusPct);

    // KE-D24: Contextual Zimbabwean operating decisions
    const newZimIncident = maybeTriggerZimbabweIncident({
      state: this.zimbabweChaosState,
      dtSimMinutes: dtSim,
      currentDay: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
      hasSecurityGate: this.placedStructures.some(
        (s) => s.structureId === 'security_gate' && s.state === 'operational'
      ),
      hasWorkshop: bonuses.hasMaintenanceWorkshop,
      hasBulkFuelBowser: bonuses.fuelDiscountRatio > 0,
    });
    if (newZimIncident) {
      this.pushNotification(
        'event',
        `Harare Ops: ${newZimIncident.title} — open Market → Harare Ops to decide.`
      );
    }

    // 1. Update deterministic passenger demand, cohorts, station queues, smoothed elasticity & abandonment
    const demandTick = tickPassengerDemandAndQueues({
      state: this.passengerState,
      dtSimMinutes: dtSim,
      period,
      companyReputation: this.company.reputation,
      routeStates: this.routeStates,
      fleet: this.fleet,
      extraQueueCapacityPerRoute: extraQueuePerRoute,
      patienceBonusMultiplier: patienceBonusMult * campaignConseq.passengerPatienceMult,
      routeDemandMultipliers: competitorDemandMults,
      globalDemandMultiplier: effectiveGlobalDemandMult,
    });

    if (demandTick.newlyAbandoned > 0) {
      const repLoss =
        demandTick.newlyAbandoned * TRANSPORT_SIM_CONFIG.abandonmentReputationPenaltyPerPax;
      this.company.reputation = Math.max(10, roundCurrency(this.company.reputation - repLoss));
      for (const [rid, count] of Object.entries(demandTick.abandonedByRoute)) {
        const rs = this.routeStates.find((r) => r.routeId === rid);
        if (rs) rs.abandonedToday += count;
      }
    }

    // 2. Sync CBD bay counters before vehicle dispatch
    this.syncRankBayCountersFromQueues();

    // 2b. Advance KE-D4 staff shift schedules, fatigue, overtime & condition-driven incidents
    const staffTick = tickStaffOperations({
      state: this.staffState,
      employees: this.employees,
      fleet: this.fleet,
      dtSimMinutes: dtSim,
      minuteOfDay: this.clock.getState().minuteOfDay,
      currentDay: this.clock.getDay(),
      formattedTime: this.clock.getFormattedTime(),
    });
    for (const inc of staffTick.newIncidents) {
      this.pushNotification('staff', `${inc.title}: ${inc.employeeName} — open Staff tab to resolve.`);
    }

    // 3. Advance every active kombi (O(V) indexed crew lookup for 100-vehicle city-scale performance)
    const baseBoardingMult =
      (this.rank.boardingSpeedMultiplier +
        bonuses.extraBoardingSpeed +
        psPerks.boardingSpeedBonus) *
      eventMods.boardingSpeedMultiplier *
      this.zimbabweChaosState.currency.boardingEfficiencyMult *
      campaignConseq.boardingSpeedMult;
    for (const vehicle of this.fleet) {
      this.tickVehicle(
        vehicle,
        dtSim,
        baseBoardingMult,
        period,
        eventMods.trafficSpeedMultiplier,
        eventMods.disruptedSegmentIds,
        employeeById,
        activeMechanics
      );
    }

    // 4. Refresh CBD bay counters
    this.syncRankBayCountersFromQueues();
  }

  private tickVehicle(
    vehicle: FleetVehicle,
    dtSimMinutes: number,
    baseBoardingMult: number,
    period: ReturnType<GameClock['getTimePeriod']>,
    eventSpeedMult: number = 1.0,
    disruptedSegmentIds: readonly string[] = [],
    employeeById?: ReadonlyMap<string, Employee>,
    activeMechanicsOverride?: readonly Employee[]
  ): void {
    // ADR-013: Vehicle currently driven personally by the player is controlled by real-time
    // physical driving while ALL other company kombis keep operating autonomously!
    if (this.playerDrivenVehicleId && vehicle.id === this.playerDrivenVehicleId) {
      return;
    }
    const route = getRouteById(vehicle.assignedRouteId);
    if (!route) return;

    const archetype = getVehicleArchetype(vehicle.archetypeId);
    const derived = computeEffectiveVehicleStats(archetype, vehicle.installedComponents);
    const crew = computeVehicleCrewEffects({
      vehicle,
      employees: this.employees,
      period,
      employeeById,
      activeMechanicsOverride,
    });
    const effectiveBoardingMult = baseBoardingMult * crew.boardingSpeedMultiplier;

    const offscreenKm = computeOffscreenLegDistanceKm(route.distanceKm);
    const distMeta = getDistrictById(route.district);
    if (!vehicle.metropolitan || vehicle.metropolitan.offscreenLegDistanceKm !== offscreenKm) {
      vehicle.metropolitan = {
        simTier: 'local_3d',
        offscreenLegDistanceKm: offscreenKm,
        offscreenProgressKm: 0,
        etaSimMinutes: 0,
        currentDistrictId: vehicle.routeDirection === 'return' ? route.district : 'cbd',
        currentLocationLabel:
          vehicle.routeDirection === 'return' ? route.destinationName : 'Harare CBD Central Rank',
        corridorProgress01: vehicle.routeDirection === 'return' ? 1 : 0,
      };
    }
    const metro = vehicle.metropolitan;

    const bay =
      vehicle.routeDirection === 'outbound'
        ? this.rank.bays.find((b) => b.bayNumber === vehicle.assignedBayNumber)
        : undefined;
    const activeFare = this.getRouteFare(route.id);

    // --- STATE A: BOARDING (at CBD Rank Bay for Outbound OR Suburban Terminal for Return) ---
    if (vehicle.status === 'boarding') {
      if (bay) {
        bay.occupiedByVehicleId = vehicle.id;
      }

      // Claim eligible FIFO cohorts from the matching directional queue
      claimPassengersForBoarding({
        state: this.passengerState,
        vehicle,
        currentFare: activeFare,
      });

      // Advance progressive boarding over simulation time
      const boardRes = advanceVehicleBoardingTransfer({
        state: this.passengerState,
        vehicle,
        dtSimMinutes,
        boardingSpeedMultiplier: effectiveBoardingMult,
      });

      vehicle.dwellTimerSimMinutes = Math.max(0, vehicle.dwellTimerSimMinutes - dtSimMinutes);

      // NEVER depart while passengers are actively mid-boarding transfer, without an active driver,
      // or when the kombi/driver is impounded, restricted, or detained by ZRP/VID!
      const vpComp = ensureVehicleComplianceProfile(
        this.complianceState,
        vehicle.id,
        this.clock.getDay()
      );
      const dpComp = vehicle.driverId
        ? ensureDriverComplianceProfile(
            this.complianceState,
            vehicle.driverId,
            this.clock.getDay()
          )
        : null;
      if (
        boardRes.stillBoarding ||
        !crew.hasActiveDriver ||
        vpComp.impounded ||
        vpComp.restricted ||
        dpComp?.detained
      ) {
        return;
      }

      const queue = this.passengerState.queues[makeQueueKey(route.id, vehicle.routeDirection)];
      const waitingCompatible = queue ? countCohortsPax(queue.cohorts) : 0;
      const isFull = vehicle.passengersOnBoard >= vehicle.capacity;
      const maxDwell =
        vehicle.routeDirection === 'outbound'
          ? TRANSPORT_SIM_CONFIG.maxBoardingDwellSimMinutes
          : Math.min(9.0, TRANSPORT_SIM_CONFIG.maxBoardingDwellSimMinutes);
      const emptyGraceExpired =
        waitingCompatible === 0 &&
        vehicle.dwellTimerSimMinutes <= maxDwell - TRANSPORT_SIM_CONFIG.emptyQueueDwellSimMinutes;

      if (isFull || vehicle.dwellTimerSimMinutes <= 0 || emptyGraceExpired) {
        vehicle.manifest.leftBehindLastDeparture = waitingCompatible;
        vehicle.manifest.tripRevenueEarned = 0;
        vehicle.status = 'in_transit';
        vehicle.dwellTimerSimMinutes = 0;
        if (bay && bay.occupiedByVehicleId === vehicle.id) {
          bay.occupiedByVehicleId = null;
        }
        if (vehicle.routeDirection === 'outbound') {
          this.rank.dailyDepartures += 1;
          metro.simTier = 'local_3d';
          metro.offscreenProgressKm = 0;
          metro.corridorProgress01 = 0;
          metro.currentDistrictId = 'cbd';
          metro.currentLocationLabel = 'Departing Harare CBD';
        } else if (offscreenKm > 0) {
          // Outer metropolitan suburban terminal: return leg begins off-screen on the Greater Harare highway!
          metro.simTier = 'offscreen_corridor';
          metro.offscreenProgressKm = 0;
          metro.corridorProgress01 = 1;
          metro.currentDistrictId = route.district;
          metro.currentLocationLabel = `${distMeta?.arterialHighway ?? 'Harare Highway'} → CBD`;
        } else {
          metro.simTier = 'local_3d';
          metro.offscreenProgressKm = 0;
          metro.corridorProgress01 = 1;
        }

        const originLabel =
          vehicle.routeDirection === 'outbound'
            ? `Bay ${vehicle.assignedBayNumber}`
            : route.destinationName;
        this.pushNotification(
          'operations',
          `${vehicle.name} departed ${originLabel} (${vehicle.passengersOnBoard}/${vehicle.capacity} pax${waitingCompatible > 0 ? `, ${waitingCompatible} waiting` : ''}).`
        );
      }
      return;
    }

    // --- STATE B: ALIGHTING & TURNAROUND (at Suburban Terminal OR CBD Rank Bay) ---
    if (vehicle.status === 'alighting') {
      const alightRes = advanceVehicleAlightingTransfer({
        state: this.passengerState,
        vehicle,
        dtSimMinutes,
        revenueMultiplier: derived.revenueMultiplier * crew.fareCollectionMultiplier,
      });

      if (alightRes.completedCount > 0) {
        this.creditCompletedPassengersRevenue(
          vehicle,
          route,
          alightRes.completedCount,
          alightRes.revenueEarned
        );
      }

      vehicle.dwellTimerSimMinutes = Math.max(0, vehicle.dwellTimerSimMinutes - dtSimMinutes);

      if (alightRes.stillAlighting || vehicle.dwellTimerSimMinutes > 0) {
        return;
      }

      // Deduct half-round-trip (one-way leg) fuel & wear cleanly on arrival completion
      this.applyLegOperatingCosts(vehicle, route, derived, crew);

      if (vehicle.routeDirection === 'outbound') {
        // Flip to return journey & begin boarding return passengers waiting at suburban terminal!
        vehicle.routeDirection = 'return';
        vehicle.waypointIndex = 0;
        vehicle.segmentProgress = 0;
        vehicle.status = 'boarding';
        vehicle.dwellTimerSimMinutes = Math.min(
          9.0,
          TRANSPORT_SIM_CONFIG.maxBoardingDwellSimMinutes
        );
        const retPath = resolveRouteDirectionalPath(route, 'return', this.roadGraph);
        if (retPath.reachable && retPath.polyline.length >= 2) {
          vehicle.position = { ...retPath.polyline[0] };
          vehicle.currentRoadName =
            offscreenKm > 0
              ? `${route.destinationName} (Outer Terminal)`
              : (retPath.edges[0]?.roadName ?? route.destinationName);
        }
        metro.simTier = offscreenKm > 0 ? 'offscreen_corridor' : 'local_3d';
        metro.offscreenProgressKm = 0;
        metro.etaSimMinutes = 0;
        metro.currentDistrictId = route.district;
        metro.currentLocationLabel = route.destinationName;
        metro.corridorProgress01 = 1;
        this.pushNotification(
          'operations',
          `${vehicle.name} completed turnaround at ${route.destinationName} — boarding return passengers to CBD.`
        );
      } else {
        // Completed full round-trip back to CBD Central Rank!
        vehicle.tripsCompletedToday += 1;
        if (!vehicle.ownership) vehicle.ownership = createDefaultOwnershipHistory(vehicle.archetypeId, 1);
        vehicle.ownership.lifetimeTrips += 1;
        this.company.finances.totalTripsToday += 1;
        const rs = this.routeStates.find((item) => item.routeId === route.id);
        if (rs) {
          rs.tripsCompleted += 1;
        }

        vehicle.routeDirection = 'outbound';
        vehicle.waypointIndex = 0;
        vehicle.segmentProgress = 0;
        vehicle.status = 'boarding';
        vehicle.dwellTimerSimMinutes = TRANSPORT_SIM_CONFIG.maxBoardingDwellSimMinutes;
        const outPath = resolveRouteDirectionalPath(route, 'outbound', this.roadGraph);
        if (outPath.reachable && outPath.polyline.length >= 2) {
          vehicle.position = { ...outPath.polyline[0] };
        }
        vehicle.currentRoadName = 'Central Rank Apron';
        metro.simTier = 'local_3d';
        metro.offscreenProgressKm = 0;
        metro.etaSimMinutes = 0;
        metro.currentDistrictId = 'cbd';
        metro.currentLocationLabel = 'Harare CBD Central Rank';
        metro.corridorProgress01 = 0;
        this.pushNotification(
          'revenue',
          `${vehicle.name} completed ${route.name} round-trip (+US$${vehicle.manifest.tripRevenueEarned.toFixed(2)} leg fare).`
        );

        // KE-D22: Apply real trip compliance wear (tyres/brakes/lights) & calibrated ZRP/VID roadside check
        const roadCond = this.zimbabweChaosState.roadConditions[route.id];
        applyTripComplianceWear(
          this.complianceState,
          vehicle.id,
          this.clock.getDay(),
          roadCond?.wearMultiplier ?? 1.0,
          vehicle.condition
        );
        const assignedDriver = vehicle.driverId
          ? (employeeById?.get(vehicle.driverId) ??
            this.employees.find((e) => e.id === vehicle.driverId) ??
            null)
          : null;
        const enc = evaluateRoadsideEncounterForTrip({
          state: this.complianceState,
          vehicle,
          driver: assignedDriver,
          routeName: route.name,
          currentDay: this.clock.getDay(),
          timeText: this.clock.getFormattedTime(),
          timePeriod: period,
          safetyAuditActive:
            (this.associationState.lastSafetyAuditDay > 0 &&
              this.clock.getDay() - this.associationState.lastSafetyAuditDay <= 4) ||
            computeCampaignConsequences(this.storyState).complianceShieldActive,
        });
        if (enc) {
          if (enc.outcome === 'routine_pass') {
            this.company.reputation = applyConductReputationDelta(
              this.company.reputation,
              0.5,
              'compliance_pass'
            );
          } else {
            this.pushNotification('event', `ZRP / VID Checkpoint: ${enc.summary}`);
          }
        }
      }
      return;
    }

    // --- STATE C: IN TRANSIT (3-TIER: LOCAL 3D ROAD GRAPH <-> OFF-SCREEN METROPOLITAN HIGHWAY) ---
    if (vehicle.status !== 'in_transit' || vehicle.awaitingDispatch || !crew.hasActiveDriver) {
      return;
    }

    const activePath = resolveRouteDirectionalPath(
      route,
      vehicle.routeDirection,
      this.roadGraph,
      disruptedSegmentIds
    );
    if (!activePath.reachable || activePath.polyline.length < 2) {
      return;
    }

    // Apply live deterministic congestion + driver skill/fatigue + Harare event speed multiplier
    const segId = resolveVehicleCurrentSegmentId(vehicle, route, this.roadGraph);
    const segSpeedMult =
      (segId ? this.congestion.segments[segId]?.speedMultiplier : undefined) ??
      this.congestion.corridors[route.id]?.speedMultiplier ??
      1.0;
    const corridorSpeedMult = this.congestion.corridors[route.id]?.speedMultiplier ?? 1.0;
    const combinedSpeedMult = Math.max(
      TRANSPORT_SIM_CONFIG.congestion.minSpeedMultiplier,
      segSpeedMult * 0.65 + corridorSpeedMult * 0.35
    );

    // --- TIER 3: OFF-SCREEN GREATER HARARE HIGHWAY TRANSIT ---
    if (metro.simTier === 'offscreen_corridor' && offscreenKm > 0) {
      const highwaySpeedKmPerSimMin =
        0.85 *
        (vehicle.speedTilesPerSimMin / 0.28) *
        combinedSpeedMult *
        crew.speedMultiplier *
        eventSpeedMult;
      const kmMoved = Math.max(0.05, highwaySpeedKmPerSimMin) * dtSimMinutes;
      metro.offscreenProgressKm = Number(
        Math.min(offscreenKm, metro.offscreenProgressKm + kmMoved).toFixed(3)
      );
      const remainingKm = Math.max(0, offscreenKm - metro.offscreenProgressKm);
      const frac = metro.offscreenProgressKm / Math.max(0.1, offscreenKm);
      metro.etaSimMinutes = Number(
        (remainingKm / Math.max(0.2, highwaySpeedKmPerSimMin)).toFixed(1)
      );
      metro.corridorProgress01 =
        vehicle.routeDirection === 'outbound'
          ? Number((0.25 + frac * 0.75).toFixed(3))
          : Number((1.0 - frac * 0.75).toFixed(3));
      const hwyName = distMeta?.arterialHighway ?? 'Harare Arterial';
      metro.currentDistrictId = route.district;
      metro.currentLocationLabel = `${hwyName} (${remainingKm.toFixed(1)} km left)`;
      vehicle.currentRoadName = `${hwyName} · on the highway (ETA ${Math.ceil(metro.etaSimMinutes)} min)`;

      if (metro.offscreenProgressKm >= offscreenKm - 1e-4) {
        this.metropolitanWorld.totalOffscreenTripsCompleted += 1;
        this.metropolitanWorld.totalOffscreenKmLogged = roundCurrency(
          this.metropolitanWorld.totalOffscreenKmLogged + offscreenKm
        );
        if (vehicle.routeDirection === 'outbound') {
          // Arrived at real outer Greater Harare suburban terminal!
          beginVehicleAlightingAtStop({ vehicle, stopNodeId: route.destinationNodeId });
          vehicle.status = 'alighting';
          vehicle.dwellTimerSimMinutes = TRANSPORT_SIM_CONFIG.terminalTurnaroundPrepSimMinutes;
          vehicle.currentRoadName = `${route.destinationName} (Outer Terminal)`;
          metro.etaSimMinutes = 0;
          metro.corridorProgress01 = 1;
        } else {
          // Physically RE-ENTER visible 3D inner Harare at the inbound highway portal!
          metro.simTier = 'local_3d';
          metro.offscreenProgressKm = 0;
          metro.etaSimMinutes = 0;
          metro.currentDistrictId = 'cbd';
          metro.currentLocationLabel = `Re-entering CBD from ${route.destinationName}`;
          metro.corridorProgress01 = 0.25;
          vehicle.waypointIndex = 0;
          vehicle.segmentProgress = 0;
          vehicle.position = { ...activePath.polyline[0] };
          vehicle.currentRoadName = activePath.edges[0]?.roadName ?? 'Harare Arterial';
          this.pushNotification(
            'operations',
            `${vehicle.name} re-entered inner Harare from ${route.destinationName} heading to Central Rank.`
          );
        }
      }
      return;
    }

    // --- TIER 1: LOCAL 3D ROAD-GRAPH TRAVERSAL ---
    if (vehicle.waypointIndex >= activePath.polyline.length - 1) {
      vehicle.waypointIndex = Math.max(0, activePath.polyline.length - 2);
      vehicle.segmentProgress = 0;
    }

    const roadSpeedMult = this.zimbabweChaosState.roadConditions[route.id]?.speedMultiplier ?? 1.0;
    const effectiveSpeed =
      vehicle.speedTilesPerSimMin *
      TRANSPORT_SIM_CONFIG.roadSpeedScale *
      combinedSpeedMult *
      crew.speedMultiplier *
      eventSpeedMult *
      roadSpeedMult;

    const step = advanceAlongRoadPolyline(
      activePath.polyline,
      activePath.intersectionPointIndices,
      vehicle.waypointIndex,
      vehicle.segmentProgress,
      effectiveSpeed * dtSimMinutes
    );

    vehicle.position = step.position;
    vehicle.heading = step.heading;
    vehicle.headingAngleRad = step.headingAngleRad;
    vehicle.waypointIndex = step.waypointIndex;
    vehicle.segmentProgress = step.segmentProgress;
    const localFrac = step.waypointIndex / Math.max(1, activePath.polyline.length - 1);
    if (activePath.edges.length > 0) {
      const edgeIdx = Math.min(
        activePath.edges.length - 1,
        Math.floor(localFrac * activePath.edges.length)
      );
      vehicle.currentRoadName = activePath.edges[edgeIdx].roadName;
    }
    metro.corridorProgress01 =
      offscreenKm > 0
        ? vehicle.routeDirection === 'outbound'
          ? Number((localFrac * 0.25).toFixed(3))
          : Number((0.25 * (1 - localFrac)).toFixed(3))
        : vehicle.routeDirection === 'outbound'
          ? Number(localFrac.toFixed(3))
          : Number((1 - localFrac).toFixed(3));
    metro.currentDistrictId = 'cbd';
    metro.currentLocationLabel = vehicle.currentRoadName;

    if (step.reachedDestination) {
      if (vehicle.routeDirection === 'outbound' && offscreenKm > 0) {
        // Physically EXIT visible 3D inner Harare onto Greater Harare arterial highway!
        metro.simTier = 'offscreen_corridor';
        metro.offscreenProgressKm = 0;
        metro.corridorProgress01 = 0.25;
        metro.currentDistrictId = route.district;
        const hwyName = distMeta?.arterialHighway ?? 'Harare Arterial';
        metro.currentLocationLabel = `${hwyName} → ${route.destinationName}`;
        vehicle.currentRoadName = `${hwyName} · on the highway`;
        this.pushNotification(
          'operations',
          `${vehicle.name} is on ${hwyName} toward ${route.destinationName} (${offscreenKm.toFixed(1)} km on the highway).`
        );
        return;
      }

      const stopNodeId =
        vehicle.routeDirection === 'outbound'
          ? route.destinationNodeId
          : route.originNodeId;
      beginVehicleAlightingAtStop({ vehicle, stopNodeId });
      vehicle.status = 'alighting';
      vehicle.dwellTimerSimMinutes =
        vehicle.routeDirection === 'outbound'
          ? TRANSPORT_SIM_CONFIG.terminalTurnaroundPrepSimMinutes
          : 0.75;
      vehicle.currentRoadName =
        vehicle.routeDirection === 'outbound'
          ? route.destinationName
          : 'Central Rank Apron';
    }
  }

  private creditCompletedPassengersRevenue(
    vehicle: FleetVehicle,
    route: RouteDefinition,
    completedCount: number,
    revenueEarned: number
  ): void {
    vehicle.passengersToday += completedCount;
    vehicle.revenueToday = roundCurrency(vehicle.revenueToday + revenueEarned);
    if (!vehicle.ownership) vehicle.ownership = createDefaultOwnershipHistory(vehicle.archetypeId, 1);
    vehicle.ownership.lifetimeRevenue = roundCurrency(
      vehicle.ownership.lifetimeRevenue + revenueEarned
    );
    vehicle.ownership.lifetimePassengers += completedCount;

    this.company.finances.dailyRevenue = roundCurrency(
      this.company.finances.dailyRevenue + revenueEarned
    );
    this.company.finances.lifetimeRevenue = roundCurrency(
      this.company.finances.lifetimeRevenue + revenueEarned
    );
    this.applyCashChange(
      'fare_revenue',
      revenueEarned,
      `${vehicle.name} fares (${completedCount} pax · ${route.name})`,
      vehicle.id
    );
    this.company.finances.totalPassengersToday += completedCount;

    const rs = this.routeStates.find((item) => item.routeId === route.id);
    if (rs) {
      rs.revenueToday = roundCurrency(rs.revenueToday + revenueEarned);
      rs.passengersServedToday += completedCount;
    }

    const repGain =
      completedCount * TRANSPORT_SIM_CONFIG.completedJourneyReputationBonusPerPax;
    this.company.reputation = applyConductReputationDelta(
      this.company.reputation,
      repGain,
      'passenger_journey'
    );
  }

  private applyLegOperatingCosts(
    vehicle: FleetVehicle,
    route: RouteDefinition,
    derived: ReturnType<typeof computeEffectiveVehicleStats>,
    crew: VehicleCrewEffects
  ): void {
    const bonuses = this.getConstructionBonuses();
    const legDistanceKm = route.distanceKm * 0.5;
    const effectiveConsumption = derived.fuelConsumptionLPerKm * crew.fuelMultiplier;
    const fuelLitresUsed = legDistanceKm * effectiveConsumption;
    const rawFuelCost = calculateFuelCost(
      legDistanceKm,
      effectiveConsumption,
      this.company.finances.fuelPricePerLitre
    );
    const psPerks = computePlaystylePerks(this.storyState.companyPhilosophy, this.playstyleState);
    const campaignConseq = computeCampaignConsequences(this.storyState);
    const totalFuelDiscount = Math.min(0.4, bonuses.fuelDiscountRatio + psPerks.fuelDiscountBonus);
    const fuelCost = roundCurrency(rawFuelCost * (1 - totalFuelDiscount) * campaignConseq.fuelCostMult);

    vehicle.odometerKm = roundCurrency(vehicle.odometerKm + legDistanceKm);
    vehicle.fuelLevelLitres = Math.max(
      12,
      roundCurrency(vehicle.fuelLevelLitres - fuelLitresUsed)
    );
    if (vehicle.fuelLevelLitres <= 18) {
      vehicle.fuelLevelLitres = vehicle.fuelCapacityLitres;
    }
    vehicle.condition = Math.max(
      35,
      roundCurrency(
        vehicle.condition -
          0.18 *
            (1.2 - vehicle.reliability) *
            derived.wearMultiplier *
            crew.wearMultiplier *
            (1 - bonuses.wearReductionRatio)
      )
    );

    this.company.finances.dailyFuelCost = roundCurrency(
      this.company.finances.dailyFuelCost + fuelCost
    );
    this.applyCashChange(
      'fuel',
      -fuelCost,
      `${vehicle.name} leg fuel (${route.name})`,
      vehicle.id
    );
  }

  private settleOperatingDay(): void {
    const settledDay = this.clock.getDay() - 1;
    const payroll = calculateCompanyDailyPayroll(this.employees, this.staffState);
    const totalWages = payroll.totalPayroll;
    let totalMaint = 0;
    let totalRankFees = 0;

    let topKombiName = this.fleet[0]?.name ?? 'None';
    let topKombiRevenue = -1;
    for (const vehicle of this.fleet) {
      const archetype = getVehicleArchetype(vehicle.archetypeId);
      const route = getRouteById(vehicle.assignedRouteId);
      totalMaint += archetype.maintenanceCostPerDay;
      totalRankFees += route?.rankFeePerDay ?? 10;
      if (vehicle.revenueToday > topKombiRevenue) {
        topKombiRevenue = vehicle.revenueToday;
        topKombiName = vehicle.name;
      }

      vehicle.tripsCompletedToday = 0;
      vehicle.revenueToday = 0;
      vehicle.passengersToday = 0;
    }

    let abandonedTodayTotal = 0;
    for (const rs of this.routeStates) {
      abandonedTodayTotal += rs.abandonedToday;
      rs.revenueToday = 0;
      rs.passengersServedToday = 0;
      rs.abandonedToday = 0;
    }
    resetDailyQueueStats(this.passengerState);

    const bonuses = this.getConstructionBonuses();
    const assocMods = getAssociationModifiers(this.associationState, settledDay);
    const psPerks = computePlaystylePerks(this.storyState.companyPhilosophy, this.playstyleState);
    const campaignConseq = computeCampaignConsequences(this.storyState);
    const rankMaint = RANK_LEVEL_SPECS[this.rank.level].dailyMaintenance;
    const totalMaintAll = roundCurrency(
      (totalMaint + bonuses.totalDailyMaintenance) *
        (1 - psPerks.maintenanceDiscountRatio) *
        campaignConseq.maintenanceCostMult
    );
    const combinedRankDiscount = Math.min(
      0.4,
      assocMods.rankFeeDiscountRatio + psPerks.rankFeeDiscountBonus
    );
    const totalRankFeesAll = roundCurrency(
      (totalRankFees + rankMaint) * (1 - combinedRankDiscount) * campaignConseq.rankFeeMult +
        assocMods.dailyDuesUsd
    );
    const passiveRev = bonuses.dailyPassiveRevenue;

    if (bonuses.crewMoraleDailyBonus > 0 || campaignConseq.crewFatigueDailyDelta !== 0) {
      for (const emp of this.employees) {
        if (bonuses.crewMoraleDailyBonus > 0) {
          emp.morale = Math.min(100, roundCurrency(emp.morale + bonuses.crewMoraleDailyBonus));
        }
        const fatigueDelta =
          campaignConseq.crewFatigueDailyDelta - bonuses.crewMoraleDailyBonus * 1.5;
        emp.fatigue = Math.max(0, Math.min(100, roundCurrency(emp.fatigue + fatigueDelta)));
      }
    }

    if (passiveRev > 0) {
      this.applyCashChange('passive_revenue', passiveRev, `Day ${settledDay} kiosk & stall rent`);
    }
    if (totalWages > 0) {
      this.applyCashChange('payroll', -totalWages, `Day ${settledDay} staff payroll`);
    }
    if (totalMaintAll > 0) {
      this.applyCashChange('maintenance', -totalMaintAll, `Day ${settledDay} fleet & depot maintenance`);
    }
    if (totalRankFeesAll > 0) {
      this.applyCashChange('rank_fee', -totalRankFeesAll, `Day ${settledDay} rank & route fees`);
    }

    // Process daily loan installments cleanly via KE-D5 Credit Facility
    const loanRes = processDailyLoanInstallments({
      state: this.creditFacility,
      availableCash: this.company.finances.cash,
    });
    if (loanRes.totalPaid > 0) {
      this.applyCashChange(
        'loan_repayment',
        -loanRes.totalPaid,
        `Day ${settledDay} loan installments`
      );
    }
    if (loanRes.reputationDelta !== 0) {
      this.company.reputation = applyConductReputationDelta(
        this.company.reputation,
        loanRes.reputationDelta,
        'conduct_daily'
      );
    }

    // KE-BETA3 Conduct-Driven Daily Reputation Evaluation (Zero arbitrary passive decay)
    const avgFleetCondPct =
      this.fleet.length > 0
        ? this.fleet.reduce((s, v) => s + (v.condition / Math.max(1, v.maxCondition)) * 100, 0) /
          this.fleet.length
        : 80;
    const avgStaffFatigue =
      this.employees.length > 0
        ? this.employees.reduce((s, e) => s + e.fatigue, 0) / this.employees.length
        : 30;
    const ownedRouteRatios = this.routeStates
      .filter((rs) => rs.owned)
      .map((rs) => {
        const def = getRouteById(rs.routeId);
        const base = def?.baseFare ?? 1;
        return this.getRouteFare(rs.routeId) / Math.max(0.25, base);
      });
    const avgFareRatio =
      ownedRouteRatios.length > 0
        ? ownedRouteRatios.reduce((s, n) => s + n, 0) / ownedRouteRatios.length
        : 1.0;

    let activeVehicleDefectCount = 0;
    let impoundedVehicleCount = 0;
    const periodForComp = this.clock.getTimePeriod();
    for (const v of this.fleet) {
      const vp = this.complianceState.vehicles[v.id];
      if (vp?.impounded) impoundedVehicleCount += 1;
      const drv = v.driverId ? this.employees.find((e) => e.id === v.driverId) ?? null : null;
      const sum = summarizeVehicleCompliance({
        state: this.complianceState,
        vehicle: v,
        driver: drv,
        currentDay: settledDay,
        timePeriod: periodForComp,
        safetyAuditActive: false,
      });
      activeVehicleDefectCount += sum.violations.length;
    }
    let detainedDriverCount = 0;
    for (const dp of Object.values(this.complianceState.drivers)) {
      if (dp.detained) detainedDriverCount += 1;
    }

    const conductEval = evaluateDailyReputationConduct({
      currentReputation: this.company.reputation,
      avgFleetConditionPct: avgFleetCondPct,
      avgStaffFatigue,
      avgFareRatio,
      activeVehicleDefectCount,
      impoundedVehicleCount,
      detainedDriverCount,
      passengersCompletedToday: this.company.finances.totalPassengersToday,
      passengersAbandonedToday: abandonedTodayTotal,
      dailyReputationPolish: bonuses.dailyReputationPolish,
      missedLoanInstallmentsToday: loanRes.missedCount,
    });
    this.company.reputation = conductEval.newReputation;
    this.lastReputationConductSummary = conductEval;
    if (loanRes.missedCount > 0) {
      this.pushNotification(
        'finance',
        `Missed ${loanRes.missedCount} loan installment(s) — late fee applied. Emergency Bridge available under Cashflow → Loans.`
      );
    }
    for (const paidLoan of loanRes.paidOffLoans) {
      this.pushNotification(
        'finance',
        `Paid off ${paidLoan.name} in full! Credit score boosted to ${this.creditFacility.creditScore}.`
      );
    }

    const dailyFixedCosts = roundCurrency(
      totalWages + totalMaintAll + totalRankFeesAll + loanRes.totalPaid
    );

    // KE-D17: Archive Yesterday's Operating Review & generate fresh morning Daily Challenges
    const completedYesterday = this.dailyOpsState.challenges.filter((c) => c.completed).length;
    this.dailyOpsState.lastDayReview = {
      day: settledDay,
      revenue: this.company.finances.dailyRevenue,
      fixedCosts: dailyFixedCosts,
      operatingNet: roundCurrency(
        this.company.finances.dailyRevenue + passiveRev - this.company.finances.dailyFuelCost - dailyFixedCosts
      ),
      passengersServed: this.company.finances.totalPassengersToday,
      tripsCompleted: this.company.finances.totalTripsToday,
      topKombiName,
      topKombiRevenue: roundCurrency(Math.max(0, topKombiRevenue)),
      challengesCompleted: completedYesterday,
    };
    this.dailyOpsState.activeDay = this.clock.getDay();
    this.dailyOpsState.challenges = generateDailyChallengesForDay({
      day: this.clock.getDay(),
      fleetCount: this.fleet.length,
      ownedRouteCount: this.routeStates.filter((r) => r.owned).length,
    });

    // KE-D22 & KE-D24 Daily Rollover: ZRP enforcement level, Harare seasonality, roads, fuel & USD/ZiG float
    rollDailyEnforcementLevel(this.complianceState, this.clock.getDay());
    const chaosNotes = advanceDailyZimbabweChaos({
      state: this.zimbabweChaosState,
      currentDay: this.clock.getDay(),
      hasBulkFuelBowser: bonuses.fuelDiscountRatio > 0,
      fleetCount: this.fleet.length,
    });
    for (const note of chaosNotes) {
      this.pushNotification('event', note);
    }

    const dailyFixedCostsCheck = dailyFixedCosts;
    void dailyFixedCostsCheck;
    if (this.company.finances.cash < 0) {
      this.creditFacility.consecutiveNegativeDays += 1;
    } else {
      this.creditFacility.consecutiveNegativeDays = 0;
    }
    this.creditFacility.distressStatus = evaluateDistressStatus(
      this.company.finances.cash,
      this.creditFacility
    );

    this.staffState.lastDailyPayrollTotal = totalWages;
    resetDailyStaffCounters(this.employees, this.staffState);
    refreshCandidatePool(this.staffState, this.clock.getDay(), this.company.reputation);

    const compHeadlines = runDailyCompetitorAdaptation({
      state: this.competitorState,
      routeStates: this.routeStates,
      currentDay: this.clock.getDay(),
    });
    for (const h of compHeadlines.slice(0, 2)) {
      this.pushNotification('info', `Market: ${h}`);
    }

    const netDay = roundCurrency(
      this.company.finances.dailyRevenue +
        passiveRev -
        this.company.finances.dailyFuelCost -
        dailyFixedCosts
    );

    recordDailyStatement(this.financeLedger, {
      day: settledDay,
      fareRevenue: this.company.finances.dailyRevenue,
      passiveRevenue: passiveRev,
      fuelCost: this.company.finances.dailyFuelCost,
      payrollCost: totalWages,
      maintenanceCost: totalMaintAll,
      rankFees: totalRankFeesAll,
      loanRepayment: loanRes.totalPaid,
      operatingNet: netDay,
      endingCash: this.company.finances.cash,
      tripsCompleted: this.company.finances.totalTripsToday,
      passengersServed: this.company.finances.totalPassengersToday,
    });

    this.pushNotification(
      'revenue',
      `Day ${settledDay} settled: Net ${netDay >= 0 ? '+' : ''}$${netDay.toFixed(2)} (Payroll -$${totalWages.toFixed(0)}, Loans -$${loanRes.totalPaid.toFixed(0)}, Fixed -$${dailyFixedCosts.toFixed(0)}).`
    );

    this.company.finances.dailyRevenue = 0;
    this.company.finances.dailyFuelCost = 0;
    this.company.finances.dailyWageCost = totalWages;
    this.company.finances.dailyMaintenanceCost = totalMaintAll;
    this.company.finances.dailyRankFees = totalRankFeesAll;
    this.company.finances.totalTripsToday = 0;
    this.company.finances.totalPassengersToday = 0;
    this.rank.dailyDepartures = 0;
  }

  private tickPedestrians(dtScaledSeconds: number): void {
    for (const ped of this.pedestrians) {
      if (ped.waitTimer > 0) {
        ped.waitTimer -= dtScaledSeconds;
        continue;
      }

      const dx = ped.targetX - ped.x;
      const dy = ped.targetY - ped.y;
      const dist = Math.hypot(dx, dy);
      const step = ped.speed * dtScaledSeconds;

      if (dist <= step + 0.02) {
        ped.x = ped.targetX;
        ped.y = ped.targetY;
        ped.waypointIndex = (ped.waypointIndex + 1) % ped.waypointPath.length;
        const next = ped.waypointPath[ped.waypointIndex];
        ped.targetX = next.x;
        ped.targetY = next.y;
        ped.waitTimer = ped.role === 'vendor' ? 2.2 : 0.45;
      } else {
        ped.x += (dx / dist) * step;
        ped.y += (dy / dist) * step;
        ped.walkPhase = (ped.walkPhase + dtScaledSeconds * 8.5) % (Math.PI * 2);
      }
    }
  }

  private makeNotification(
    category: SimNotification['category'],
    message: string
  ): SimNotification {
    const id = `notif-${this.notificationSeq++}`;
    return {
      id,
      day: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
      category,
      message,
    };
  }

  private computeReputationBreakdown(): SimulationSnapshot['reputationBreakdown'] {
    const acc = this.passengerState.accounting;
    const totalOutcome = acc.totalCompleted + acc.totalAbandoned;
    const serviceReliabilityPct =
      totalOutcome > 0 ? Math.round((acc.totalCompleted / totalOutcome) * 100) : 85;
    const fleetConditionAvgPct =
      this.fleet.length > 0
        ? Math.round(
            this.fleet.reduce((s, v) => s + (v.condition / v.maxCondition) * 100, 0) /
              this.fleet.length
          )
        : 80;
    const staffMoraleAvgPct =
      this.employees.length > 0
        ? Math.round(
            this.employees.reduce((s, e) => s + e.morale, 0) / this.employees.length
          )
        : 75;
    const operationalStructs = this.placedStructures.filter(
      (s) => s.state === 'operational'
    ).length;
    const infrastructureScore = Math.min(
      100,
      35 + (this.rank.level - 1) * 25 + operationalStructs * 8
    );
    const ownedShares = this.routeStates
      .filter((rs) => rs.owned)
      .map((rs) => this.competitorState.corridorMarkets[rs.routeId]?.playerSharePct ?? 50);
    const marketShareAvgPct =
      ownedShares.length > 0
        ? Math.round(ownedShares.reduce((s, n) => s + n, 0) / ownedShares.length)
        : 0;
    return {
      overallScore: Math.round(this.company.reputation),
      serviceReliabilityPct,
      fleetConditionAvgPct,
      staffMoraleAvgPct,
      infrastructureScore,
      marketShareAvgPct,
    };
  }

  // =========================================================================
  // KE-D22 COMPLIANCE & ENFORCEMENT, KE-D23 RIVAL ACTIONS, KE-D24 HARARE CHAOS
  // =========================================================================

  public renewVehicleCompliance(
    vehicleId: string,
    item: ComplianceItemKey
  ): { ok: boolean; cost: number; message: string; error?: string } {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    const spec = COMPLIANCE_COSTS[item];
    const bonuses = this.getConstructionBonuses();
    const isMechanical = item === 'tyres' || item === 'brakes' || item === 'lights';
    const cost = roundCurrency(
      isMechanical && bonuses.hasMaintenanceWorkshop ? spec.cost * 0.8 : spec.cost
    );
    if (this.company.finances.cash < cost) {
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Need US$${cost.toFixed(0)} to service ${spec.label}.`,
      };
    }
    const vp = ensureVehicleComplianceProfile(this.complianceState, vehicleId, this.clock.getDay());
    applyVehicleItemRenewal(vp, item, this.clock.getDay());
    this.applyCashChange('compliance', -cost, `${vehicle.name}: ${spec.label}`, vehicleId);
    const msg = `${vehicle.name}: ${spec.label} renewed/serviced (-US$${cost.toFixed(0)}).`;
    this.pushNotification('operations', msg);
    return { ok: true, cost, message: msg };
  }

  public renewDriverCompliance(
    employeeId: string,
    item: DriverComplianceItemKey
  ): { ok: boolean; cost: number; message: string; error?: string } {
    const emp = this.employees.find((e) => e.id === employeeId && e.role === 'driver');
    if (!emp) return { ok: false, cost: 0, message: '', error: 'Driver not found.' };
    const spec = DRIVER_COMPLIANCE_COSTS[item];
    if (this.company.finances.cash < spec.cost) {
      return { ok: false, cost: 0, message: '', error: `Need US$${spec.cost} for ${spec.label}.` };
    }
    const dp = ensureDriverComplianceProfile(this.complianceState, employeeId, this.clock.getDay());
    applyDriverItemRenewal(dp, item, this.clock.getDay());
    this.applyCashChange('compliance', -spec.cost, `${emp.fullName}: ${spec.label}`, employeeId);
    const msg = `${emp.fullName}: ${spec.label} renewed (-US$${spec.cost}).`;
    this.pushNotification('staff', msg);
    return { ok: true, cost: spec.cost, message: msg };
  }

  public releaseImpoundedVehicle(
    vehicleId: string
  ): { ok: boolean; cost: number; message: string; error?: string } {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    const vp = ensureVehicleComplianceProfile(this.complianceState, vehicleId, this.clock.getDay());
    if (!vp.impounded) return { ok: false, cost: 0, message: '', error: 'Vehicle is not impounded.' };
    const fee = Math.max(95, vp.impoundReleaseFee);
    if (this.company.finances.cash < fee) {
      return { ok: false, cost: 0, message: '', error: `Need US$${fee} to release ${vehicle.name} from VID yard.` };
    }
    vp.impounded = false;
    vp.impoundReleaseFee = 0;
    vp.impoundReason = null;
    vp.restricted = false;
    vp.restrictionReason = null;
    this.complianceState.totalFinesPaid = roundCurrency(this.complianceState.totalFinesPaid + fee);
    this.applyCashChange('compliance', -fee, `VID impound release for ${vehicle.name}`, vehicleId);
    const msg = `Released ${vehicle.name} from Harare VID yard (-US$${fee}).`;
    this.pushNotification('operations', msg);
    return { ok: true, cost: fee, message: msg };
  }

  public releaseDetainedDriver(
    employeeId: string
  ): { ok: boolean; cost: number; message: string; error?: string } {
    const emp = this.employees.find((e) => e.id === employeeId);
    if (!emp) return { ok: false, cost: 0, message: '', error: 'Driver not found.' };
    const dp = ensureDriverComplianceProfile(this.complianceState, employeeId, this.clock.getDay());
    if (!dp.detained) return { ok: false, cost: 0, message: '', error: 'Driver is not detained.' };
    const fine = Math.max(85, dp.detentionFine);
    if (this.company.finances.cash < fine) {
      return { ok: false, cost: 0, message: '', error: `Need US$${fine} to settle fine and release ${emp.fullName}.` };
    }
    dp.detained = false;
    dp.detentionFine = 0;
    dp.detentionReason = null;
    this.complianceState.totalFinesPaid = roundCurrency(this.complianceState.totalFinesPaid + fine);
    this.applyCashChange('compliance', -fine, `Traffic court fine & release for ${emp.fullName}`, employeeId);
    const msg = `Paid US$${fine} fine — ${emp.fullName} released and returned to Harare duty.`;
    this.pushNotification('staff', msg);
    return { ok: true, cost: fine, message: msg };
  }

  public resolveRoadsideEncounter(
    choiceId: string
  ): { ok: boolean; message: string; error?: string; encounter?: RoadsideEncounterRecord } {
    const enc = this.complianceState.activeEncounter;
    if (!enc || enc.resolved) {
      return { ok: false, message: '', error: 'No pending roadside enforcement encounter.' };
    }
    const choice = enc.choices.find((c) => c.id === choiceId);
    if (!choice) return { ok: false, message: '', error: 'Invalid resolution choice.' };
    if (choice.cashCost > 0 && this.company.finances.cash < choice.cashCost) {
      return { ok: false, message: '', error: `Need US$${choice.cashCost} to settle this compliance option.` };
    }

    if (choice.cashCost > 0) {
      this.complianceState.totalFinesPaid = roundCurrency(
        this.complianceState.totalFinesPaid + choice.cashCost
      );
      this.applyCashChange('compliance', -choice.cashCost, `ZRP/VID: ${enc.vehicleName} (${choice.id})`, enc.vehicleId);
    }
    if (choice.reputationDelta !== 0) {
      this.company.reputation = Math.max(
        10,
        Math.min(100, roundCurrency(this.company.reputation + choice.reputationDelta))
      );
    }

    const vp = ensureVehicleComplianceProfile(this.complianceState, enc.vehicleId, this.clock.getDay());
    const dp = enc.driverId
      ? ensureDriverComplianceProfile(this.complianceState, enc.driverId, this.clock.getDay())
      : null;

    if (choice.fixesViolations) {
      for (const v of enc.violations) {
        if (v.target === 'vehicle') {
          applyVehicleItemRenewal(vp, v.itemKey as ComplianceItemKey, this.clock.getDay());
        } else if (dp) {
          applyDriverItemRenewal(dp, v.itemKey as DriverComplianceItemKey, this.clock.getDay());
        }
      }
    }
    if (choice.clearsRestriction) {
      vp.restricted = false;
      vp.restrictionReason = null;
    }
    if (choice.releasesImpound) {
      vp.impounded = false;
      vp.impoundReleaseFee = 0;
      vp.impoundReason = null;
    }
    if (choice.releasesDriver && dp) {
      dp.detained = false;
      dp.detentionFine = 0;
      dp.detentionReason = null;
    }

    enc.resolved = true;
    enc.resolutionNote = choice.outcomeNote;
    this.pushNotification('operations', `ZRP/VID Resolved: ${choice.outcomeNote}`);
    return { ok: true, message: choice.outcomeNote, encounter: enc };
  }

  public triggerRoadsideCheckForTesting(vehicleId: string): RoadsideEncounterRecord | null {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return null;
    const route = getRouteById(vehicle.assignedRouteId);
    const driver = vehicle.driverId
      ? this.employees.find((e) => e.id === vehicle.driverId) ?? null
      : null;
    return evaluateRoadsideEncounterForTrip({
      state: this.complianceState,
      vehicle,
      driver,
      routeName: route?.name ?? vehicle.assignedRouteId,
      currentDay: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
      timePeriod: this.clock.getTimePeriod(),
      safetyAuditActive:
        this.associationState.lastSafetyAuditDay > 0 &&
        this.clock.getDay() - this.associationState.lastSafetyAuditDay <= 4,
      forceEncounter: true,
    });
  }

  public performCompetitiveAction(
    routeId: string,
    actionId: CompetitiveActionId
  ): { ok: boolean; message: string; error?: string } {
    const rs = this.routeStates.find((r) => r.routeId === routeId && r.owned);
    if (!rs) return { ok: false, message: '', error: 'Acquire this corridor first before competing on it.' };

    const res = applyCompetitiveAction({
      state: this.competitorState,
      routeId,
      actionId,
      currentDay: this.clock.getDay(),
      hcoaMember: this.associationState.tier !== 'independent',
    });
    if (!res.ok) return { ok: false, message: '', error: res.error };
    if (res.cost > this.company.finances.cash) {
      return { ok: false, message: '', error: `Need US$${res.cost} for this competitive push.` };
    }
    if (res.cost > 0) {
      this.applyCashChange('event', -res.cost, `Route Competition: ${actionId} (${routeId})`, routeId);
    }
    if (res.reputationDelta !== 0) {
      this.company.reputation = Math.min(
        100,
        roundCurrency(this.company.reputation + res.reputationDelta)
      );
    }
    if (typeof res.targetFare === 'number') {
      this.setRouteFare(routeId, res.targetFare);
    }
    evaluateCorridorMarkets({
      state: this.competitorState,
      routeStates: this.routeStates,
      fleet: this.fleet,
      companyReputation: this.company.reputation,
      companyName: this.company.name,
      currentDay: this.clock.getDay(),
      rankLevel: this.rank.level,
      priceCutEventActive: getActiveEventModifiers(this.eventState).priceCutActive,
    });
    this.pushNotification('operations', res.message);
    return { ok: true, message: res.message };
  }

  public restockCurrencyChangeFloat(): { ok: boolean; message: string; error?: string } {
    if (this.company.finances.cash < 35) {
      return { ok: false, message: '', error: 'Need US$35 to restock USD/ZiG small-change float.' };
    }
    const res = restockSmallChangeFloat(this.zimbabweChaosState);
    this.applyCashChange('event', -res.cost, 'USD/ZiG conductor small-change float restock');
    this.pushNotification('operations', res.message);
    return { ok: true, message: res.message };
  }

  public setFuelSource(
    source: FuelMarketSnapshot['selectedSource']
  ): { ok: boolean; message: string; error?: string } {
    const bonuses = this.getConstructionBonuses();
    const res = setFuelPurchasingSource(
      this.zimbabweChaosState,
      source,
      bonuses.fuelDiscountRatio > 0
    );
    if (res.ok) this.pushNotification('operations', res.message);
    return res;
  }

  public resolveZimbabweIncident(
    choiceId: string
  ): { ok: boolean; message: string; error?: string } {
    const preview = this.zimbabweChaosState.activeIncident?.choices.find((c) => c.id === choiceId);
    if (preview && preview.cashDelta < 0 && this.company.finances.cash < Math.abs(preview.cashDelta)) {
      return { ok: false, message: '', error: `Need US$${Math.abs(preview.cashDelta)} for this option.` };
    }
    const res = resolveZimIncidentDomain(this.zimbabweChaosState, choiceId);
    if (!res.ok || !res.choice) {
      return { ok: false, message: '', error: res.error ?? 'Unable to resolve incident.' };
    }
    if (res.choice.cashDelta !== 0) {
      this.applyCashChange(
        'event',
        res.choice.cashDelta,
        `Harare Ops: ${res.incident?.title ?? 'Decision'}`
      );
    }
    if (res.choice.reputationDelta !== 0) {
      this.company.reputation = Math.max(
        10,
        Math.min(100, roundCurrency(this.company.reputation + res.choice.reputationDelta))
      );
    }
    if (res.choice.moraleDelta) {
      for (const emp of this.employees) {
        emp.morale = Math.max(15, Math.min(100, roundCurrency(emp.morale + res.choice.moraleDelta)));
      }
    }
    if (res.choice.conditionDelta && this.fleet.length > 0) {
      const target = this.fleet[0];
      target.condition = Math.max(
        15,
        Math.min(target.maxCondition, roundCurrency(target.condition + res.choice.conditionDelta))
      );
    }
    this.pushNotification('event', res.choice.outcomeText);
    return { ok: true, message: res.choice.outcomeText };
  }

  // =========================================================================
  // ADR-013 OPEN-WORLD DRIVING ↔ BUSINESS SINGLE-SOURCE-OF-TRUTH BRIDGE
  // =========================================================================

  public setVehiclePlayerDriven(vehicleId: string | null): void {
    this.playerDrivenVehicleId = vehicleId;
    if (vehicleId) {
      const vehicle = this.getVehicleById(vehicleId);
      if (vehicle) {
        this.reconcilePendingVehicleTransferQueues(vehicle);
      }
    }
  }

  /**
   * Reconciles any active Management Mode boarding or alighting transfer queues on `vehicle`
   * before Driving Mode takes control or mutates `onboardCohorts`, preserving strict
   * passenger conservation (`verifyPassengerConservation().diff === 0`) without capacity overflow.
   */
  private reconcilePendingVehicleTransferQueues(vehicle: FleetVehicle): void {
    const manifest = vehicle.manifest;
    let returnedToWaiting = false;

    if (manifest.boardingQueue.length > 0) {
      for (const cohort of manifest.boardingQueue) {
        const queue = this.passengerState.queues[makeQueueKey(cohort.routeId, cohort.direction)];
        if (queue) {
          cohort.state = 'waiting';
          queue.cohorts.unshift(cohort);
          returnedToWaiting = true;
        } else {
          this.passengerState.accounting.totalGenerated = Math.max(
            0,
            this.passengerState.accounting.totalGenerated - cohort.count
          );
        }
      }
      manifest.boardingQueue = [];
    }

    if (manifest.alightingQueue.length > 0) {
      let alightingPax = 0;
      for (const cohort of manifest.alightingQueue) {
        cohort.state = 'completed';
        alightingPax += cohort.count;
      }
      this.passengerState.accounting.totalCompleted += alightingPax;
      manifest.alightingQueue = [];
    }

    manifest.transferTimerSimMinutes = 0;
    vehicle.passengersOnBoard = countManifestOnboard(manifest);

    if (returnedToWaiting) {
      this.syncRankBayCountersFromQueues();
    }
  }

  public isRaining(): boolean {
    return Boolean(this.zimbabweChaosState.season.rainyWeather);
  }

  public getCongestionFactor(): number {
    return this.congestion.citySeverity === 'severe'
      ? 1.55
      : this.congestion.citySeverity === 'heavy'
        ? 1.28
        : 1.0;
  }

  public getCurrentDay(): number {
    return this.clock.getDay();
  }

  public getCompanyCash(): number {
    return this.company.finances.cash;
  }

  public getDrivingMasterySummary(): DrivingMasteryLevels {
    if (!this.drivingStats.mastery) {
      this.drivingStats.mastery = createInitialDrivingMasteryState();
    }
    return evaluateDrivingMastery(
      this.drivingStats.mastery,
      this.drivingStats.discoveredDistrictIds?.length ?? 1
    );
  }

  public isDrivingContractOnCooldown(contractId: string): boolean {
    const lastDay = this.drivingStats.mastery?.contractCooldownByDay?.[contractId];
    return typeof lastDay === 'number' && lastDay >= this.clock.getDay();
  }

  public applyDrivingTelemetry(params: {
    vehicleId: string;
    distanceKmDelta: number;
    fuelLitersBurnedDelta: number;
    conditionDamageDelta: number;
    wasCleanStep?: boolean;
    wasWrongWay?: boolean;
  }): void {
    const vehicle = this.getVehicleById(params.vehicleId);
    if (!vehicle) return;
    if (!this.drivingStats.mastery) {
      this.drivingStats.mastery = createInitialDrivingMasteryState();
    }
    const mastery = this.getDrivingMasterySummary();

    if (params.distanceKmDelta > 0) {
      vehicle.odometerKm = Number((vehicle.odometerKm + params.distanceKmDelta).toFixed(2));
      this.drivingStats.totalPlayerDrivenKm = Number(
        (this.drivingStats.totalPlayerDrivenKm + params.distanceKmDelta).toFixed(3)
      );
      if (params.wasCleanStep) {
        this.drivingStats.mastery.cleanKmDriven = Number(
          (this.drivingStats.mastery.cleanKmDriven + params.distanceKmDelta).toFixed(3)
        );
        this.drivingStats.mastery.potholesAvoidedStreakKm = Number(
          (this.drivingStats.mastery.potholesAvoidedStreakKm + params.distanceKmDelta).toFixed(3)
        );
      }
    }
    if (params.wasWrongWay) {
      this.drivingStats.mastery.wrongWayViolations += 1;
    }
    if (params.fuelLitersBurnedDelta > 0) {
      const effectiveFuel = params.fuelLitersBurnedDelta * (1 - mastery.drivingFuelSavingPct);
      vehicle.fuelLevelLitres = Math.max(
        0,
        Number((vehicle.fuelLevelLitres - effectiveFuel).toFixed(5))
      );
    }
    if (params.conditionDamageDelta > 0) {
      const effectiveDmg = params.conditionDamageDelta * (1 - mastery.drivingWearReductionPct);
      vehicle.condition = Math.max(
        5,
        Number((vehicle.condition - effectiveDmg).toFixed(2))
      );
    }
  }

  public performDrivingPassengerExchange(params: {
    vehicleId: string;
    poiKind: 'rank_bay' | 'bus_stop';
    routeId: string | null;
    stopName: string;
    destinationStopName?: string;
    mode?: 'board' | 'alight' | 'exchange';
  }): {
    ok: boolean;
    boarded: number;
    alighted: number;
    fareEarned: number;
    message: string;
  } {
    const vehicle = this.getVehicleById(params.vehicleId);
    if (!vehicle) {
      return { ok: false, boarded: 0, alighted: 0, fareEarned: 0, message: 'Vehicle not found.' };
    }

    // Safely reconcile pending Management Mode transfer queues BEFORE mutating onboardCohorts
    this.reconcilePendingVehicleTransferQueues(vehicle);

    const mode = params.mode ?? 'exchange';
    const effectiveRouteId = params.routeId ?? vehicle.assignedRouteId ?? 'mbare-cbd';
    const farePerPax = this.getRouteFare(effectiveRouteId);

    // 1. Alight currently onboard passengers (only when mode is 'alight' or legacy 'exchange')
    let alighted = 0;
    let fareEarned = 0;
    const onboardNow = countManifestOnboard(vehicle.manifest);
    vehicle.passengersOnBoard = onboardNow;

    if ((mode === 'alight' || mode === 'exchange') && onboardNow > 0) {
      alighted = onboardNow;
      fareEarned = roundCurrency(alighted * farePerPax);
      vehicle.passengersOnBoard = 0;
      vehicle.manifest = createEmptyManifest();
      this.passengerState.accounting.totalCompleted += alighted;
      this.passengerState.accounting.totalFareRevenue = roundCurrency(
        this.passengerState.accounting.totalFareRevenue + fareEarned
      );
      this.drivingStats.activePassengerTrip = null;

      vehicle.tripsCompletedToday += 1;
      vehicle.passengersToday += alighted;
      vehicle.revenueToday = roundCurrency(vehicle.revenueToday + fareEarned);
      if (vehicle.ownership) {
        vehicle.ownership.lifetimeRevenue = roundCurrency(
          vehicle.ownership.lifetimeRevenue + fareEarned
        );
        vehicle.ownership.lifetimeTrips += 1;
      }
      this.company.finances.dailyRevenue = roundCurrency(
        this.company.finances.dailyRevenue + fareEarned
      );
      this.company.finances.lifetimeRevenue = roundCurrency(
        this.company.finances.lifetimeRevenue + fareEarned
      );
      this.company.finances.totalPassengersToday += alighted;
      this.company.finances.totalTripsToday += 1;
      this.drivingStats.totalDrivingFaresUsd = roundCurrency(
        this.drivingStats.totalDrivingFaresUsd + fareEarned
      );
      this.drivingStats.totalDrivingPassengers += alighted;
      this.applyCashChange(
        'fare_revenue',
        fareEarned,
        `Driven kombi ${vehicle.name}: ${alighted} passengers dropped off at ${params.stopName}`,
        vehicle.id
      );
      this.markOnboardingStep('deliver_passengers');
    } else if (mode === 'alight') {
      this.drivingStats.activePassengerTrip = null;
      return {
        ok: false,
        boarded: 0,
        alighted: 0,
        fareEarned: 0,
        message: 'No passengers onboard to drop off.',
      };
    }

    // 2. Board fresh commuters up to remaining vehicle capacity (preserving any existing onboard cohorts!)
    let boarded = 0;
    if (mode === 'board' || mode === 'exchange') {
      const availableSeats = Math.max(0, vehicle.capacity - vehicle.passengersOnBoard);
      boarded =
        mode === 'board'
          ? availableSeats
          : Math.min(availableSeats, Math.max(6, Math.round(vehicle.capacity * 0.85)));

      if (boarded > 0) {
        const nowSimMin = (this.clock.getDay() - 1) * 1440 + this.clock.getMinuteOfDay();
        const cohort: PassengerCohort = {
          id: `pax-${this.passengerState.nextCohortSeq++}`,
          routeId: effectiveRouteId,
          direction: params.poiKind === 'rank_bay' ? 'outbound' : 'return',
          originNodeId: params.poiKind === 'rank_bay' ? 'cbd_bay_1' : 'term_suburb',
          destinationNodeId: params.poiKind === 'rank_bay' ? 'term_suburb' : 'cbd_bay_1',
          count: boarded,
          createdAtTotalSimMin: nowSimMin,
          waitingSimMinutes: 0,
          patienceSimMinutes: 55,
          maxWillingFare: farePerPax + 1,
          fareLockedPerPax: farePerPax,
          state: 'onboard',
        };
        vehicle.manifest.onboardCohorts.push(cohort);
        vehicle.passengersOnBoard = countManifestOnboard(vehicle.manifest);
        this.passengerState.accounting.totalGenerated += boarded;
        this.passengerState.accounting.totalBoarded += boarded;
        this.markOnboardingStep('board_passengers');
      } else if (mode === 'board') {
        return {
          ok: false,
          boarded: 0,
          alighted: 0,
          fareEarned: 0,
          message: `${vehicle.name} is already full (${vehicle.passengersOnBoard}/${vehicle.capacity}).`,
        };
      }
    }

    const destSuffix = params.destinationStopName ? ` heading to ${params.destinationStopName}` : '';
    const msg =
      mode === 'alight'
        ? `Delivered ${alighted} passengers at ${params.stopName} (+US$${fareEarned.toFixed(2)}).`
        : mode === 'board'
          ? `Boarded ${boarded} passengers (${vehicle.passengersOnBoard}/${vehicle.capacity} onboard)${destSuffix}. Follow the amber GPS route.`
          : alighted > 0
            ? `${params.stopName}: ${alighted} passengers dropped off (+US$${fareEarned.toFixed(2)}), ${boarded} boarded.`
            : `${params.stopName}: Boarded ${boarded}/${vehicle.capacity} passengers${destSuffix}.`;
    this.pushNotification('operations', msg);
    return { ok: true, boarded, alighted, fareEarned, message: msg };
  }

  public performDrivingRefuel(vehicleId: string): {
    ok: boolean;
    litersAdded: number;
    costUsd: number;
    message: string;
  } {
    const before = this.getVehicleById(vehicleId)?.fuelLevelLitres ?? 0;
    const res = this.refuelVehicle(vehicleId);
    const after = this.getVehicleById(vehicleId)?.fuelLevelLitres ?? before;
    return {
      ok: res.ok,
      litersAdded: Math.max(0, Math.round(after - before)),
      costUsd: res.ok ? res.cost : 0,
      message: res.ok ? res.message : res.error,
    };
  }

  public performDrivingRepair(vehicleId: string): {
    ok: boolean;
    conditionRestored: number;
    costUsd: number;
    message: string;
  } {
    const before = this.getVehicleById(vehicleId)?.condition ?? 100;
    const res = this.repairVehicle(vehicleId);
    const after = this.getVehicleById(vehicleId)?.condition ?? before;
    return {
      ok: res.ok,
      conditionRestored: Math.max(0, Math.round(after - before)),
      costUsd: res.ok ? res.cost : 0,
      message: res.ok ? res.message : res.error,
    };
  }

  public evaluateDrivingZrpCheckpoint(params: {
    vehicleId: string;
    speedKmh: number;
    speedLimitKmh: number;
    checkpointName: string;
    /** First observation: no speeding fine, but compliance documents are still checked. */
    speedWarningOnly?: boolean;
    /** 1-based repeat speeding offence count from the deterministic observer. */
    speedingOffenceCount?: number;
  }): {
    passed: boolean;
    fineUsd: number;
    reputationDelta: number;
    message: string;
  } {
    const vehicle = this.getVehicleById(params.vehicleId);
    if (!vehicle) {
      return { passed: true, fineUsd: 0, reputationDelta: 0, message: 'Checkpoint cleared.' };
    }
    const day = this.clock.getDay();
    const drv = vehicle.driverId
      ? this.employees.find((e) => e.id === vehicle.driverId) ?? null
      : null;
    const summary = summarizeVehicleCompliance({
      state: this.complianceState,
      vehicle,
      driver: drv,
      currentDay: day,
      timePeriod: this.clock.getTimePeriod(),
      safetyAuditActive: false,
    });

    const isCompliant = summary.violations.length === 0;
    const speeding = params.speedKmh > params.speedLimitKmh + 12;
    // Direct callers (and future lanes) default to the first-observation caution;
    // a citation must be explicitly requested with a repeat offence count.
    const warningOnly = params.speedWarningOnly ?? true;
    if (!speeding && isCompliant) {
      if (!this.drivingStats.mastery) {
        this.drivingStats.mastery = createInitialDrivingMasteryState();
      }
      this.drivingStats.mastery.cleanZrpCheckpointsPassed += 1;
      const mastery = this.getDrivingMasterySummary();
      const repGain = roundCurrency(0.5 + mastery.cleanZrpRepBonus);
      this.company.reputation = applyConductReputationDelta(
        this.company.reputation,
        repGain,
        'compliance_pass'
      );
      const msg = `${params.checkpointName}: VID & ZINARA papers valid — waved through (+${repGain} Rep)!`;
      this.pushNotification('operations', msg);
      return { passed: true, fineUsd: 0, reputationDelta: repGain, message: msg };
    }

    // KE-LIFE1: a first speeding observation is a caution, never an automatic
    // fine. Compliance papers are still checked. Repeat offences escalate
    // deterministically through the single existing cash-change path.
    if (speeding && warningOnly && isCompliant) {
      const msg = `${params.checkpointName}: ZRP caution — slow to ${Math.round(params.speedLimitKmh)} km/h; the next observed offence carries a fine.`;
      this.pushNotification('operations', msg);
      return { passed: true, fineUsd: 0, reputationDelta: 0, message: msg };
    }

    const offenceIndex = Math.max(1, Math.floor(params.speedingOffenceCount ?? 1));
    const speedFineSchedule = [35, 55, 85] as const;
    const speedFineUsd = speeding && !warningOnly
      ? speedFineSchedule[Math.min(offenceIndex - 1, speedFineSchedule.length - 1)]
      : 0;
    const complianceFineUsd = isCompliant ? 0 : 45;
    const fineUsd = roundCurrency(speedFineUsd + complianceFineUsd);
    if (fineUsd > 0) {
      this.applyCashChange(
        'compliance',
        -fineUsd,
        `${params.checkpointName} citation (${vehicle.name})`,
        vehicle.id
      );
      this.company.reputation = applyConductReputationDelta(
        this.company.reputation,
        -1.5,
        'compliance_violation'
      );
    }
    const offenceNote = speeding && !warningOnly ? `, offence ${offenceIndex}` : '';
    const reason = [
      speeding && !warningOnly
        ? `speeding (${Math.round(params.speedKmh)} in ${params.speedLimitKmh} zone${offenceNote})`
        : '',
      !isCompliant ? 'expired/defective VID/ZINARA compliance' : '',
    ]
      .filter(Boolean)
      .join(' & ');
    const msg = `${params.checkpointName}: Fined US$${fineUsd} for ${reason}.`;
    this.pushNotification('event', msg);
    return { passed: false, fineUsd, reputationDelta: fineUsd > 0 ? -1.5 : 0, message: msg };
  }

  public completeDrivingContract(params: {
    contractId: string;
    title: string;
    rewardCash: number;
    rewardReputation: number;
    zeroDamage?: boolean;
    characterTrustId?: StoryCharacterId;
    characterTrustDelta?: number;
  }): boolean {
    if (!this.drivingStats.mastery) {
      this.drivingStats.mastery = createInitialDrivingMasteryState();
    }
    const today = this.clock.getDay();
    // Anti-farming guard: each contract pays at most once per game day (and story/recon contracts track lifetime IDs)
    if (this.isDrivingContractOnCooldown(params.contractId)) {
      return false;
    }
    this.drivingStats.mastery.contractCooldownByDay[params.contractId] = today;
    this.drivingStats.mastery.totalContractsCompleted += 1;
    if (params.zeroDamage) {
      this.drivingStats.mastery.zeroDamageMissionsCompleted += 1;
    }
    if (!this.drivingStats.completedDrivingContractIds.includes(params.contractId)) {
      this.drivingStats.completedDrivingContractIds.push(params.contractId);
    }

    const mastery = this.getDrivingMasterySummary();
    const finalCash = roundCurrency(params.rewardCash * (1 + mastery.contractPayBonusPct));
    if (finalCash > 0) {
      this.applyCashChange('progression_reward', finalCash, `Driving Contract: ${params.title}`);
    }
    if (params.rewardReputation > 0) {
      this.company.reputation = applyConductReputationDelta(
        this.company.reputation,
        params.rewardReputation,
        'driving_contract'
      );
    }
    if (params.characterTrustId && params.characterTrustDelta) {
      const rel = this.storyState.relationships[params.characterTrustId];
      if (rel) {
        rel.score = Math.max(-100, Math.min(100, rel.score + params.characterTrustDelta));
        rel.rememberedNotes.unshift(`Day ${today}: Completed "${params.title}" personally.`);
        if (rel.rememberedNotes.length > 8) rel.rememberedNotes.length = 8;
      }
    }
    this.pushNotification(
      'progression',
      `Driving Contract Completed: ${params.title} (+US$${finalCash}, +${params.rewardReputation} Rep)!`
    );
    return true;
  }

  public recordDiscoveredDistrict(districtId: string): boolean {
    if (!this.drivingStats.discoveredDistrictIds) {
      this.drivingStats.discoveredDistrictIds = ['cbd'];
    }
    if (this.drivingStats.discoveredDistrictIds.includes(districtId)) return false;
    this.drivingStats.discoveredDistrictIds.push(districtId);
    this.company.reputation = applyConductReputationDelta(
      this.company.reputation,
      0.5,
      'driving_contract'
    );
    const d = getDistrictById(districtId as MetropolitanDistrictId);
    const label = d ? d.name : districtId;
    this.pushNotification(
      'progression',
      `New Harare District Scouted: ${label} (${this.drivingStats.discoveredDistrictIds.length}/16 explored, +0.5 Rep)!`
    );
    return true;
  }

  public getDiscoveredDistrictIds(): readonly string[] {
    return this.drivingStats.discoveredDistrictIds ?? ['cbd'];
  }

  private pushNotification(
    category: SimNotification['category'],
    message: string
  ): void {
    this.notifications = [
      this.makeNotification(category, message),
      ...this.notifications,
    ].slice(0, 14);
  }
}
