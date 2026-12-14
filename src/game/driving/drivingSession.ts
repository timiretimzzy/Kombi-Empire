import type { RouteDefinition } from '../routes/harareRoutes';
import { getRouteById } from '../routes/harareRoutes';
import type { FleetVehicle } from '../vehicles/types';
import {
  computeHarareNavRoute,
  findNearbyHararePoi,
  getCentralRankSpawnPose,
  getDestinationPoiForRoute,
  getDistrictSpawnPose,
  HARARE_OPEN_WORLD,
  type HarareNavRoute,
  type HarareWorldPoi,
} from '../world/harareOpenWorldMap';
import { getDistrictById, type MetropolitanDistrictId } from '../world/metropolitanHarare';
import type { OnboardingStepId } from '../simulation/onboardingGuide';
import type { ActiveMissionNavGuidance, MissionDrivingEvent } from '../missions/types';
import type { DrivingMasteryLevels } from './drivingMastery';
import {
  computeTurnByTurnGuidance,
  formatNavDistance,
  type TurnByTurnGuidance,
} from './navigationGuidance';
import {
  HarareOpenWorldTrafficAI,
  type TrafficPedestrianHazard,
} from './openWorldTraffic';
import {
  classifyVehicleLanePosition,
  type VehicleLaneClassification,
} from '../world/harareLaneGeometry';
import {
  evaluateJunctionSignal,
  getJunctionDescriptor,
  type JunctionSignalState,
} from './harareJunctionControl';
import { sampleHarareRoadSurface } from '../world/harareOpenWorldMap';
import {
  createInitialSpeedEnforcementState,
  observeSpeedEnforcement,
  type SpeedEnforcementDecision,
  type SpeedEnforcementSource,
  type SpeedEnforcementState,
} from './speedEnforcement';
import type { WorldActivityProfile } from './worldActivityTypes';
import {
  createInitialDrivingState,
  DEFAULT_DRIVING_ASSIST_SETTINGS,
  recoverVehicleToNearestRoad,
  sanitizeDrivingAssistSettings,
  stepVehiclePhysics,
  type DrivingAssistSettings,
  type DrivingControlInput,
  type DrivingPhysicsState,
} from './vehiclePhysics';

/**
 * Pure-TS Single-Source-of-Truth Driving ↔ Business Simulation Session (`KE-BETA1`)
 * ----------------------------------------------------------------------------------
 * Connects physical 1:1 Harare kombi driving directly to the exact `FleetVehicle`,
 * `FinancialLedger`, compliance state, 16-district exploration tracker, Driving Mastery
 * skills, live Dijkstra GPS turn-by-turn routing, and 7 genuinely distinct Harare driving
 * contracts with real rules, constraints, story hooks & anti-farming cooldowns.
 *
 * ZERO Three.js / DOM imports — 100% deterministic & Vitest-testable!
 */

export type DrivingContractKind =
  | 'route_recon'
  | 'commuter_express'
  | 'charter_vip'
  | 'emergency_cover'
  | 'hustler_shuttle'
  | 'story_parts_run'
  | 'test_drive';

export interface DrivingContractConstraints {
  /** Must arrive with zero collisions & zero pothole slams */
  zeroDamageRequired?: boolean;
  /** Must not exceed this speed (km/h) during the contract (e.g. limp-home recovery) */
  maxSpeedKmh?: number;
  /** Must carry at least N real passengers onboard upon arrival */
  minPassengersOnboard?: number;
  /** Optional real-time driving budget in seconds (e.g. clinic shift or corridor duel) */
  timeLimitSeconds?: number;
  /** Optional minimum vehicle condition required to start/complete cleanly */
  minConditionPct?: number;
  /** Optional campaign story flag that unlocked this exclusive contract */
  unlockedByFlagLabel?: string;
  /** Optional story character who gains trust on completion */
  characterTrustId?: 'tee_moyo' | 'mai_rudo' | 'tariro' | 'big_sam';
  characterTrustDelta?: number;
}

export interface ActiveDrivingContract {
  id: string;
  kind: DrivingContractKind;
  title: string;
  description: string;
  ruleSummary: string;
  targetPoiId: string;
  targetName: string;
  rewardCash: number;
  rewardReputation: number;
  constraints?: DrivingContractConstraints;
  completed: boolean;
  failedReason?: string | null;
  failedRecoveryHint?: string | null;
  onCooldownToday?: boolean;
  /** Live counters tracked during this contract attempt */
  contractCollisions: number;
  contractPotholes: number;
  contractMaxSpeedSeenKmh: number;
  elapsedSeconds: number;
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

export interface DrivingPromptAction {
  kind: 'board_passengers' | 'alight_passengers' | 'wrong_stop' | 'refuel' | 'repair' | 'checkpoint';
  label: string;
  detail: string;
  poi: HarareWorldPoi;
  canExecute: boolean;
}

export interface DrivingAudioPulseEvents {
  gearChanged: boolean;
  potholeHit: boolean;
  collisionHit: boolean;
  wrongWayAlert: boolean;
  checkpointReached: boolean;
}

/** KE-LIFE1 result of an observed speeding caution/citation. */
export interface DrivingSpeedObservationResult {
  kind: 'caution' | 'citation';
  sourceId: string;
  offenceCount: number;
  fineUsd: number;
  message: string;
}

export interface DrivingSessionSummary {
  vehicleId: string;
  vehicleName: string;
  routeId: string | null;
  routeName: string;
  districtId: MetropolitanDistrictId;
  districtName: string;
  roadName: string;
  osmHighway: string;
  oneway: boolean;
  wrongWay: boolean;
  kmDrivenThisSession: number;
  passengersServedThisSession: number;
  faresCollectedThisSession: number;
  fuelSpentThisSession: number;
  repairSpentThisSession: number;
  finesIncurredThisSession: number;
  /** KE-LIFE1 deterministic enforcement counters (session-only telemetry). */
  speedingCautionsThisSession: number;
  speedingCitationsThisSession: number;
  navTargetName: string;
  navDistanceMeters: number;
  navRoadDistanceMeters: number;
  navNextRoadName: string | null;
  navBearingDeltaRad: number;
  guidance: TurnByTurnGuidance;
  activePassengerTrip: ActivePassengerTrip | null;
  assistSettings: DrivingAssistSettings;
  discoveredDistrictCount: number;
  mastery: DrivingMasteryLevels | null;
  nearbyPrompt: DrivingPromptAction | null;
  activeContract: ActiveDrivingContract | null;
  /** KE-GEO3: upcoming signalized junction within 85 m along current approach, if any. */
  aheadSignal: {
    aspect: 'red' | 'amber' | 'green';
    controlSource: 'osm_mapped_signal' | 'derived_signal_candidate';
    distanceMeters: number;
    timeRemainingSec: number;
  } | null;
  lastNotification: string | null;
}

/**
 * Narrow pure-TS bridge implemented by `SimulationEngine` so DrivingSession never
 * duplicates economy, fleet, passenger, mastery, or compliance state.
 */
export interface DrivingBusinessBridge {
  getVehicleById(vehicleId: string): FleetVehicle | undefined;
  getRouteFare(routeId: string): number;
  getCurrentDay?: () => number;
  getCompanyCash?: () => number;
  isRaining(): boolean;
  getCongestionFactor(): number;
  applyDrivingTelemetry(params: {
    vehicleId: string;
    distanceKmDelta: number;
    fuelLitersBurnedDelta: number;
    conditionDamageDelta: number;
    wasCleanStep?: boolean;
    wasWrongWay?: boolean;
  }): void;
  performDrivingPassengerExchange(params: {
    vehicleId: string;
    poiKind: 'rank_bay' | 'bus_stop';
    routeId: string | null;
    stopName: string;
    mode?: 'board' | 'alight' | 'exchange';
    destinationStopName?: string;
  }): {
    ok: boolean;
    boarded: number;
    alighted: number;
    fareEarned: number;
    message: string;
  };
  performDrivingRefuel(vehicleId: string): {
    ok: boolean;
    litersAdded: number;
    costUsd: number;
    message: string;
  };
  performDrivingRepair(vehicleId: string): {
    ok: boolean;
    conditionRestored: number;
    costUsd: number;
    message: string;
  };
  evaluateDrivingZrpCheckpoint(params: {
    vehicleId: string;
    speedKmh: number;
    speedLimitKmh: number;
    checkpointName: string;
    speedWarningOnly?: boolean;
    speedingOffenceCount?: number;
  }): {
    passed: boolean;
    fineUsd: number;
    reputationDelta: number;
    message: string;
  };
  completeDrivingContract(params: {
    contractId: string;
    title: string;
    rewardCash: number;
    rewardReputation: number;
    zeroDamage?: boolean;
    characterTrustId?: 'tee_moyo' | 'mai_rudo' | 'tariro' | 'big_sam';
    characterTrustDelta?: number;
  }): boolean;
  isDrivingContractOnCooldown?: (contractId: string) => boolean;
  getDrivingMasterySummary?: () => DrivingMasteryLevels;
  getActiveStoryFlags?: () => readonly string[];
  recordDiscoveredDistrict?: (districtId: string) => boolean;
  getDiscoveredDistrictIds?: () => readonly string[];
  markOnboardingStep?: (stepId: OnboardingStepId) => boolean;
  recordMissionDrivingEvent?: (event: MissionDrivingEvent) => void;
  getActiveMissionDestinationPoiId?: () => string | null;
  getActiveMissionNavGuidance?: () => ActiveMissionNavGuidance | null;
  setVehiclePlayerDriven(vehicleId: string | null): void;
}

export class HarareDrivingSession {
  public readonly vehicleId: string;
  public readonly physics: DrivingPhysicsState;
  public readonly traffic: HarareOpenWorldTrafficAI;
  public activeContract: ActiveDrivingContract | null = null;
  public activePassengerTrip: ActivePassengerTrip | null = null;
  public navRoute: HarareNavRoute = {
    reachable: false,
    distanceMeters: 0,
    points: [],
    segmentIds: [],
    roadNames: [],
  };
  public guidance: TurnByTurnGuidance = {
    maneuver: 'straight',
    icon: '↑',
    headline: 'Follow the amber GPS route',
    subline: '',
    distanceToTurnMeters: 0,
    totalRemainingMeters: 0,
    nextRoadName: null,
    offRoute: false,
    deviationMeters: 0,
    lookAheadBearingDeltaRad: 0,
  };

