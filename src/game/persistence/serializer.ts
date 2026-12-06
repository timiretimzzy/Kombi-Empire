import {
  cloneCompetitorMarketState,
  createInitialCompetitorMarketState,
  type CompetitorMarketState,
} from '../competitors/competitorEngine';
import { RANK_LEVEL_SPECS } from '../construction/catalog';
import type { PlacedStructure } from '../construction/manager';
import { roundCurrency } from '../economy/finance';
import {
  cloneFinanceLedgerState,
  createInitialFinanceLedgerState,
  type FinanceLedgerState,
} from '../economy/ledger';
import {
  cloneCreditFacilityState,
  createInitialCreditFacilityState,
  type CreditFacilityState,
} from '../economy/loans';
import {
  cloneStaffSystemState,
  createInitialStaffSystemState,
} from '../employees/staffManager';
import type { Employee, StaffSystemState } from '../employees/types';
import {
  cloneEventSystemState,
  createInitialEventSystemState,
  type EventSystemState,
} from '../events/eventEngine';
import {
  cloneProgressionState,
  createInitialProgressionState,
  type ProgressionState,
} from '../progression/progressionEngine';
import {
  clonePlaystyleState,
  createInitialPlaystyleState,
  type PlaystyleState,
} from '../progression/playstylePerks';
import {
  cloneComplianceState,
  createInitialComplianceState,
  type ComplianceSystemState,
} from '../compliance/complianceEngine';
import {
  cloneDailyOperationsState,
  createInitialDailyOperationsState,
  type DailyOperationsState,
} from '../operations/dailyChallengeEngine';
import {
  cloneZimbabweChaosState,
  createInitialZimbabweChaosState,
  type ZimbabweChaosState,
} from '../operations/zimbabweChaosEngine';
import {
  cloneAssociationState,
  createInitialAssociationState,
  type AssociationState,
} from '../politics/associationEngine';
import {
  cloneStoryState,
  createInitialStoryState,
} from '../story/storyEngine';
import type { StoryState } from '../story/types';
import {
  cloneMetropolitanWorldState,
  createInitialMetropolitanWorldState,
  type MetropolitanWorldState,
} from '../world/metropolitanHarare';
import { getRouteById, HARARE_ROUTES } from '../routes/harareRoutes';
import {
  createInitialRouteStates,
  type RouteRuntimeState,
} from '../routes/routeManager';
import type { ClockState } from '../simulation/clock';
import { cloneDrivingMasteryState } from '../driving/drivingMastery';
import {
  cloneActivePassengerTrip,
  cloneDrivingCareerStats,
  createInitialDrivingCareerStats,
  type DrivingCareerStats,
  type SimulationEngine,
} from '../simulation/engine';
import {
  hydrateOnboardingGuideState,
  type OnboardingGuideState,
} from '../simulation/onboardingGuide';
import { cloneMissionSystemState } from '../missions/missionEngine';
import type { MissionSystemState } from '../missions/types';
import {
  clampRouteFare,
  cloneManifest,
  clonePassengerSimulationState,
  computeFareElasticityMultiplier,
  countManifestOnboard,
  createEmptyManifest,
  createInitialPassengerSimulationState,
  makeQueueKey,
  type PassengerCohort,
  type PassengerSimulationState,
  type VehiclePassengerManifest,
} from '../simulation/passengerSystem';
import type {
  CommuterRankState,
  CompanyProfile,
  SimNotification,
} from '../simulation/types';
import { syncVehicleDerivedStats } from '../vehicles/catalog';
import { DEFAULT_INSTALLED_COMPONENTS } from '../vehicles/components';
import type { FleetVehicle } from '../vehicles/types';

export const SAVE_SCHEMA_VERSION = 12 as const;

