import type { Employee } from '../employees/types';
import type { ClockState } from '../simulation/clock';
import type { SimulationEngine } from '../simulation/engine';
import type {
  CommuterRankState,
  CompanyProfile,
  SimNotification,
} from '../simulation/types';
import type { FleetVehicle } from '../vehicles/types';

export const SAVE_SCHEMA_VERSION = 1 as const;

export interface SaveSnapshotV1 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  savedAtIso: string;
  slotId: string;
  clock: ClockState;
  company: CompanyProfile;
  rank: CommuterRankState;
  fleet: FleetVehicle[];
  employees: Employee[];
  notifications: SimNotification[];
}

export function createSaveSnapshot(
  engine: SimulationEngine,
  slotId: string = 'autosave'
): SaveSnapshotV1 {
  const snap = engine.getSnapshot();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAtIso: new Date().toISOString(),
    slotId,
    clock: snap.clock,
    company: snap.company,
    rank: snap.rank,
    fleet: snap.fleet,
    employees: snap.employees,
    notifications: snap.notifications,
  };
}

export function serializeSnapshot(snapshot: SaveSnapshotV1): string {
  return JSON.stringify(snapshot);
}

export function deserializeSnapshot(rawJson: string): SaveSnapshotV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Save data is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Save data root must be an object.');
  }

  const candidate = parsed as Partial<SaveSnapshotV1>;
  if (candidate.schemaVersion !== SAVE_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported save schema version: ${String(candidate.schemaVersion)}`
    );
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

  return candidate as SaveSnapshotV1;
}