  /** One-shot audio triggers consumed per frame by main.ts for crisp game feel */
  public lastAudioPulses: DrivingAudioPulseEvents = {
    gearChanged: false,
    potholeHit: false,
    collisionHit: false,
    wrongWayAlert: false,
    checkpointReached: false,
  };

  private readonly bridge: DrivingBusinessBridge;
  private assistSettings: DrivingAssistSettings = { ...DEFAULT_DRIVING_ASSIST_SETTINGS };
  private kmDrivenThisSession = 0;
  private kmDrivenWithPassengers = 0;
  private passengersServedThisSession = 0;
  private faresCollectedThisSession = 0;
  private fuelSpentThisSession = 0;
  private repairSpentThisSession = 0;
  private finesIncurredThisSession = 0;
  private lastNotification: string | null = null;
  private checkpointCooldowns = new Map<string, number>();
  /** KE-LIFE1 enforcement state is session-only; persistent save data is untouched. */
  private sessionElapsedSeconds = 0;
  private speedEnforcement = createInitialSpeedEnforcementState();
  private pendingSpeedAlert = false;
  private isStepping = false;
  private legTargetMode: 'destination' | 'cbd_rank' = 'destination';
  private lastNavComputePos = { x: NaN, z: NaN };
  private lastNavTargetId = '';
  private lastNavDataVersion = -1;
  private offRouteRerouteCooldown = 0;
  private lastDistrictSeen: MetropolitanDistrictId | null = null;
  private wrongWayWarningCooldown = 0;
  private externalPedestrians: readonly TrafficPedestrianHazard[] = [];
  private prevGear: string = 'N';

  // Accumulators flushed cleanly to SimulationEngine
  private pendingKm = 0;
  private pendingCleanKm = 0;
  private pendingFuel = 0;
  private pendingDamage = 0;
  private pendingWrongWay = false;
  private syncTimer = 0;

  constructor(
    bridge: DrivingBusinessBridge,
    vehicleId: string,
    contract?: ActiveDrivingContract | null
  ) {
    const vehicle = bridge.getVehicleById(vehicleId);
    if (!vehicle) {
      throw new Error(`Cannot enter driving mode: vehicle "${vehicleId}" does not exist.`);
    }
    this.bridge = bridge;
    this.vehicleId = vehicleId;
    const spawn = getCentralRankSpawnPose();
    this.physics = createInitialDrivingState(spawn);
    this.traffic = new HarareOpenWorldTrafficAI(42);
    this.traffic.seedInitialTraffic(spawn.x, spawn.z);
    this.activeContract = contract ?? this.createDefaultContract(vehicle);
    this.bridge.setVehiclePlayerDriven(vehicleId);
    this.bridge.recordDiscoveredDistrict?.(this.physics.districtId);
    this.bridge.markOnboardingStep?.('enter_driving');
    this.bridge.recordMissionDrivingEvent?.({ kind: 'enter_driving' });
    this.lastDistrictSeen = this.physics.districtId;

    // If the kombi already has commuters onboard from Management Mode, assign their clear destination immediately!
    if (vehicle.passengersOnBoard > 0) {
      const originPoi =
        HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank') ?? HARARE_OPEN_WORLD.pois[0];
      const destPoi = getDestinationPoiForRoute(vehicle.assignedRouteId);
      const effectiveRouteId = vehicle.assignedRouteId ?? 'mbare-cbd';
      const farePerPax = this.bridge.getRouteFare(effectiveRouteId);
      this.activePassengerTrip = {
        originPoiId: originPoi.id,
        originName: originPoi.name,
        destinationPoiId: destPoi.id,
        destinationName: destPoi.name,
        routeId: effectiveRouteId,
        passengerCount: vehicle.passengersOnBoard,
        farePerPassenger: farePerPax,
        estimatedFareUsd: Number((vehicle.passengersOnBoard * farePerPax).toFixed(2)),
      };
      this.bridge.markOnboardingStep?.('board_passengers');
      this.bridge.recordMissionDrivingEvent?.({
        kind: 'board_passengers',
        count: vehicle.passengersOnBoard,
        stopPoiId: originPoi.id,
      });
      this.lastNotification = `${vehicle.passengersOnBoard} passengers onboard for ${destPoi.name}. Follow the amber GPS route.`;
    } else {
      this.lastNotification = `${vehicle.name} ready on ${this.physics.roadName}. Board commuters at Harare Central Rank.`;
    }
    this.recomputeNavRoute(true);
  }

  public setDrivingAssist(settings: Partial<DrivingAssistSettings>): DrivingAssistSettings {
    this.assistSettings = sanitizeDrivingAssistSettings({
      ...this.assistSettings,
      ...settings,
    });
    return { ...this.assistSettings };
  }

  public getDrivingAssist(): DrivingAssistSettings {
    return { ...this.assistSettings };
  }

  private resolveDestinationPoiForPickup(
    pickupPoi: HarareWorldPoi,
    vehicle: FleetVehicle
  ): HarareWorldPoi {
    if (pickupPoi.kind === 'rank_bay') {
      const candidate = getDestinationPoiForRoute(vehicle.assignedRouteId ?? pickupPoi.routeId ?? 'mbare-cbd');
      if (candidate.id !== pickupPoi.id) return candidate;
      return (
        HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop') ??
        HARARE_OPEN_WORLD.pois.find((p) => p.kind === 'bus_stop' && p.id !== pickupPoi.id) ??
        HARARE_OPEN_WORLD.pois[0]
      );
    }
    // Commuters boarding at any suburban terminus travel back into Harare Central Rank (CBD)
    const cbdRank = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank');
    if (cbdRank && cbdRank.id !== pickupPoi.id) return cbdRank;
    return (
      HARARE_OPEN_WORLD.pois.find((p) => p.kind === 'rank_bay' && p.id !== pickupPoi.id) ??
      HARARE_OPEN_WORLD.pois[0]
    );
  }

  private createDefaultContract(vehicle: FleetVehicle): ActiveDrivingContract {
    const dest = getDestinationPoiForRoute(vehicle.assignedRouteId);
    return {
      id: `drv_recon_${dest.districtId}`,
      kind: 'commuter_express',
      title: `Passenger Service: ${dest.name}`,
      description: `Board commuters at Harare Central Rank and deliver them safely to ${dest.name}.`,
      ruleSummary: `Drop off commuters at ${dest.name}`,
      targetPoiId: dest.id,
      targetName: dest.name,
      rewardCash: 95,
      rewardReputation: 2,
      completed: false,
      failedReason: null,
      failedRecoveryHint: null,
      contractCollisions: 0,
      contractPotholes: 0,
      contractMaxSpeedSeenKmh: 0,
      elapsedSeconds: 0,
    };
  }