export interface SaveSnapshotV12 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  savedAtIso: string;
  slotId: string;
  clock: ClockState;
  company: CompanyProfile;
  rank: CommuterRankState;
  fleet: FleetVehicle[];
  routeStates: RouteRuntimeState[];
  employees: Employee[];
  staffState: StaffSystemState;
  financeLedger: FinanceLedgerState;
  creditFacility: CreditFacilityState;
  competitorState: CompetitorMarketState;
  eventState: EventSystemState;
  progression: ProgressionState;
  metropolitanWorld: MetropolitanWorldState;
  storyState: StoryState;
  dailyOps: DailyOperationsState;
  association: AssociationState;
  playstyle: PlaystyleState;
  compliance: ComplianceSystemState;
  zimbabweChaos: ZimbabweChaosState;
  drivingStats: DrivingCareerStats;
  /** KE-PLAY1 additive optional onboarding progress (100% backward compatible with existing V1..V12 saves) */
  onboardingGuide?: OnboardingGuideState;
  /** KE-GAMEPLAY1 additive optional campaign mission state (100% backward compatible with V1..V12 saves) */
  missionState?: MissionSystemState;
  placedStructures: PlacedStructure[];
  notifications: SimNotification[];
  passengerState: PassengerSimulationState;
}

/** Backwards-compatible type alias for callers expecting the latest snapshot type */
export type SaveSnapshotV11 = SaveSnapshotV12;

export type SaveSnapshotV10 = Omit<
  SaveSnapshotV12,
  'schemaVersion' | 'compliance' | 'zimbabweChaos' | 'drivingStats'
> & {
  schemaVersion: 10;
};

export type SaveSnapshotV9 = Omit<
  SaveSnapshotV10,
  'schemaVersion' | 'dailyOps' | 'association' | 'playstyle'
> & {
  schemaVersion: 9;
};

export type SaveSnapshotV8 = Omit<
  SaveSnapshotV9,
  'schemaVersion' | 'metropolitanWorld' | 'storyState'
> & {
  schemaVersion: 8;
};

export type SaveSnapshotV7 = Omit<SaveSnapshotV8, 'schemaVersion' | 'progression'> & {
  schemaVersion: 7;
};

export type SaveSnapshotV6 = Omit<
  SaveSnapshotV7,
  'schemaVersion' | 'competitorState' | 'eventState'
> & {
  schemaVersion: 6;
};

export type SaveSnapshotV5 = Omit<
  SaveSnapshotV6,
  'schemaVersion' | 'financeLedger' | 'creditFacility'
> & {
  schemaVersion: 5;
};

export type SaveSnapshotV4 = Omit<
  SaveSnapshotV6,
  'schemaVersion' | 'staffState' | 'financeLedger' | 'creditFacility'
> & {
  schemaVersion: 4;
};

export type SaveSnapshotV3 = Omit<
  SaveSnapshotV6,
  'schemaVersion' | 'passengerState' | 'staffState' | 'financeLedger' | 'creditFacility'
> & {
  schemaVersion: 3;
};

export type SaveSnapshotV2 = Omit<
  SaveSnapshotV6,
  'schemaVersion' | 'routeStates' | 'passengerState' | 'staffState' | 'financeLedger' | 'creditFacility'
> & {
  schemaVersion: 2;
};

export type SaveSnapshotV1 = Omit<
  SaveSnapshotV6,
  | 'schemaVersion'
  | 'placedStructures'
  | 'routeStates'
  | 'passengerState'
  | 'staffState'
  | 'financeLedger'
  | 'creditFacility'
> & {
  schemaVersion: 1;
};

export function createSaveSnapshot(
  engine: SimulationEngine,
  slotId: string = 'autosave'
): SaveSnapshotV11 {
  const snap = engine.getSnapshot();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAtIso: new Date().toISOString(),
    slotId,
    clock: snap.clock,
    company: snap.company,
    rank: snap.rank,
    fleet: snap.fleet,
    routeStates: snap.routeStates,
    employees: snap.employees,
    staffState: snap.staffState,
    financeLedger: snap.financeLedger,
    creditFacility: snap.creditFacility,
    competitorState: snap.competitorState,
    eventState: snap.eventState,
    progression: snap.progression,
    metropolitanWorld: snap.metropolitanWorld,
    storyState: snap.storyState,
    dailyOps: snap.dailyOps,
    association: snap.association,
    playstyle: snap.playstyle,
    compliance: snap.compliance,
    zimbabweChaos: snap.zimbabweChaos,
    drivingStats: snap.drivingStats,
    onboardingGuide: snap.onboardingGuide,
    missionState: snap.missionState,
    placedStructures: snap.placedStructures,
    notifications: snap.notifications,
    passengerState: snap.passengerState,
  };
}

