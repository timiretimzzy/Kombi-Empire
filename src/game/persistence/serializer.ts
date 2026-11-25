import { RANK_LEVEL_SPECS } from '../construction/catalog';
import type { PlacedStructure } from '../construction/manager';
import type { Employee } from '../employees/types';
import {
  createInitialRouteStates,
  type RouteRuntimeState,
} from '../routes/routeManager';
import type { ClockState } from '../simulation/clock';
import type { SimulationEngine } from '../simulation/engine';
import type {
  CommuterRankState,
  CompanyProfile,
  SimNotification,
} from '../simulation/types';
import { syncVehicleDerivedStats } from '../vehicles/catalog';
import { DEFAULT_INSTALLED_COMPONENTS } from '../vehicles/components';
import type { FleetVehicle } from '../vehicles/types';

export const SAVE_SCHEMA_VERSION = 3 as const;

export interface SaveSnapshotV3 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  savedAtIso: string;
  slotId: string;
  clock: ClockState;
  company: CompanyProfile;
  rank: CommuterRankState;
  fleet: FleetVehicle[];
  routeStates: RouteRuntimeState[];
  employees: Employee[];
  placedStructures: PlacedStructure[];
  notifications: SimNotification[];
}

export type SaveSnapshotV2 = Omit<SaveSnapshotV3, 'schemaVersion' | 'routeStates'> & {
  schemaVersion: 2;
};

export type SaveSnapshotV1 = Omit<
  SaveSnapshotV3,
  'schemaVersion' | 'placedStructures' | 'routeStates'
> & {
  schemaVersion: 1;
};

export function createSaveSnapshot(
  engine: SimulationEngine,
  slotId: string = 'autosave'
): SaveSnapshotV3 {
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
    placedStructures: snap.placedStructures,
    notifications: snap.notifications,
  };
}

export function serializeSnapshot(snapshot: SaveSnapshotV3): string {
  return JSON.stringify(snapshot);
}

/**
 * Deserializes SaveSnapshotV3 OR seamlessly migrates legacy SaveSnapshotV1 / SaveSnapshotV2
 * saves without silently discarding player progress (routes, vehicles, rank, structures).
 */
export function deserializeSnapshot(rawJson: string): SaveSnapshotV3 {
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

  if (version !== 1 && version !== 2 && version !== SAVE_SCHEMA_VERSION) {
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

  // Migrate V1/V2 -> V3 safely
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
      };
      syncVehicleDerivedStats(full);
      return full;
    }
  );

  // Merge saved routeStates with canonical 5-route catalog so migrated saves never lose corridors
  const defaultRouteStates = createInitialRouteStates();
  const savedRouteMap = new Map<string, RouteRuntimeState>();
  if (Array.isArray(candidate.routeStates)) {
    for (const item of candidate.routeStates as Partial<RouteRuntimeState>[]) {
      if (item && typeof item.routeId === 'string') {
        savedRouteMap.set(item.routeId, {
          routeId: item.routeId,
          owned: Boolean(item.owned),
          acquiredOnDay: typeof item.acquiredOnDay === 'number' ? item.acquiredOnDay : null,
          tripsCompleted: typeof item.tripsCompleted === 'number' ? item.tripsCompleted : 0,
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

  const placedStructures: PlacedStructure[] = Array.isArray(candidate.placedStructures)
    ? (candidate.placedStructures as PlacedStructure[])
    : [];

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
    employees: candidate.employees as Employee[],
    placedStructures,
    notifications: Array.isArray(candidate.notifications)
      ? (candidate.notifications as SimNotification[])
      : [],
  };
}