  /**
   * Returns genuinely varied, mechanically constrained Harare driving contracts
   * including story-choice-unlocked runs, emergency recovery jobs & anti-farming cooldowns.
   */
  public getAvailableMissions(): ActiveDrivingContract[] {
    const veh = this.getVehicle();
    const assignedDest = getDestinationPoiForRoute(veh.assignedRouteId);
    const cash = this.bridge.getCompanyCash?.() ?? 2000;
    const flags = this.bridge.getActiveStoryFlags?.() ?? [];
    const hasFlag = (f: string) => flags.includes(f);
    const isCd = (id: string) => Boolean(this.bridge.isDrivingContractOnCooldown?.(id));

    const makeContract = (
      base: Omit<
        ActiveDrivingContract,
        'completed' | 'failedReason' | 'failedRecoveryHint' | 'onCooldownToday' | 'contractCollisions' | 'contractPotholes' | 'contractMaxSpeedSeenKmh' | 'elapsedSeconds'
      >
    ): ActiveDrivingContract => ({
      ...base,
      completed: false,
      failedReason: null,
      failedRecoveryHint: null,
      onCooldownToday: isCd(base.id),
      contractCollisions: 0,
      contractPotholes: 0,
      contractMaxSpeedSeenKmh: 0,
      elapsedSeconds: 0,
    });

    const list: ActiveDrivingContract[] = [
      makeContract({
        id: `drv_recon_${assignedDest.districtId}`,
        kind: 'commuter_express',
        title: `Passenger Service: ${assignedDest.name}`,
        description: `Board commuters at Harare Central Rank and deliver them safely to ${assignedDest.name}.`,
        ruleSummary: `Drop off at ${assignedDest.name}`,
        targetPoiId: assignedDest.id,
        targetName: assignedDest.name,
        rewardCash: 95,
        rewardReputation: 2,
      }),
      makeContract({
        id: 'drv_express_mbare',
        kind: 'commuter_express',
        title: 'Peak Commuter Express: Mbare Musika',
        description: 'Board at least 8 commuters at Central Rank and deliver them safely down Simon Mazorodze Rd.',
        ruleSummary: 'Requires 8+ Pax Onboard · Clean Service',
        targetPoiId: 'poi_mbare_stop',
        targetName: 'Mbare Musika Terminus',
        rewardCash: 115,
        rewardReputation: 2,
        constraints: {
          minPassengersOnboard: 8,
          characterTrustId: 'mai_rudo',
          characterTrustDelta: 6,
        },
      }),
      makeContract({
        id: 'drv_story_tee_parts',
        kind: 'story_parts_run',
        title: "Tee's Urgent Spares Run: Southerton Garage",
        description: 'Deliver a replacement 3L diesel gasket set to Southerton Heavy Diesel Workshop without exceeding 65 km/h.',
        ruleSummary: 'Max 65 km/h · +10 Tee Moyo Trust',
        targetPoiId: 'poi_workshop_southerton',
        targetName: 'Southerton Heavy Diesel Workshop',
        rewardCash: 135,
        rewardReputation: 2,
        constraints: {
          maxSpeedKmh: 65,
          characterTrustId: 'tee_moyo',
          characterTrustDelta: 10,
        },
      }),
      makeContract({
        id: 'drv_charter_borrowdale',
        kind: 'charter_vip',
        title: "Zero-Damage VIP Charter: Borrowdale Sam Levy's",
        description: 'Executive clients demand a glass-smooth northern run — zero collisions & zero pothole impacts!',
        ruleSummary: 'STRICT: 0 Collisions · 0 Potholes',
        targetPoiId: 'poi_borrowdale_stop',
        targetName: "Borrowdale Sam Levy's Stop",
        rewardCash: 215,
        rewardReputation: 3,
        constraints: {
          zeroDamageRequired: true,
        },
      }),
      makeContract({
        id: 'drv_recon_glenview',
        kind: 'route_recon',
        title: 'Clinic Commuter Survey: Glen View Area 8',
        description: 'Tariro asked you to check the High Glen Rd surface and queue conditions personally.',
        ruleSummary: '16 km West Corridor · +8 Tariro Trust',
        targetPoiId: 'poi_glen_view_stop',
        targetName: 'Glen View Area 8 Terminus',
        rewardCash: 145,
        rewardReputation: 2,
        constraints: {
          characterTrustId: 'tariro',
          characterTrustDelta: 8,
        },
      }),
      makeContract({
        id: 'drv_express_chitungwiza',
        kind: 'commuter_express',
        title: 'Seke Highway Express: Chitungwiza Makoni',
        description: 'Drive the 22 km Seke Highway corridor all the way to Chitungwiza Makoni Rank.',
        ruleSummary: '22 km Highway · +4 Rep · +8 Big Sam',
        targetPoiId: 'poi_chitungwiza_stop',
        targetName: 'Chitungwiza Makoni Rank',
        rewardCash: 275,
        rewardReputation: 4,
        constraints: {
          characterTrustId: 'big_sam',
          characterTrustDelta: 8,
        },
      }),
    ];

    // Story-Consequence-Unlocked Contracts (KE-BETA2: Management choices create unique driving jobs!)
    if (hasFlag('ch1_tariro_clinic_pledge')) {
      list.unshift(
        makeContract({
          id: 'drv_story_tariro_clinic',
          kind: 'commuter_express',
          title: 'Tariro’s 05:30 Clinic Express',
          description: 'Deliver Harare night-shift nurses to Mbare safely within a 4-minute driving window.',
          ruleSummary: 'Opened by your clinic pledge · 4-minute run · +10 Tariro trust',
          targetPoiId: 'poi_mbare_stop',
          targetName: 'Mbare Musika Terminus',
          rewardCash: 140,
          rewardReputation: 3,
          constraints: {
            timeLimitSeconds: 240,
            unlockedByFlagLabel: 'Your clinic pledge',
            characterTrustId: 'tariro',
            characterTrustDelta: 10,
          },
        })
      );
    }

    if (hasFlag('ch3_charter_signed')) {
      list.unshift(
        makeContract({
          id: 'drv_story_hcoa_escort',
          kind: 'charter_vip',
          title: 'HCOA Delegate Transfer',
          description: 'Chairman Gondo requests a spotless, smooth transfer to Avondale for visiting association elders.',
          ruleSummary: 'Opened by your association charter · No damage · Under 70 km/h',
          targetPoiId: 'poi_avondale_stop',
          targetName: 'Avondale Plaza Stop',
          rewardCash: 190,
          rewardReputation: 3,
          constraints: {
            zeroDamageRequired: true,
            maxSpeedKmh: 70,
            unlockedByFlagLabel: 'Your HCOA charter',
          },
        })
      );
    }

    if (hasFlag('ch3_independent_operator')) {
      list.unshift(
        makeContract({
          id: 'drv_story_kuda_duel',
          kind: 'commuter_express',
          title: 'Kuda’s Highfield Turnaround Duel',
          description: 'Beat Kuda Chari’s independent pace to Highfield Machipisa within 260s without reckless wrecks.',
          ruleSummary: 'Opened by your independent path · 260-second run · +4 standing',
          targetPoiId: 'poi_highfield_stop',
          targetName: 'Highfield Machipisa Rank',
          rewardCash: 210,
          rewardReputation: 4,
          constraints: {
            timeLimitSeconds: 260,
            unlockedByFlagLabel: 'Your independent path',
          },
        })
      );
    }

    if (hasFlag('ch4_gold_safety')) {
      list.unshift(
        makeContract({
          id: 'drv_story_makoni_audit',
          kind: 'charter_vip',
          title: 'VID Gold Safety Showcase',
          description: 'Inspector Makoni rides along to Southerton — keep vehicle 75%+ condition with zero impacts.',
          ruleSummary: 'Opened by your VID gold rating · No damage · 75%+ condition',
          targetPoiId: 'poi_workshop_southerton',
          targetName: 'Southerton Heavy Diesel Workshop',
          rewardCash: 230,
          rewardReputation: 4,
          constraints: {
            zeroDamageRequired: true,
            minConditionPct: 75,
            unlockedByFlagLabel: 'Your VID gold rating',
          },
        })
      );
    }

    if (hasFlag('ch6_chipo_credit_union') || hasFlag('ch6_seke_relief_charter')) {
      list.unshift(
        makeContract({
          id: 'drv_story_seke_relief',
          kind: 'commuter_express',
          title: 'Seke Peak Commuter Relief',
          description: 'Carry 10+ peak commuters down Seke Road to Chitungwiza Makoni Rank safely.',
          ruleSummary: 'Opened by your Seke relief charter · 10+ passengers · +8 Big Sam trust',
          targetPoiId: 'poi_chitungwiza_stop',
          targetName: 'Chitungwiza Makoni Rank',
          rewardCash: 260,
          rewardReputation: 3,
          constraints: {
            minPassengersOnboard: 10,
            unlockedByFlagLabel: 'Your Seke relief charter',
            characterTrustId: 'big_sam',
            characterTrustDelta: 8,
          },
        })
      );
    }

    if (hasFlag('ch10_relief_hero') || hasFlag('ch10_rationed_pool')) {
      list.unshift(
        makeContract({
          id: 'drv_story_diesel_convoy',
          kind: 'story_parts_run',
          title: 'Southerton Diesel Relief Convoy',
          description: 'Escort emergency diesel drums safely to Southerton Heavy Diesel Workshop without exceeding 65 km/h.',
          ruleSummary: 'Opened during the fuel crunch · Under 65 km/h · No damage · +10 Tee trust',
          targetPoiId: 'poi_workshop_southerton',
          targetName: 'Southerton Heavy Diesel Workshop',
          rewardCash: 290,
          rewardReputation: 4,
          constraints: {
            maxSpeedKmh: 65,
            zeroDamageRequired: true,
            unlockedByFlagLabel: 'Your fuel-crunch record',
            characterTrustId: 'tee_moyo',
            characterTrustDelta: 10,
          },
        })
      );
    }

    if (hasFlag('ch11_modern_pioneer')) {
      list.unshift(
        makeContract({
          id: 'drv_story_tapcard_tour',
          kind: 'charter_vip',
          title: 'Ministry Tap-Card Inspection Tour',
          description: 'Showcase your hybrid cashless kombi to Ministry observers on a glass-smooth run to Borrowdale.',
          ruleSummary: 'Opened by your tap-card pilot · No damage · 80%+ condition',
          targetPoiId: 'poi_borrowdale_stop',
          targetName: "Borrowdale Sam Levy's Stop",
          rewardCash: 320,
          rewardReputation: 4,
          constraints: {
            zeroDamageRequired: true,
            minConditionPct: 80,
            unlockedByFlagLabel: 'Your tap-card pilot',
          },
        })
      );
    }

    // Operational Emergency: Limp-Home Breakdown Recovery when vehicle condition < 55%!
    if (veh.condition < 55) {
      list.unshift(
        makeContract({
          id: 'drv_emergency_limp_recovery',
          kind: 'emergency_cover',
          title: 'Emergency Limp-Home Recovery: Southerton Bay',
          description: `Your ${veh.name} is worn (${Math.round(veh.condition)}% cond). Limp carefully below 45 km/h to Tee's workshop to save towing fees.`,
          ruleSummary: 'EMERGENCY · Max 45 km/h · +US$110 Tow Rebate',
          targetPoiId: 'poi_workshop_southerton',
          targetName: 'Southerton Heavy Diesel Workshop',
          rewardCash: 110,
          rewardReputation: 1,
          constraints: {
            maxSpeedKmh: 45,
            characterTrustId: 'tee_moyo',
            characterTrustDelta: 6,
          },
        })
      );
    }

    // Anti-softlock honest sweat-equity contract when company cash is tight (< $900)!
    if (cash < 900) {
      list.unshift(
        makeContract({
          id: 'drv_hustler_avondale_shuttle',
          kind: 'hustler_shuttle',
          title: 'Private Shuttle: Avondale Plaza',
          description: 'Quick private passenger run up King George Road to bring in steady cash.',
          ruleSummary: 'Private Shuttle · 4.8 km · Daily',
          targetPoiId: 'poi_avondale_stop',
          targetName: 'Avondale Plaza Stop',
          rewardCash: 90,
          rewardReputation: 1,
        })
      );
    }

    return list;
  }