export function serializeSnapshot(snapshot: SaveSnapshotV11): string {
  return JSON.stringify(snapshot);
}

/**
 * Deserializes SaveSnapshotV11 OR seamlessly migrates legacy V1..V10 saves
 * without discarding player progress.
 */
export function deserializeSnapshot(rawJson: string): SaveSnapshotV11 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Save data is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Save data root must be an object.');
  }

  const candidate = parsed as Record<string, unknown>;
  const version = candidate.schemaVersion;

  if (
    version !== 1 &&
    version !== 2 &&
    version !== 3 &&
    version !== 4 &&
    version !== 5 &&
    version !== 6 &&
    version !== 7 &&
    version !== 8 &&
    version !== 9 &&
    version !== 10 &&
    version !== 11 &&
    version !== SAVE_SCHEMA_VERSION
  ) {
    throw new Error(`Unsupported save schema version: ${String(version)}`);
  }

  if (
    !candidate.clock ||
    !candidate.company ||
    !candidate.rank ||
    !Array.isArray(candidate.fleet) ||
    !Array.isArray(candidate.employees)
  ) {
    throw new Error('Save snapshot is missing required simulation fields.');
  }

  // 1. Migrate Rank (V1 -> V4)
  const rawRank = candidate.rank as Partial<CommuterRankState>;
  const rankLevel: 1 | 2 | 3 =
    rawRank.level === 2 || rawRank.level === 3 ? rawRank.level : 1;
  const rankSpec = RANK_LEVEL_SPECS[rankLevel];

  const migratedRank: CommuterRankState = {
    ...(rawRank as CommuterRankState),
    level: rankLevel,
    maxQueuePerBay: rawRank.maxQueuePerBay ?? rankSpec.maxQueuePerBay,
    boardingSpeedMultiplier:
      rawRank.boardingSpeedMultiplier ?? rankSpec.boardingSpeedMultiplier,
  };

  // 2. Migrate Fleet (V1/V2/V3 -> V4)
  const migratedFleet: FleetVehicle[] = (candidate.fleet as Partial<FleetVehicle>[]).map(
    (v) => {
      const installed = {
        ...DEFAULT_INSTALLED_COMPONENTS,
        ...(v.installedComponents ?? {}),
      };
      if (!v.installedComponents && v.customization) {
        if (v.customization.hasRoofRack) installed.roof = 'roof_rack_utility';
        if (v.customization.rimStyle === 'alloy') installed.wheels = 'wheel_alloy_5spoke';
        if (v.customization.rimStyle === 'chrome') installed.wheels = 'wheel_premium_bitone';
        if (v.customization.headlightStyle === 'warm_led') installed.headlights = 'light_warm_led';
        if (v.customization.headlightStyle === 'xenon') installed.headlights = 'light_drl_xenon';
      }
      const owned = Array.isArray(v.ownedComponentIds)
        ? [...v.ownedComponentIds]
        : Array.from(new Set(Object.values(installed)));

      const manifest: VehiclePassengerManifest =
        v.manifest &&
        Array.isArray(v.manifest.onboardCohorts) &&
        Array.isArray(v.manifest.boardingQueue) &&
        Array.isArray(v.manifest.alightingQueue)
          ? cloneManifest(v.manifest)
          : createEmptyManifest();

      const full: FleetVehicle = {
        ...(v as FleetVehicle),
        installedComponents: installed,
        ownedComponentIds: owned,
        routeDirection: v.routeDirection === 'return' ? 'return' : 'outbound',
        awaitingDispatch: Boolean(v.awaitingDispatch),
        currentRoadName:
          typeof v.currentRoadName === 'string' && v.currentRoadName.length > 0
            ? v.currentRoadName
            : 'Harare Arterial',
        manifest,
      };
      syncVehicleDerivedStats(full);
      return full;
    }
  );

  // 3. Migrate RouteStates (V1/V2/V3 -> V4)
  const defaultRouteStates = createInitialRouteStates();
  const savedRouteMap = new Map<string, RouteRuntimeState>();
  if (Array.isArray(candidate.routeStates)) {
    for (const item of candidate.routeStates as Partial<RouteRuntimeState>[]) {
      if (item && typeof item.routeId === 'string') {
        const routeDef = getRouteById(item.routeId);
        const defaultFare = routeDef?.baseFare ?? 1.0;
        savedRouteMap.set(item.routeId, {
          routeId: item.routeId,
          owned: Boolean(item.owned),
          acquiredOnDay: typeof item.acquiredOnDay === 'number' ? item.acquiredOnDay : null,
          tripsCompleted: typeof item.tripsCompleted === 'number' ? item.tripsCompleted : 0,
          currentFare:
            typeof item.currentFare === 'number' && routeDef
              ? clampRouteFare(routeDef, item.currentFare)
              : defaultFare,
          revenueToday: typeof item.revenueToday === 'number' ? item.revenueToday : 0,
          passengersServedToday:
            typeof item.passengersServedToday === 'number' ? item.passengersServedToday : 0,
          abandonedToday: typeof item.abandonedToday === 'number' ? item.abandonedToday : 0,
        });
      }
    }
  } else {
    // Legacy V1/V2 save: ensure every route currently assigned to a vehicle is marked owned
    for (const v of migratedFleet) {
      if (v.assignedRouteId) {
        const def = defaultRouteStates.find((d) => d.routeId === v.assignedRouteId);
        if (def) {
          def.owned = true;
          def.acquiredOnDay = 1;
        }
      }
    }
  }

  const migratedRouteStates: RouteRuntimeState[] = defaultRouteStates.map(
    (def) => savedRouteMap.get(def.routeId) ?? def
  );

  // 4. Migrate or Restore KE-D3 PassengerSimulationState (V1/V2/V3 -> V4)
  let migratedPassengerState: PassengerSimulationState;
  const rawPax = candidate.passengerState as Partial<PassengerSimulationState> | undefined;

  if (
    rawPax &&
    typeof rawPax === 'object' &&
    rawPax.queues &&
    rawPax.pricing &&
    rawPax.accounting &&
    rawPax.rngState
  ) {
    migratedPassengerState = clonePassengerSimulationState(rawPax as PassengerSimulationState);
    // Guarantee every canonical route & direction queue/pricing exists
    for (const route of HARARE_ROUTES) {
      const rs = migratedRouteStates.find((r) => r.routeId === route.id);
      if (!migratedPassengerState.pricing[route.id]) {
        const fare = rs?.currentFare ?? route.baseFare;
        migratedPassengerState.pricing[route.id] = {
          routeId: route.id,
          setFare: fare,
          effectiveFare: fare,
          demandMultiplier: computeFareElasticityMultiplier(route, fare),
        };
      }
      for (const dir of ['outbound', 'return'] as const) {
        const key = makeQueueKey(route.id, dir);
        if (!migratedPassengerState.queues[key]) {
          migratedPassengerState.queues[key] = {
            queueKey: key,
            routeId: route.id,
            direction: dir,
            originNodeId: dir === 'outbound' ? route.originNodeId : route.destinationNodeId,
            destinationNodeId: dir === 'outbound' ? route.destinationNodeId : route.originNodeId,
            cohorts: [],
            demandAccumulator: 0,
            generatedToday: 0,
            boardedToday: 0,
            abandonedToday: 0,
            waitSumSimMinutes: 0,
            waitSamples: 0,
            lastHourlyDemandRate: 0,
          };
        }
      }
    }
    // Sync vehicle passengersOnBoard strictly from restored manifest
    for (const v of migratedFleet) {
      v.passengersOnBoard = countManifestOnboard(v.manifest);
    }
  } else {
    // Legacy V1/V2/V3 save: initialize deterministic queues & convert legacy vehicle passenger counts into real onboard cohorts
    migratedPassengerState = createInitialPassengerSimulationState({
      routeStates: migratedRouteStates,
      seedInitialStarterQueues: true,
    });
    for (const v of migratedFleet) {
      const route = getRouteById(v.assignedRouteId);
      const legacyCount = Math.min(v.capacity, Math.max(0, Math.floor(v.passengersOnBoard || 0)));
      if (route && legacyCount > 0 && countManifestOnboard(v.manifest) === 0) {
        const cohort: PassengerCohort = {
          id: `pax-${migratedPassengerState.nextCohortSeq++}`,
          routeId: route.id,
          direction: v.routeDirection,
          originNodeId:
            v.routeDirection === 'outbound' ? route.originNodeId : route.destinationNodeId,
          destinationNodeId:
            v.routeDirection === 'outbound' ? route.destinationNodeId : route.originNodeId,
          count: legacyCount,
          createdAtTotalSimMin: 0,
          waitingSimMinutes: 2,
          patienceSimMinutes: 28,
          maxWillingFare: roundCurrency(route.baseFare * 1.25),
          fareLockedPerPax: route.baseFare,
          state: 'onboard',
        };
        v.manifest.onboardCohorts.push(cohort);
        v.passengersOnBoard = legacyCount;
        migratedPassengerState.accounting.totalGenerated += legacyCount;
        migratedPassengerState.accounting.totalBoarded += legacyCount;
      } else {
        v.passengersOnBoard = countManifestOnboard(v.manifest);
      }
    }
  }

  // 5. Migrate Employees & KE-D4 StaffSystemState (V1/V2/V3/V4 -> V5)
  const migratedEmployees: Employee[] = (candidate.employees as Partial<Employee>[]).map((e) => ({
    ...(e as Employee),
    traits: Array.isArray(e.traits) ? [...e.traits] : [],
    shift:
      e.shift === 'morning' ||
      e.shift === 'afternoon' ||
      e.shift === 'full_day' ||
      e.shift === 'night'
        ? e.shift
        : 'full_day',
    status:
      e.status === 'working' ||
      e.status === 'available' ||
      e.status === 'resting' ||
      e.status === 'fatigued' ||
      e.status === 'off_shift' ||
      e.status === 'suspended'
        ? e.status
        : e.assignedVehicleId
          ? 'working'
          : 'available',
    fatigue: typeof e.fatigue === 'number' ? e.fatigue : 10,
    morale: typeof e.morale === 'number' ? e.morale : 78,
    hoursWorkedToday: typeof e.hoursWorkedToday === 'number' ? e.hoursWorkedToday : 0,
    overtimeHoursToday: typeof e.overtimeHoursToday === 'number' ? e.overtimeHoursToday : 0,
    hiredOnDay: typeof e.hiredOnDay === 'number' ? e.hiredOnDay : 1,
    attributes: {
      experience: e.attributes?.experience ?? 60,
      reliability: e.attributes?.reliability ?? 65,
      drivingSkill: e.attributes?.drivingSkill ?? 50,
      discipline: e.attributes?.discipline ?? 65,
      customerService: e.attributes?.customerService ?? 65,
      loyalty: e.attributes?.loyalty ?? 70,
    },
  }));

  const rawStaff = candidate.staffState as Partial<StaffSystemState> | undefined;
  const companyRep = (candidate.company as Partial<CompanyProfile>)?.reputation ?? 64;
  const migratedStaffState: StaffSystemState =
    rawStaff &&
    typeof rawStaff === 'object' &&
    Array.isArray(rawStaff.candidates) &&
    Array.isArray(rawStaff.incidents) &&
    rawStaff.rngState
      ? cloneStaffSystemState(rawStaff as StaffSystemState)
      : createInitialStaffSystemState(20260404, companyRep);

  // 6. Migrate KE-D5 FinanceLedger & CreditFacility (V1..V5 -> V6)
  const restoredCash =
    (candidate.company as Partial<CompanyProfile>)?.finances?.cash ?? 11200;
  const rawLedger = candidate.financeLedger as Partial<FinanceLedgerState> | undefined;
  const migratedFinanceLedger: FinanceLedgerState =
    rawLedger &&
    typeof rawLedger === 'object' &&
    Array.isArray(rawLedger.transactions) &&
    Array.isArray(rawLedger.dailyHistory)
      ? cloneFinanceLedgerState(rawLedger as FinanceLedgerState)
      : createInitialFinanceLedgerState(restoredCash);

  const rawCredit = candidate.creditFacility as Partial<CreditFacilityState> | undefined;
  const migratedCreditFacility: CreditFacilityState =
    rawCredit &&
    typeof rawCredit === 'object' &&
    Array.isArray(rawCredit.activeLoans)
      ? cloneCreditFacilityState(rawCredit as CreditFacilityState)
      : createInitialCreditFacilityState();

  // 7. Migrate KE-D6 CompetitorMarketState & EventSystemState (V1..V6 -> V7)
  const rawComp = candidate.competitorState as Partial<CompetitorMarketState> | undefined;
  const migratedCompetitorState: CompetitorMarketState =
    rawComp && typeof rawComp === 'object' && Array.isArray(rawComp.operators) && rawComp.rngState
      ? cloneCompetitorMarketState(rawComp as CompetitorMarketState)
      : createInitialCompetitorMarketState();

  const rawEvents = candidate.eventState as Partial<EventSystemState> | undefined;
  const migratedEventState: EventSystemState =
    rawEvents && typeof rawEvents === 'object' && Array.isArray(rawEvents.history) && rawEvents.rngState
      ? cloneEventSystemState(rawEvents as EventSystemState)
      : createInitialEventSystemState();

  // 8. Migrate KE-D7 ProgressionState (V1..V7 -> V8)
  const rawProg = candidate.progression as Partial<ProgressionState> | undefined;
  const migratedProgression: ProgressionState =
    rawProg && typeof rawProg === 'object' && Array.isArray(rawProg.milestones)
      ? cloneProgressionState(rawProg as ProgressionState)
      : createInitialProgressionState();

  // 9. Migrate KE-D10 MetropolitanWorldState & KE-D11 StoryState (V1..V8 -> V9)
  const rawMetro = candidate.metropolitanWorld as Partial<MetropolitanWorldState> | undefined;
  const migratedMetroWorld: MetropolitanWorldState =
    rawMetro && typeof rawMetro === 'object' && Array.isArray(rawMetro.unlockedDistrictIds)
      ? cloneMetropolitanWorldState(rawMetro as MetropolitanWorldState)
      : createInitialMetropolitanWorldState();

  for (const rs of migratedRouteStates) {
    if (!rs.owned) continue;
    const r = getRouteById(rs.routeId);
    if (r && !migratedMetroWorld.unlockedDistrictIds.includes(r.district)) {
      migratedMetroWorld.unlockedDistrictIds.push(r.district);
    }
  }

  const rawStory = candidate.storyState as Partial<StoryState> | undefined;
  const migratedStoryState: StoryState =
    rawStory &&
    typeof rawStory === 'object' &&
    typeof rawStory.currentChapterNumber === 'number' &&
    rawStory.relationships
      ? cloneStoryState(rawStory as StoryState)
      : createInitialStoryState();

  // 10. Migrate KE-D17 DailyOps, KE-D18 Association & KE-D19 Playstyle (V1..V9 -> V10)
  const rawDailyOps = candidate.dailyOps as Partial<DailyOperationsState> | undefined;
  const restoredDay = (candidate.clock as ClockState).day ?? 1;
  const migratedDailyOps: DailyOperationsState =
    rawDailyOps && typeof rawDailyOps === 'object' && Array.isArray(rawDailyOps.challenges)
      ? cloneDailyOperationsState(rawDailyOps as DailyOperationsState)
      : createInitialDailyOperationsState(
          restoredDay,
          migratedFleet.length,
          migratedRouteStates.filter((r) => r.owned).length
        );

  const rawAssoc = candidate.association as Partial<AssociationState> | undefined;
  const migratedAssociation: AssociationState =
    rawAssoc && typeof rawAssoc === 'object' && typeof rawAssoc.tier === 'string'
      ? cloneAssociationState(rawAssoc as AssociationState)
      : createInitialAssociationState();

  const rawPlaystyle = candidate.playstyle as Partial<PlaystyleState> | undefined;
  const migratedPlaystyle: PlaystyleState =
    rawPlaystyle && typeof rawPlaystyle === 'object' && Array.isArray(rawPlaystyle.unlockedBadgeIds)
      ? clonePlaystyleState(rawPlaystyle as PlaystyleState)
      : createInitialPlaystyleState();

  // 11. Migrate KE-D22 Compliance & KE-D24 Zimbabwe Chaos (V1..V10 -> V11)
  const rawCompliance = candidate.compliance as Partial<ComplianceSystemState> | undefined;
  const migratedCompliance: ComplianceSystemState =
    rawCompliance && typeof rawCompliance === 'object' && rawCompliance.vehicles && rawCompliance.drivers
      ? cloneComplianceState(rawCompliance as ComplianceSystemState)
      : createInitialComplianceState(migratedFleet, migratedEmployees);

  const rawZimChaos = candidate.zimbabweChaos as Partial<ZimbabweChaosState> | undefined;
  const migratedZimChaos: ZimbabweChaosState =
    rawZimChaos && typeof rawZimChaos === 'object' && rawZimChaos.season && rawZimChaos.roadConditions
      ? cloneZimbabweChaosState(rawZimChaos as ZimbabweChaosState)
      : createInitialZimbabweChaosState();

  // 12. Migrate ADR-013 Open-World Driving Career Stats (V1..V11 -> V12) & KE-PLAY1 activePassengerTrip
  const rawDriving = candidate.drivingStats as Partial<DrivingCareerStats> | undefined;
  const migratedDrivingStats: DrivingCareerStats =
    rawDriving && typeof rawDriving === 'object' && typeof rawDriving.totalPlayerDrivenKm === 'number'
      ? cloneDrivingCareerStats({
          totalPlayerDrivenKm: rawDriving.totalPlayerDrivenKm,
          totalDrivingFaresUsd: Number(rawDriving.totalDrivingFaresUsd ?? 0),
          totalDrivingPassengers: Number(rawDriving.totalDrivingPassengers ?? 0),
          completedDrivingContractIds: Array.isArray(rawDriving.completedDrivingContractIds)
            ? rawDriving.completedDrivingContractIds
            : [],
          discoveredDistrictIds: Array.isArray(rawDriving.discoveredDistrictIds)
            ? rawDriving.discoveredDistrictIds
            : ['cbd'],
          mastery: cloneDrivingMasteryState(rawDriving.mastery),
          activePassengerTrip: cloneActivePassengerTrip(rawDriving.activePassengerTrip),
        })
      : createInitialDrivingCareerStats();

  const placedStructures: PlacedStructure[] = Array.isArray(candidate.placedStructures)
    ? (candidate.placedStructures as PlacedStructure[])
    : [];

  // KE-PLAY1 additive onboarding hydration: veteran V1..V12 saves hydrate completed; fresh Day 1 starts at Step 1
  const companyProfile = candidate.company as Partial<CompanyProfile>;
  const isVeteranSave =
    restoredDay > 1 ||
    (companyProfile.finances?.lifetimeRevenue ?? 0) > 0 ||
    migratedDrivingStats.totalDrivingPassengers > 0;
  const migratedOnboardingGuide = hydrateOnboardingGuideState(
    candidate.onboardingGuide as Partial<OnboardingGuideState> | undefined,
    isVeteranSave,
    restoredDay
  );

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAtIso:
      typeof candidate.savedAtIso === 'string'
        ? candidate.savedAtIso
        : new Date().toISOString(),
    slotId: typeof candidate.slotId === 'string' ? candidate.slotId : 'autosave',
    clock: candidate.clock as ClockState,
    company: candidate.company as CompanyProfile,
    rank: migratedRank,
    fleet: migratedFleet,
    routeStates: migratedRouteStates,
    employees: migratedEmployees,
    staffState: migratedStaffState,
    financeLedger: migratedFinanceLedger,
    creditFacility: migratedCreditFacility,
    competitorState: migratedCompetitorState,
    eventState: migratedEventState,
    progression: migratedProgression,
    metropolitanWorld: migratedMetroWorld,
    storyState: migratedStoryState,
    dailyOps: migratedDailyOps,
    association: migratedAssociation,
    playstyle: migratedPlaystyle,
    compliance: migratedCompliance,
    zimbabweChaos: migratedZimChaos,
    drivingStats: migratedDrivingStats,
    onboardingGuide: migratedOnboardingGuide,
    missionState:
      candidate.missionState && typeof candidate.missionState === 'object'
        ? cloneMissionSystemState(candidate.missionState as MissionSystemState)
        : undefined,
    placedStructures,
    notifications: Array.isArray(candidate.notifications)
      ? (candidate.notifications as SimNotification[])
      : [],
    passengerState: migratedPassengerState,
  };
}