  public retryActiveContract(): boolean {
    if (!this.activeContract) return false;
    if (this.bridge.isDrivingContractOnCooldown?.(this.activeContract.id)) {
      this.lastNotification = `"${this.activeContract.title}" already completed today — pick another run in MAP.`;
      return false;
    }
    this.activeContract = {
      ...this.activeContract,
      completed: false,
      failedReason: null,
      failedRecoveryHint: null,
      contractCollisions: 0,
      contractPotholes: 0,
      contractMaxSpeedSeenKmh: 0,
      elapsedSeconds: 0,
    };
    this.recomputeNavRoute(true);
    this.lastNotification = `Retrying contract: ${this.activeContract.title} (${this.activeContract.ruleSummary})`;
    return true;
  }

  public selectMission(missionId: string): boolean {
    const match = this.getAvailableMissions().find((m) => m.id === missionId);
    if (!match) return false;
    if (match.onCooldownToday) {
      this.lastNotification = `"${match.title}" already completed today — pick another corridor or wait until tomorrow!`;
      return false;
    }
    this.activeContract = { ...match };
    this.recomputeNavRoute(true);
    this.lastNotification = `Route set: ${match.title} (${match.ruleSummary})`;
    return true;
  }

  /**
   * Relocates the player's kombi cleanly onto a legal left-hand lane in any of the 16 Harare districts.
   */
  public jumpToDistrict(districtId: MetropolitanDistrictId): void {
    const pose = getDistrictSpawnPose(districtId);
    this.physics.x = pose.x;
    this.physics.z = pose.z;
    this.physics.headingRad = pose.headingRad;
    this.physics.vx = 0;
    this.physics.vz = 0;
    this.physics.speedMs = 0;
    this.physics.speedKmh = 0;
    this.physics.forwardSpeedMs = 0;
    this.physics.lateralSpeedMs = 0;
    this.physics.steerAngleRad = 0;
    this.physics.districtId = districtId;
    this.traffic.seedInitialTraffic(pose.x, pose.z);
    this.bridge.recordDiscoveredDistrict?.(districtId);
    this.lastDistrictSeen = districtId;
    this.recomputeNavRoute(true);
    const d = getDistrictById(districtId);
    this.lastNotification = `Dispatched to ${d ? d.name : districtId} (${this.physics.roadName}).`;
  }

  public dispose(): void {
    this.flushTelemetryToEngine();
    this.bridge.setVehiclePlayerDriven(null);
  }

  public getVehicle(): FleetVehicle {
    const v = this.bridge.getVehicleById(this.vehicleId);
    if (!v) {
      throw new Error(`Driven vehicle ${this.vehicleId} no longer exists.`);
    }
    return v;
  }

  public recomputeNavRoute(force = false): void {
    const target = this.getNavigationTarget();
    const moved = Math.hypot(
      this.physics.x - this.lastNavComputePos.x,
      this.physics.z - this.lastNavComputePos.z
    );
    const shouldRecompute =
      force ||
      target.id !== this.lastNavTargetId ||
      HARARE_OPEN_WORLD.dataVersion !== this.lastNavDataVersion ||
      !Number.isFinite(moved) ||
      moved >= 80;

    if (shouldRecompute) {
      this.navRoute = computeHarareNavRoute(
        this.physics.x,
        this.physics.z,
        target.x,
        target.z
      );
      this.lastNavComputePos = { x: this.physics.x, z: this.physics.z };
      this.lastNavTargetId = target.id;
      this.lastNavDataVersion = HARARE_OPEN_WORLD.dataVersion;
    }

    this.guidance = computeTurnByTurnGuidance({
      route: this.navRoute,
      x: this.physics.x,
      z: this.physics.z,
      headingRad: this.physics.headingRad,
      destinationName: target.name,
      destinationX: target.x,
      destinationZ: target.z,
      arrivalRadiusMeters: target.radiusMeters + 10,
    });
  }

  /**
   * KE-LIFE1: explicit, deterministic observation seam for visible mobile ZRP
   * patrols. Lane B/F call this only when a patrol is actually present; the
   * session never fines a speeding player automatically on every frame.
   */
  public observeMobilePatrolSpeeding(params: {
    sourceId?: string;
    sourceName?: string;
    activity?: Pick<WorldActivityProfile, 'enforcementPresence'>;
  } = {}): DrivingSpeedObservationResult | null {
    const source: SpeedEnforcementSource = {
      id: params.sourceId ?? `mobile_zrp_${this.physics.districtId}`,
      name: params.sourceName ?? `ZRP patrol (${this.physics.roadName || 'Harare road'})`,
      kind: 'mobile_patrol',
    };
    const decision = this.observeSpeedEnforcementSource(source, params.activity);
    return decision ? this.applySpeedEnforcementDecision(decision, source) : null;
  }

  /** Read-only session enforcement counters for HUD/tests; never serialised. */
  public getSpeedEnforcementStatus(): Readonly<SpeedEnforcementState> {
    return { ...this.speedEnforcement };
  }

  private getEnforcementSpeedKmh(): number {
    return this.physics.wrongWay
      ? this.physics.speedLimitKmh + 30
      : this.physics.speedKmh;
  }

  private observeSpeedEnforcementSource(
    source: SpeedEnforcementSource,
    activity?: Pick<WorldActivityProfile, 'enforcementPresence'>
  ): SpeedEnforcementDecision | null {
    return observeSpeedEnforcement({
      state: this.speedEnforcement,
      source,
      speedKmh: this.getEnforcementSpeedKmh(),
      speedLimitKmh: this.physics.speedLimitKmh,
      elapsedSeconds: this.sessionElapsedSeconds,
      activity,
    });
  }

  private applySpeedEnforcementDecision(
    decision: SpeedEnforcementDecision,
    source: SpeedEnforcementSource
  ): DrivingSpeedObservationResult {
    const res = this.bridge.evaluateDrivingZrpCheckpoint({
      vehicleId: this.vehicleId,
      speedKmh: this.getEnforcementSpeedKmh(),
      speedLimitKmh: this.physics.speedLimitKmh,
      checkpointName: source.name,
      speedWarningOnly: decision.kind === 'caution',
      speedingOffenceCount: decision.kind === 'citation' ? decision.offenceCount : 0,
    });
    if (res.fineUsd > 0) {
      this.finesIncurredThisSession += res.fineUsd;
    }
    if (decision.kind === 'citation') {
      this.bridge.recordMissionDrivingEvent?.({ kind: 'speeding_citation' });
    }
    const message = res.fineUsd > 0
      ? `${decision.message} ${res.message}`
      : decision.message;
    this.lastNotification = message;
    // Existing alert pulse is reused so the current audio director already
    // signals an alert without touching out-of-lane main.ts/audio files.
    // KE-SOUND1 remains suspended; no new sound asset or system is introduced.
    // Observations made during step() must be deferred; observations made by
    // a caller after step() pulse immediately and must not repeat next frame.
    // Integration contract: call this after step() (as main.ts consumes pulses)
    // or from inside step(); calling before step() would be reset with the
    // other per-frame pulses and is intentionally unsupported.
    if (this.isStepping) {
      this.pendingSpeedAlert = true;
    } else {
      this.lastAudioPulses.wrongWayAlert = true;
    }
    return {
      kind: decision.kind,
      sourceId: decision.sourceId,
      offenceCount: decision.offenceCount,
      fineUsd: res.fineUsd,
      message,
    };
  }

  private evaluateFixedZrpCheckpoint(poi: HarareWorldPoi): void {
    const source: SpeedEnforcementSource = {
      id: poi.id,
      name: poi.name,
      kind: 'fixed_zrp',
    };
    this.checkpointCooldowns.set(poi.id, 45);
    this.lastAudioPulses.checkpointReached = true;

    const decision = this.observeSpeedEnforcementSource(source);
    if (decision) {
      this.applySpeedEnforcementDecision(decision, source);
      return;
    }

    // No new observed offence: still evaluate compliance at the physical post.
    // `speedWarningOnly` also suppresses duplicate citations when another
    // enforcement source recently triggered the shared observer cooldown.
    const res = this.bridge.evaluateDrivingZrpCheckpoint({
      vehicleId: this.vehicleId,
      speedKmh: this.getEnforcementSpeedKmh(),
      speedLimitKmh: this.physics.speedLimitKmh,
      checkpointName: poi.name,
      speedWarningOnly: true,
      speedingOffenceCount: 0,
    });
    if (res.fineUsd > 0) {
      this.finesIncurredThisSession += res.fineUsd;
    }
    this.lastNotification = res.message;
  }

  public step(input: DrivingControlInput, dtSeconds: number): void {
    const vehicle = this.getVehicle();
    const dt = Math.max(0.001, Math.min(0.05, dtSeconds));
    this.isStepping = true;
    this.sessionElapsedSeconds += dt;

    // Reset per-frame audio pulse events
    this.lastAudioPulses.gearChanged = false;
    this.lastAudioPulses.potholeHit = false;
    this.lastAudioPulses.collisionHit = false;
    this.lastAudioPulses.wrongWayAlert = this.pendingSpeedAlert;
    this.pendingSpeedAlert = false;
    this.lastAudioPulses.checkpointReached = false;

    for (const [id, cd] of this.checkpointCooldowns.entries()) {
      const next = cd - dt;
      if (next <= 0) this.checkpointCooldowns.delete(id);
      else this.checkpointCooldowns.set(id, next);
    }
    if (this.wrongWayWarningCooldown > 0) {
      this.wrongWayWarningCooldown = Math.max(0, this.wrongWayWarningCooldown - dt);
    }
    if (this.offRouteRerouteCooldown > 0) {
      this.offRouteRerouteCooldown = Math.max(0, this.offRouteRerouteCooldown - dt);
    }

    this.traffic.update(
      dt,
      this.physics.x,
      this.physics.z,
      this.bridge.getCongestionFactor(),
      undefined,
      {
        playerHeadingRad: this.physics.headingRad,
        pedestrians: this.externalPedestrians,
      }
    );
    const obstacles = this.traffic.getNearbyObstacles(this.physics.x, this.physics.z, 75);

    stepVehiclePhysics(
      this.physics,
      input,
      {
        archetypeId: vehicle.archetypeId,
        conditionPct: vehicle.condition,
        fuelLiters: vehicle.fuelLevelLitres,
        passengersOnBoard: vehicle.passengersOnBoard,
        isRaining: this.bridge.isRaining(),
        obstacles,
        assist: this.assistSettings,
      },
      dt
    );

    if (this.physics.gear !== this.prevGear) {
      if (this.prevGear !== 'N' && this.physics.gear !== 'N') {
        this.lastAudioPulses.gearChanged = true;
      }
      this.prevGear = this.physics.gear;
    }

    // Track 16-district exploration
    if (this.physics.districtId !== this.lastDistrictSeen) {
      this.lastDistrictSeen = this.physics.districtId;
      const newlyDiscovered = this.bridge.recordDiscoveredDistrict?.(this.physics.districtId);
      const distInfo = getDistrictById(this.physics.districtId);
      if (newlyDiscovered && distInfo) {
        this.lastNotification = `Discovered ${distInfo.name}! (+0.5 Reputation)`;
      } else if (distInfo) {
        this.lastNotification = `Entering ${distInfo.name} (${this.physics.roadName}).`;
      }
    }

    // One-way street enforcement warning
    if (this.physics.wrongWay && this.wrongWayWarningCooldown <= 0) {
      this.wrongWayWarningCooldown = 6;
      this.pendingWrongWay = true;
      this.lastAudioPulses.wrongWayAlert = true;
      this.lastNotification = `WRONG WAY on one-way ${this.physics.roadName}! Turn around to avoid ZRP citation.`;
    }

    // Accumulate real 1:1 telemetry & mastery deltas
    const cleanStep =
      this.physics.potholeHitsDelta === 0 &&
      this.physics.collisionImpactsDelta === 0 &&
      !this.physics.wrongWay &&
      this.physics.speedKmh <= this.physics.speedLimitKmh + 8;

    this.kmDrivenThisSession += this.physics.distanceKmDelta;
    if (this.activePassengerTrip) {
      this.kmDrivenWithPassengers += this.physics.distanceKmDelta;
      if (this.kmDrivenWithPassengers >= 0.12) {
        this.bridge.markOnboardingStep?.('follow_gps');
      }
    }
    this.pendingKm += this.physics.distanceKmDelta;
    if (cleanStep) {
      this.pendingCleanKm += this.physics.distanceKmDelta;
    }
    this.pendingFuel += this.physics.fuelLitersBurnedDelta;
    this.pendingDamage += this.physics.conditionDamageDelta;

    if (this.physics.potholeHitsDelta > 0) {
      this.lastAudioPulses.potholeHit = true;
      if (this.activeContract && !this.activeContract.completed) {
        this.activeContract.contractPotholes += this.physics.potholeHitsDelta;
      }
      this.bridge.recordMissionDrivingEvent?.({ kind: 'pothole' });
      this.lastNotification = `Hit Harare pothole on ${this.physics.roadName}! Suspension wear logged.`;
    } else if (this.physics.collisionImpactsDelta > 0) {
      this.lastAudioPulses.collisionHit = true;
      if (this.activeContract && !this.activeContract.completed) {
        this.activeContract.contractCollisions += this.physics.collisionImpactsDelta;
      }
      this.bridge.recordMissionDrivingEvent?.({ kind: 'collision' });
      this.lastNotification = `Collision impact! Vehicle condition reduced — visit a workshop to repair.`;
    }

    this.bridge.recordMissionDrivingEvent?.({
      kind: 'driving_step',
      dtSec: dt,
      speedKmh: this.physics.speedKmh,
      vehicleConditionPct: (vehicle.condition / Math.max(1, vehicle.maxCondition)) * 100,
    });

    const activeMissionPoiId = this.bridge.getActiveMissionDestinationPoiId?.();
    if (activeMissionPoiId && this.physics.speedKmh < 16) {
      const mPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === activeMissionPoiId);
      if (mPoi && Math.hypot(this.physics.x - mPoi.x, this.physics.z - mPoi.z) <= mPoi.radiusMeters + 8) {
        this.bridge.recordMissionDrivingEvent?.({
          kind: 'reach_poi',
          poiId: activeMissionPoiId,
          passengersOnBoard: vehicle.passengersOnBoard,
        });
      }
    }

    // Evaluate live contract constraints (Zero-Damage VIP, Max-Speed, Time-Budget, Condition)
    if (this.activeContract && !this.activeContract.completed && !this.activeContract.failedReason) {
      this.activeContract.elapsedSeconds += dt;
      this.activeContract.contractMaxSpeedSeenKmh = Math.max(
        this.activeContract.contractMaxSpeedSeenKmh,
        this.physics.speedKmh
      );
      const c = this.activeContract.constraints;
      if (c?.zeroDamageRequired && (this.activeContract.contractCollisions > 0 || this.activeContract.contractPotholes > 0)) {
        this.activeContract.failedReason = 'VIP charter voided: collision or pothole slam recorded.';
        this.activeContract.failedRecoveryHint = 'No cash fine — click Retry to restart cleanly or switch runs in MAP.';
        this.lastNotification = `Contract Failed: ${this.activeContract.failedReason}`;
      } else if (c?.maxSpeedKmh && this.physics.speedKmh > c.maxSpeedKmh + 8) {
        this.activeContract.failedReason = `Exceeded ${c.maxSpeedKmh} km/h safe ceiling (${Math.round(this.physics.speedKmh)} km/h).`;
        this.activeContract.failedRecoveryHint = 'Ease off the throttle and click Retry, or pick another corridor in MAP.';
        this.lastNotification = `Contract Failed: ${this.activeContract.failedReason}`;
      } else if (c?.timeLimitSeconds && this.activeContract.elapsedSeconds > c.timeLimitSeconds) {
        this.activeContract.failedReason = `Time budget expired (${c.timeLimitSeconds}s) — passengers took another kombi.`;
        this.activeContract.failedRecoveryHint = 'Click Retry to try a faster line, or pick a non-timed run in MAP.';
        this.lastNotification = `Contract Failed: ${this.activeContract.failedReason}`;
      } else if (c?.minConditionPct && vehicle.condition < c.minConditionPct) {
        this.activeContract.failedReason = `Vehicle condition dropped below ${c.minConditionPct}% (${Math.round(vehicle.condition)}%).`;
        this.activeContract.failedRecoveryHint = 'Repair at a Harare workshop first, then retry the inspection run.';
        this.lastNotification = `Contract Failed: ${this.activeContract.failedReason}`;
      }
    }

    this.syncTimer += dt;
    if (this.syncTimer >= 0.25 || this.pendingDamage > 0.1 || this.pendingWrongWay) {
      this.flushTelemetryToEngine();
      this.syncTimer = 0;
    }

    this.recomputeNavRoute(false);
    if (this.guidance.offRoute && this.offRouteRerouteCooldown <= 0) {
      this.offRouteRerouteCooldown = 1.8;
      this.recomputeNavRoute(true);
      this.lastNotification = 'Off route — recalculating GPS directions.';
    }

    // KE-LIFE1 ZRP / VID roadside checkpoint evaluation. The physical post
    // still triggers compliance checks, but speeding fines now flow through
    // the deterministic caution -> escalation observer.
    const nearby = findNearbyHararePoi(this.physics.x, this.physics.z, 2);
    if (nearby && nearby.kind === 'zrp_checkpoint' && !this.checkpointCooldowns.has(nearby.id)) {
      this.evaluateFixedZrpCheckpoint(nearby);
    }

    // Check active driving contract arrival & constraints
    if (this.activeContract && !this.activeContract.completed && !this.activeContract.failedReason) {
      const target = HARARE_OPEN_WORLD.pois.find((p) => p.id === this.activeContract!.targetPoiId);
      if (
        target &&
        Math.hypot(this.physics.x - target.x, this.physics.z - target.z) <= target.radiusMeters + 8 &&
        this.physics.speedKmh < 16
      ) {
        const minPax = this.activeContract.constraints?.minPassengersOnboard ?? 0;
        if (minPax > 0 && vehicle.passengersOnBoard < minPax) {
          this.lastNotification = `Need at least ${minPax} passengers onboard for "${this.activeContract.title}" (currently ${vehicle.passengersOnBoard}).`;
        } else {
          this.activeContract.completed = true;
          const zeroDamage =
            this.activeContract.contractCollisions === 0 &&
            this.activeContract.contractPotholes === 0;
          const paid = this.bridge.completeDrivingContract({
            contractId: this.activeContract.id,
            title: this.activeContract.title,
            rewardCash: this.activeContract.rewardCash,
            rewardReputation: this.activeContract.rewardReputation,
            zeroDamage,
            characterTrustId: this.activeContract.constraints?.characterTrustId,
            characterTrustDelta: this.activeContract.constraints?.characterTrustDelta,
          });
          this.lastNotification = paid
            ? `Contract complete: ${this.activeContract.title} (+US$${this.activeContract.rewardCash}, +${this.activeContract.rewardReputation} Rep)!`
            : `Arrived at ${target.name} (contract reward already claimed today).`;
        }
      }
    }
    this.isStepping = false;
  }

  public flushTelemetryToEngine(): void {
    if (this.pendingKm > 0 || this.pendingFuel > 0 || this.pendingDamage > 0 || this.pendingWrongWay) {
      this.bridge.applyDrivingTelemetry({
        vehicleId: this.vehicleId,
        distanceKmDelta: this.pendingKm,
        fuelLitersBurnedDelta: this.pendingFuel,
        conditionDamageDelta: this.pendingDamage,
        wasCleanStep: this.pendingCleanKm >= this.pendingKm * 0.85,
        wasWrongWay: this.pendingWrongWay,
      });
      this.pendingKm = 0;
      this.pendingCleanKm = 0;
      this.pendingFuel = 0;
      this.pendingDamage = 0;
      this.pendingWrongWay = false;
    }
  }

  public toggleEngine(): void {
    this.physics.engineRunning = !this.physics.engineRunning;
    this.lastNotification = this.physics.engineRunning
      ? 'Diesel engine started.'
      : 'Engine switched off.';
  }

  public toggleHeadlights(): void {
    this.physics.headlightsOn = !this.physics.headlightsOn;
  }

  public toggleIndicator(side: 'left' | 'right' | 'hazards'): void {
    if (side === 'hazards') {
      this.physics.hazardsOn = !this.physics.hazardsOn;
      this.physics.indicatorLeft = this.physics.hazardsOn;
      this.physics.indicatorRight = this.physics.hazardsOn;
    } else if (side === 'left') {
      this.physics.hazardsOn = false;
      this.physics.indicatorLeft = !this.physics.indicatorLeft;
      this.physics.indicatorRight = false;
    } else {
      this.physics.hazardsOn = false;
      this.physics.indicatorRight = !this.physics.indicatorRight;
      this.physics.indicatorLeft = false;
    }
  }

  public recoverToRoad(): void {
    recoverVehicleToNearestRoad(this.physics);
    this.recomputeNavRoute(true);
    this.lastNotification = `Recovered onto ${this.physics.roadName} (left-hand lane).`;
  }

  public getNearbyPrompt(): DrivingPromptAction | null {
    const poi = findNearbyHararePoi(this.physics.x, this.physics.z, 8);
    if (!poi) return null;
    const vehicle = this.getVehicle();
    const stopped = this.physics.speedKmh < 12;

    if (poi.kind === 'rank_bay' || poi.kind === 'bus_stop') {
      // Keep activePassengerTrip synchronized if passengers exist
      if (vehicle.passengersOnBoard > 0 && !this.activePassengerTrip) {
        const destPoi = this.resolveDestinationPoiForPickup(poi, vehicle);
        const routeId = vehicle.assignedRouteId ?? poi.routeId ?? 'mbare-cbd';
        const farePerPax = this.bridge.getRouteFare(routeId);
        this.activePassengerTrip = {
          originPoiId: poi.id,
          originName: poi.name,
          destinationPoiId: destPoi.id,
          destinationName: destPoi.name,
          routeId,
          passengerCount: vehicle.passengersOnBoard,
          farePerPassenger: farePerPax,
          estimatedFareUsd: Number((vehicle.passengersOnBoard * farePerPax).toFixed(2)),
        };
      } else if (vehicle.passengersOnBoard === 0 && this.activePassengerTrip) {
        this.activePassengerTrip = null;
      }

      if (this.activePassengerTrip) {
        const trip = this.activePassengerTrip;
        if (poi.id === trip.destinationPoiId) {
          return {
            kind: 'alight_passengers',
            label: `Drop off ${trip.passengerCount} passengers at ${poi.name}`,
            detail: stopped
              ? `Press [E] to collect +US$${trip.estimatedFareUsd.toFixed(2)} fares`
              : 'Slow down below 12 km/h to open the door',
            poi,
            canExecute: stopped,
          };
        }
        // At the pickup origin stop, allow topping up remaining empty seats without unloading anyone!
        const openSeats = Math.max(0, vehicle.capacity - vehicle.passengersOnBoard);
        if (poi.id === trip.originPoiId && openSeats > 0) {
          return {
            kind: 'board_passengers',
            label: `Fill ${openSeats} open seats → ${trip.destinationName}`,
            detail: stopped
              ? `Press [E] to fill kombi (${vehicle.passengersOnBoard}/${vehicle.capacity} onboard)`
              : 'Slow down below 12 km/h to board remaining commuters',
            poi,
            canExecute: stopped,
          };
        }
        const targetPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === trip.destinationPoiId);
        const distLeft = targetPoi
          ? formatNavDistance(Math.hypot(targetPoi.x - this.physics.x, targetPoi.z - this.physics.z))
          : formatNavDistance(this.guidance.totalRemainingMeters);
        return {
          kind: 'wrong_stop',
          label: `${trip.passengerCount} passengers bound for ${trip.destinationName}`,
          detail: `Follow the amber GPS route (${distLeft} ahead) to drop them off`,
          poi,
          canExecute: false,
        };
      }

      const destPoi = this.resolveDestinationPoiForPickup(poi, vehicle);
      const routeId = vehicle.assignedRouteId ?? poi.routeId ?? 'mbare-cbd';
      const farePerPax = this.bridge.getRouteFare(routeId);
      const expectedBoard = Math.max(1, vehicle.capacity - vehicle.passengersOnBoard);
      const estUsd = (expectedBoard * farePerPax).toFixed(2);
      return {
        kind: 'board_passengers',
        label: `Board ${expectedBoard} passengers → ${destPoi.name}`,
        detail: stopped
          ? `Press [E] to load · Est. fares US$${estUsd}`
          : 'Slow down below 12 km/h to open the door',
        poi,
        canExecute: stopped,
      };
    }
    if (poi.kind === 'fuel_station') {
      const needed = Math.max(0, Math.round(vehicle.fuelCapacityLitres - vehicle.fuelLevelLitres));
      return {
        kind: 'refuel',
        label: `Refuel at ${poi.name}`,
        detail:
          needed < 2
            ? 'Tank is already full'
            : stopped
              ? `Press [E] · Fill ${needed}L diesel`
              : 'Stop on the forecourt to refuel',
        poi,
        canExecute: stopped && needed >= 2,
      };
    }
    if (poi.kind === 'workshop') {
      const wear = Math.max(0, Math.round(100 - vehicle.condition));
      return {
        kind: 'repair',
        label: `Service & Repair at ${poi.name}`,
        detail:
          wear < 3
            ? 'Kombi condition is already 98%+'
            : stopped
              ? `Press [E] · Repair ${wear}% wear`
              : 'Stop at the workshop bay to repair',
        poi,
        canExecute: stopped && wear >= 3,
      };
    }
    return null;
  }

  public executeNearbyInteraction(): { ok: boolean; message: string } {
    const prompt = this.getNearbyPrompt();
    if (!prompt) {
      return { ok: false, message: 'No rank, stop, fuel station, or workshop nearby.' };
    }
    if (!prompt.canExecute) {
      this.lastNotification = prompt.detail;
      return { ok: false, message: prompt.detail };
    }

    this.flushTelemetryToEngine();
    const vehicle = this.getVehicle();

    if (prompt.kind === 'board_passengers') {
      const destPoi = this.resolveDestinationPoiForPickup(prompt.poi, vehicle);
      const routeId = vehicle.assignedRouteId ?? prompt.poi.routeId ?? 'mbare-cbd';
      const res = this.bridge.performDrivingPassengerExchange({
        vehicleId: this.vehicleId,
        poiKind: prompt.poi.kind as 'rank_bay' | 'bus_stop',
        routeId,
        stopName: prompt.poi.name,
        mode: 'board',
        destinationStopName: destPoi.name,
      });
      if (res.ok && res.boarded > 0) {
        this.passengersServedThisSession += res.boarded;
        const farePerPax = this.bridge.getRouteFare(routeId);
        this.activePassengerTrip = {
          originPoiId: prompt.poi.id,
          originName: prompt.poi.name,
          destinationPoiId: destPoi.id,
          destinationName: destPoi.name,
          routeId,
          passengerCount: vehicle.passengersOnBoard,
          farePerPassenger: farePerPax,
          estimatedFareUsd: Number((vehicle.passengersOnBoard * farePerPax).toFixed(2)),
        };
        this.kmDrivenWithPassengers = 0;
        this.legTargetMode = destPoi.id === 'poi_cbd_rank' ? 'cbd_rank' : 'destination';
        this.bridge.markOnboardingStep?.('board_passengers');
        this.bridge.recordMissionDrivingEvent?.({
          kind: 'board_passengers',
          count: res.boarded,
          stopPoiId: prompt.poi.id,
        });
        this.recomputeNavRoute(true);
      }
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    if (prompt.kind === 'alight_passengers') {
      const trip = this.activePassengerTrip;
      const routeId = trip?.routeId ?? vehicle.assignedRouteId ?? prompt.poi.routeId ?? 'mbare-cbd';
      const res = this.bridge.performDrivingPassengerExchange({
        vehicleId: this.vehicleId,
        poiKind: prompt.poi.kind as 'rank_bay' | 'bus_stop',
        routeId,
        stopName: prompt.poi.name,
        mode: 'alight',
      });
      if (res.ok && res.alighted > 0) {
        this.passengersServedThisSession += res.alighted;
        this.faresCollectedThisSession += res.fareEarned;
        this.activePassengerTrip = null;
        this.kmDrivenWithPassengers = 0;
        this.legTargetMode = prompt.poi.kind === 'rank_bay' ? 'destination' : 'cbd_rank';
        this.bridge.markOnboardingStep?.('deliver_passengers');
        this.bridge.recordMissionDrivingEvent?.({
          kind: 'deliver_passengers',
          count: res.alighted,
          destinationPoiId: prompt.poi.id,
          fareEarnedUsd: res.fareEarned,
        });
        this.recomputeNavRoute(true);
      }
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    if (prompt.kind === 'refuel') {
      const res = this.bridge.performDrivingRefuel(this.vehicleId);
      if (res.ok) this.fuelSpentThisSession += res.costUsd;
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    if (prompt.kind === 'repair') {
      const res = this.bridge.performDrivingRepair(this.vehicleId);
      if (res.ok) {
        this.repairSpentThisSession += res.costUsd;
        const updatedVeh = this.getVehicle();
        this.bridge.recordMissionDrivingEvent?.({
          kind: 'repair_vehicle',
          newConditionPct: (updatedVeh.condition / Math.max(1, updatedVeh.maxCondition)) * 100,
        });
      }
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    return { ok: false, message: 'No action available.' };
  }

  public getNavigationTarget(): HarareWorldPoi {
    const vehicle = this.getVehicle();
    const missionGuide = this.bridge.getActiveMissionNavGuidance?.() ?? null;

    // 1. Active campaign mission overrides:
    //    - If it requires passengers first and we don't have enough yet, guide to Harare Central Rank first.
    //    - If it is a direct reach-POI duel (e.g. M1.7 Machipisa) and we have the required passengers onboard,
    //      route straight to the mission POI even if commuters boarded on an existing route tag.
    if (missionGuide) {
      if (missionGuide.requiresPassengersFirst && vehicle.passengersOnBoard < missionGuide.minPassengers) {
        const pickup = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank');
        if (pickup) return pickup;
      }
      if (missionGuide.overrideTripDestination && vehicle.passengersOnBoard >= missionGuide.minPassengers) {
        const missionPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === missionGuide.poiId);
        if (missionPoi) return missionPoi;
      }
    }

    // 2. Onboard passengers dictate the active GPS drop-off destination for regular & delivery missions.
    if (this.activePassengerTrip) {
      const tripDest = HARARE_OPEN_WORLD.pois.find(
        (p) => p.id === this.activePassengerTrip!.destinationPoiId
      );
      if (tripDest) return tripDest;
    }

    // 3. Direct non-passenger campaign mission POI (e.g. M1.4 Tee's Workshop)
    if (missionGuide) {
      const missionPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === missionGuide.poiId);
      if (missionPoi) return missionPoi;
    } else {
      const missionPoiId = this.bridge.getActiveMissionDestinationPoiId?.();
      if (missionPoiId) {
        const missionPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === missionPoiId);
        if (missionPoi) return missionPoi;
      }
    }

    // 3. Active contract (if it requires passengers and kombi is empty, guide player to Central Rank first!)
    if (this.activeContract && !this.activeContract.completed && !this.activeContract.failedReason) {
      const minPax = this.activeContract.constraints?.minPassengersOnboard ?? 0;
      if (minPax > 0 && vehicle.passengersOnBoard < minPax) {
        const pickup = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank');
        if (pickup) return pickup;
      }
      const contractPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === this.activeContract!.targetPoiId);
      if (contractPoi) return contractPoi;
    }

    if (this.legTargetMode === 'cbd_rank') {
      return HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank') ?? HARARE_OPEN_WORLD.pois[0];
    }
    return getDestinationPoiForRoute(vehicle.assignedRouteId);
  }

  public getSummary(): DrivingSessionSummary {
    const vehicle = this.getVehicle();
    const route: RouteDefinition | undefined = vehicle.assignedRouteId
      ? getRouteById(vehicle.assignedRouteId)
      : undefined;
    const dist = getDistrictById(this.physics.districtId as MetropolitanDistrictId);
    const navTarget = this.getNavigationTarget();
    const dx = navTarget.x - this.physics.x;
    const dz = navTarget.z - this.physics.z;
    const targetBearing = Math.atan2(dx, dz);
    let bearingDelta = targetBearing - this.physics.headingRad;
    while (bearingDelta > Math.PI) bearingDelta -= Math.PI * 2;
    while (bearingDelta < -Math.PI) bearingDelta += Math.PI * 2;

    const nextRoad =
      this.guidance.nextRoadName ??
      (this.navRoute.roadNames.length > 1
        ? this.navRoute.roadNames[1]
        : this.navRoute.roadNames[0] ?? null);

    return {
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      routeId: vehicle.assignedRouteId,
      routeName: route ? route.name : 'Harare Free Drive',
      districtId: this.physics.districtId,
      districtName: dist ? dist.name : 'Greater Harare',
      roadName: this.physics.roadName,
      osmHighway: this.physics.osmHighway,
      oneway: this.physics.oneway,
      wrongWay: this.physics.wrongWay,
      kmDrivenThisSession: Number(this.kmDrivenThisSession.toFixed(2)),
      passengersServedThisSession: this.passengersServedThisSession,
      faresCollectedThisSession: Number(this.faresCollectedThisSession.toFixed(2)),
      fuelSpentThisSession: Number(this.fuelSpentThisSession.toFixed(2)),
      repairSpentThisSession: Number(this.repairSpentThisSession.toFixed(2)),
      finesIncurredThisSession: Number(this.finesIncurredThisSession.toFixed(2)),
      speedingCautionsThisSession: this.speedEnforcement.cautionCount,
      speedingCitationsThisSession: this.speedEnforcement.citationCount,
      navTargetName: navTarget.name,
      navDistanceMeters: Math.round(Math.hypot(dx, dz)),
      navRoadDistanceMeters:
        this.guidance.totalRemainingMeters > 0
          ? this.guidance.totalRemainingMeters
          : this.navRoute.reachable && this.navRoute.distanceMeters > 0
            ? this.navRoute.distanceMeters
            : Math.round(Math.hypot(dx, dz)),
      navNextRoadName: nextRoad,
      navBearingDeltaRad: this.guidance.lookAheadBearingDeltaRad ?? bearingDelta,
      guidance: this.guidance,
      activePassengerTrip: this.activePassengerTrip ? { ...this.activePassengerTrip } : null,
      assistSettings: { ...this.assistSettings },
      discoveredDistrictCount: this.bridge.getDiscoveredDistrictIds?.().length ?? 1,
      mastery: this.bridge.getDrivingMasterySummary?.() ?? null,
      nearbyPrompt: this.getNearbyPrompt(),
      activeContract: this.activeContract,
      aheadSignal: this.getUpcomingSignalHudCue(),
      lastNotification: this.lastNotification,
    };
  }

  private getUpcomingSignalHudCue(): DrivingSessionSummary['aheadSignal'] {
    const sample = sampleHarareRoadSurface(
      this.physics.x,
      this.physics.z,
      false,
      this.physics.headingRad
    );
    const fwdX = Math.sin(this.physics.headingRad);
    const fwdZ = Math.cos(this.physics.headingRad);
    const dot = fwdX * sample.tangent.x + fwdZ * sample.tangent.z;
    const aheadNodeId = dot >= 0 ? sample.segment.toNodeId : sample.segment.fromNodeId;
    const desc = getJunctionDescriptor(aheadNodeId);
    if (desc.controlType !== 'signalized') return null;
    const dist = Math.hypot(desc.x - this.physics.x, desc.z - this.physics.z);
    if (dist > 85) return null;
    const sig = evaluateJunctionSignal(
      aheadNodeId,
      this.physics.headingRad,
      this.traffic.getSimTimeSeconds(),
      this.traffic.getActiveProfile()?.hourBucket
    );
    if (sig.aspect !== 'red' && sig.aspect !== 'amber' && sig.aspect !== 'green') return null;
    const controlSource =
      sig.controlSource === 'osm_mapped_signal' ? 'osm_mapped_signal' : 'derived_signal_candidate';
    return {
      aspect: sig.aspect,
      controlSource,
      distanceMeters: Math.round(dist),
      timeRemainingSec: sig.timeRemainingSec,
    };
  }

  /** KE-GEO2: supply live rank/crossing pedestrian positions for traffic yielding. */
  public setExternalPedestrians(pedestrians: readonly TrafficPedestrianHazard[] | null): void {
    this.externalPedestrians = pedestrians ?? [];
  }

  /** KE-GEO2: classify the player's kombi against the current segment's LHT lane layout. */
  public getPlayerLaneClassification(): VehicleLaneClassification {
    const sample = sampleHarareRoadSurface(
      this.physics.x,
      this.physics.z,
      false,
      this.physics.headingRad
    );
    return classifyVehicleLanePosition(
      this.physics.x,
      this.physics.z,
      this.physics.headingRad,
      sample.segment,
      sample.pointOnCenterline,
      sample.tangent
    );
  }

  /** KE-GEO2: evaluate the upcoming junction signal ahead of the player's current segment. */
  public getAheadJunctionSignal(): JunctionSignalState {
    const sample = sampleHarareRoadSurface(
      this.physics.x,
      this.physics.z,
      false,
      this.physics.headingRad
    );
    const fwdX = Math.sin(this.physics.headingRad);
    const fwdZ = Math.cos(this.physics.headingRad);
    const dot = fwdX * sample.tangent.x + fwdZ * sample.tangent.z;
    const aheadNodeId = dot >= 0 ? sample.segment.toNodeId : sample.segment.fromNodeId;
    return evaluateJunctionSignal(
      aheadNodeId,
      this.physics.headingRad,
      this.traffic.getSimTimeSeconds(),
      this.traffic.getActiveProfile()?.hourBucket
    );
  }
}
