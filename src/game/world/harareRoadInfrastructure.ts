import {
  HARARE_GEOGRAPHY_CONTRACT_VERSION,
  type HarareGeographyRecords,
  type HarareOsmCrossing,
  type HarareOsmFootprint,
  type HarareOsmLandUse,
  type HarareOsmTrafficSignal,
  type HarareOsmTurnRestriction,
  type OsmCrossingKind,
  type OsmTurnRestrictionKind,
} from './harareGeographyContracts';
import {
  getHarareRoadSpeedMetadata,
  HARARE_SPEED_LIMIT_MAX_KMH,
  HARARE_SPEED_LIMIT_MIN_KMH,
} from './harareOpenWorldMap';
import { GREATER_HARARE_DISTRICTS, type MetropolitanDistrictId } from './metropolitanHarare';

/**
 * KE-LIFE1 Lane D — additive OSM road infrastructure records.
 *
 * Pure TypeScript simulation-core layer: no Three.js / DOM / Canvas imports and
 * no pseudo-random calls of any kind. All lookups are deterministic and return
 * frozen empty results before hydration or when data is absent. Nothing here
 * mutates road segment IDs, adjacency, navigation weights, save schema or
 * minimap math.
 *
 * `contractVersion` is the in-memory geography contract version (always 1),
 * never the Save Schema V12 version.
 */

export type CompactCrossingRecord = readonly [
  id: string,
  districtId: MetropolitanDistrictId,
  x: number,
  z: number,
  roadSegmentId: string
];

export type CompactTrafficSignalRecord = readonly [
  id: string,
  districtId: MetropolitanDistrictId,
  x: number,
  z: number,
  roadSegmentIds: readonly string[]
];

export type CompactTurnRestrictionRecord = readonly [
  id: string,
  districtId: MetropolitanDistrictId,
  fromSegmentId: string,
  toSegmentId: string,
  viaNodeId: string
];

export type CompactSpeedSignRecord = readonly [
  id: string,
  segmentId: string,
  districtId: MetropolitanDistrictId,
  x: number,
  z: number,
  speedLimitKmh: number
];

export interface HarareSpeedLimitSign {
  id: string;
  segmentId: string;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  speedLimitKmh: number;
}

export interface HarareInfrastructureProvenance {
  generatedBy: string;
  source: string;
  manifestPbfMd5: string;
  sectorCount: number;
  segmentCount: number;
  derivation: Readonly<Record<string, string>>;
}

export interface HarareRoadInfrastructureJson {
  contractVersion: number;
  osmHydrated: boolean;
  provenance?: HarareInfrastructureProvenance;
  footprints?: readonly HarareOsmFootprint[];
  landUse?: readonly HarareOsmLandUse[];
  crossings?: readonly CompactCrossingRecord[];
  trafficSignals?: readonly CompactTrafficSignalRecord[];
  turnRestrictions?: readonly CompactTurnRestrictionRecord[];
  speedLimits?: {
    byDistrict?: Readonly<Record<string, Readonly<Record<string, number>>>>;
    byOsmHighway?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  };
  speedSigns?: readonly CompactSpeedSignRecord[];
}

export interface HarareRoadInfrastructureState extends HarareGeographyRecords {
  provenance: HarareInfrastructureProvenance | null;
  speedLimits: {
    byDistrict: Readonly<Record<string, Readonly<Record<string, number>>>>;
    byOsmHighway: Readonly<Record<string, Readonly<Record<string, number>>>>;
  };
  speedSigns: readonly HarareSpeedLimitSign[];
  /** Deterministic count of records rejected by validation during hydration. */
  rejectedRecordCount: number;
}

const DISTRICT_IDS = new Set<string>(GREATER_HARARE_DISTRICTS.map((d) => d.id));
const CROSSING_KINDS = new Set<string>(['zebra', 'signal', 'uncontrolled']);
const TURN_RESTRICTION_KINDS = new Set<string>(['no_left', 'no_right', 'no_u_turn']);
const DERIVED_CROSSING_KIND: OsmCrossingKind = 'uncontrolled';
const DERIVED_RESTRICTION_KIND: OsmTurnRestrictionKind = 'no_u_turn';

const EMPTY_RECORDS: readonly never[] = Object.freeze([]);
const EMPTY_COUNTS: Readonly<Record<string, Readonly<Record<string, number>>>> = Object.freeze({});

function emptyState(): HarareRoadInfrastructureState {
  return {
    contractVersion: HARARE_GEOGRAPHY_CONTRACT_VERSION,
    osmHydrated: false,
    footprints: EMPTY_RECORDS,
    landUse: EMPTY_RECORDS,
    crossings: EMPTY_RECORDS,
    trafficSignals: EMPTY_RECORDS,
    turnRestrictions: EMPTY_RECORDS,
    provenance: null,
    speedLimits: Object.freeze({ byDistrict: EMPTY_COUNTS, byOsmHighway: EMPTY_COUNTS }),
    speedSigns: EMPTY_RECORDS,
    rejectedRecordCount: 0,
  };
}

let state: HarareRoadInfrastructureState = emptyState();

type RecordIndex<T> = Map<string, readonly T[]>;
let footprintsByDistrict: RecordIndex<HarareOsmFootprint> = new Map();
let footprintsById = new Map<string, HarareOsmFootprint>();
let landUseByDistrict: RecordIndex<HarareOsmLandUse> = new Map();
let crossingsByDistrict: RecordIndex<HarareOsmCrossing> = new Map();
let crossingsBySegment: RecordIndex<HarareOsmCrossing> = new Map();
let signalsByDistrict: RecordIndex<HarareOsmTrafficSignal> = new Map();
let signalsBySegment: RecordIndex<HarareOsmTrafficSignal> = new Map();
let restrictionsByDistrict: RecordIndex<HarareOsmTurnRestriction> = new Map();
let restrictionsBySegment: RecordIndex<HarareOsmTurnRestriction> = new Map();
let speedSignsByDistrict: RecordIndex<HarareSpeedLimitSign> = new Map();
let speedSignBySegment = new Map<string, HarareSpeedLimitSign>();

function isFiniteCoord(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z);
}

function isDistrict(value: string): value is MetropolitanDistrictId {
  return DISTRICT_IDS.has(value);
}

function addToIndex<T>(index: RecordIndex<T>, key: string, record: T): void {
  const existing = index.get(key);
  if (existing) {
    (existing as T[]).push(record);
  } else {
    index.set(key, [record]);
  }
}

/**
 * Validates shared-contract geography records without touching road topology.
 * Returns human-readable issue strings; an empty array means fully consistent.
 */
export function validateHarareGeographyRecords(records: HarareGeographyRecords): string[] {
  const issues: string[] = [];
  const seenIds = new Set<string>();

  const checkId = (family: string, id: string): void => {
    if (!id || seenIds.has(id)) issues.push(`${family}: missing or duplicate id '${id}'`);
    else seenIds.add(id);
  };
  const checkDistrict = (family: string, districtId: string): void => {
    if (!isDistrict(districtId)) issues.push(`${family}: unknown district '${districtId}'`);
  };
  const checkPolygon = (family: string, polygon: readonly { x: number; z: number }[]): void => {
    if (polygon.length < 3) issues.push(`${family}: polygon has fewer than 3 vertices`);
    for (const p of polygon) {
      if (!isFiniteCoord(p.x, p.z)) issues.push(`${family}: non-finite polygon vertex`);
    }
  };

  for (const f of records.footprints) {
    checkId('footprint', f.id);
    checkDistrict('footprint', f.districtId);
    checkPolygon('footprint', f.polygon);
    if (f.levels !== undefined && (!Number.isFinite(f.levels) || f.levels <= 0)) {
      issues.push(`footprint: invalid levels on '${f.id}'`);
    }
  }
  for (const lu of records.landUse) {
    checkId('landUse', lu.id);
    checkDistrict('landUse', lu.districtId);
    checkPolygon('landUse', lu.polygon);
  }
  for (const c of records.crossings) {
    checkId('crossing', c.id);
    checkDistrict('crossing', c.districtId);
    if (!isFiniteCoord(c.x, c.z)) issues.push(`crossing: non-finite coordinate on '${c.id}'`);
    if (!CROSSING_KINDS.has(c.kind)) issues.push(`crossing: invalid kind '${c.kind}'`);
    if (c.roadSegmentId !== undefined && c.roadSegmentId.length === 0) {
      issues.push(`crossing: empty roadSegmentId on '${c.id}'`);
    }
    if (c.widthMeters !== undefined && (!Number.isFinite(c.widthMeters) || c.widthMeters <= 0)) {
      issues.push(`crossing: invalid widthMeters on '${c.id}'`);
    }
  }
  for (const s of records.trafficSignals) {
    checkId('trafficSignal', s.id);
    checkDistrict('trafficSignal', s.districtId);
    if (!isFiniteCoord(s.x, s.z)) issues.push(`trafficSignal: non-finite coordinate on '${s.id}'`);
    if (s.roadSegmentIds.length === 0) {
      issues.push(`trafficSignal: no road segment references on '${s.id}'`);
    }
    if (s.roadSegmentIds.some((id) => !id)) {
      issues.push(`trafficSignal: empty road segment reference on '${s.id}'`);
    }
  }
  for (const r of records.turnRestrictions) {
    checkId('turnRestriction', r.id);
    checkDistrict('turnRestriction', r.districtId);
    if (!r.fromSegmentId || !r.toSegmentId) {
      issues.push(`turnRestriction: missing segment reference on '${r.id}'`);
    }
    if (r.fromSegmentId === r.toSegmentId) {
      issues.push(`turnRestriction: self-loop on '${r.id}'`);
    }
    if (!TURN_RESTRICTION_KINDS.has(r.kind)) {
      issues.push(`turnRestriction: invalid kind '${r.kind}'`);
    }
  }
  return issues;
}

function resetIndexes(): void {
  footprintsByDistrict = new Map();
  footprintsById = new Map();
  landUseByDistrict = new Map();
  crossingsByDistrict = new Map();
  crossingsBySegment = new Map();
  signalsByDistrict = new Map();
  signalsBySegment = new Map();
  restrictionsByDistrict = new Map();
  restrictionsBySegment = new Map();
  speedSignsByDistrict = new Map();
  speedSignBySegment = new Map();
}

/** Restores the safe, deterministic empty state (used before hydration). */
export function resetHarareRoadInfrastructure(): void {
  state = emptyState();
  resetIndexes();
}

/**
 * Hydrates additive infrastructure records from already-parsed JSON (browser
 * `fetch` or Node test harness). Invalid records are skipped deterministically.
 * Re-hydrating the same payload always yields byte-identical lookup results.
 */
export function hydrateHarareRoadInfrastructure(data: HarareRoadInfrastructureJson): void {
  resetIndexes();
  let rejected = 0;
  if (!data || data.contractVersion !== HARARE_GEOGRAPHY_CONTRACT_VERSION) {
    state = { ...emptyState(), rejectedRecordCount: 1 };
    return;
  }

  const footprints: HarareOsmFootprint[] = [];
  for (const raw of data.footprints ?? []) {
    if (!raw || !raw.id || !isDistrict(raw.districtId) || !raw.polygon || raw.polygon.length < 3) {
      rejected += 1;
      continue;
    }
    footprints.push(raw);
    addToIndex(footprintsByDistrict, raw.districtId, raw);
    footprintsById.set(raw.id, raw);
  }

  const landUse: HarareOsmLandUse[] = [];
  for (const raw of data.landUse ?? []) {
    if (!raw || !raw.id || !isDistrict(raw.districtId) || !raw.polygon || raw.polygon.length < 3) {
      rejected += 1;
      continue;
    }
    landUse.push(raw);
    addToIndex(landUseByDistrict, raw.districtId, raw);
  }

  const crossings: HarareOsmCrossing[] = [];
  for (const raw of data.crossings ?? []) {
    if (
      !Array.isArray(raw) || !raw[0] || !isDistrict(raw[1]) ||
      !isFiniteCoord(raw[2], raw[3]) || !raw[4]
    ) {
      rejected += 1;
      continue;
    }
    const record: HarareOsmCrossing = {
      id: raw[0],
      districtId: raw[1],
      x: raw[2],
      z: raw[3],
      kind: DERIVED_CROSSING_KIND,
      roadSegmentId: raw[4],
    };
    crossings.push(record);
    addToIndex(crossingsByDistrict, record.districtId, record);
    addToIndex(crossingsBySegment, raw[4] as string, record);
  }

  const trafficSignals: HarareOsmTrafficSignal[] = [];
  for (const raw of data.trafficSignals ?? []) {
    const segmentIds = raw && Array.isArray(raw[4]) ? raw[4].filter((id) => Boolean(id)) : [];
    if (!raw || !raw[0] || !isDistrict(raw[1]) || !isFiniteCoord(raw[2], raw[3]) || segmentIds.length === 0) {
      rejected += 1;
      continue;
    }
    const record: HarareOsmTrafficSignal = {
      id: raw[0],
      districtId: raw[1],
      x: raw[2],
      z: raw[3],
      roadSegmentIds: Object.freeze([...segmentIds]),
    };
    trafficSignals.push(record);
    addToIndex(signalsByDistrict, record.districtId, record);
    for (const segmentId of record.roadSegmentIds) addToIndex(signalsBySegment, segmentId, record);
  }

  const turnRestrictions: HarareOsmTurnRestriction[] = [];
  for (const raw of data.turnRestrictions ?? []) {
    if (
      !raw || !raw[0] || !isDistrict(raw[1]) || !raw[2] || !raw[3] ||
      raw[2] === raw[3] || !raw[4]
    ) {
      rejected += 1;
      continue;
    }
    const record: HarareOsmTurnRestriction = {
      id: raw[0],
      districtId: raw[1],
      fromSegmentId: raw[2],
      toSegmentId: raw[3],
      viaNodeId: raw[4],
      kind: DERIVED_RESTRICTION_KIND,
    };
    turnRestrictions.push(record);
    addToIndex(restrictionsByDistrict, record.districtId, record);
    addToIndex(restrictionsBySegment, record.fromSegmentId, record);
    addToIndex(restrictionsBySegment, record.toSegmentId, record);
  }

  const speedSigns: HarareSpeedLimitSign[] = [];
  for (const raw of data.speedSigns ?? []) {
    if (
      !raw || !raw[0] || !raw[1] || !isDistrict(raw[2]) || !isFiniteCoord(raw[3], raw[4]) ||
      !Number.isFinite(raw[5]) || raw[5] < HARARE_SPEED_LIMIT_MIN_KMH ||
      raw[5] > HARARE_SPEED_LIMIT_MAX_KMH
    ) {
      rejected += 1;
      continue;
    }
    const record: HarareSpeedLimitSign = {
      id: raw[0],
      segmentId: raw[1],
      districtId: raw[2],
      x: raw[3],
      z: raw[4],
      speedLimitKmh: raw[5],
    };
    speedSigns.push(record);
    addToIndex(speedSignsByDistrict, record.districtId, record);
    speedSignBySegment.set(record.segmentId, record);
  }

  const seenIds = new Set<string>();
  for (const record of [
    ...footprints,
    ...landUse,
    ...crossings,
    ...trafficSignals,
    ...turnRestrictions,
    ...speedSigns,
  ]) {
    if (seenIds.has(record.id)) rejected += 1;
    seenIds.add(record.id);
  }

  state = {
    contractVersion: HARARE_GEOGRAPHY_CONTRACT_VERSION,
    osmHydrated: data.osmHydrated === true,
    footprints: Object.freeze(footprints),
    landUse: Object.freeze(landUse),
    crossings: Object.freeze(crossings),
    trafficSignals: Object.freeze(trafficSignals),
    turnRestrictions: Object.freeze(turnRestrictions),
    provenance: data.provenance ?? null,
    speedLimits: Object.freeze({
      byDistrict: data.speedLimits?.byDistrict ?? EMPTY_COUNTS,
      byOsmHighway: data.speedLimits?.byOsmHighway ?? EMPTY_COUNTS,
    }),
    speedSigns: Object.freeze(speedSigns),
    rejectedRecordCount: rejected,
  };
}

/** Full additive record view. Safe to call before hydration. */
export function getHarareGeographyRecords(): HarareGeographyRecords {
  return state;
}

/** Full additive state including speed-limit sign metadata and provenance. */
export function getHarareRoadInfrastructureState(): HarareRoadInfrastructureState {
  return state;
}

function forDistrict<T>(index: RecordIndex<T>, districtId: MetropolitanDistrictId): readonly T[] {
  return index.get(districtId) ?? EMPTY_RECORDS;
}

export function getFootprintsByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareOsmFootprint[] {
  return forDistrict(footprintsByDistrict, districtId);
}

export function getFootprintById(id: string): HarareOsmFootprint | null {
  return footprintsById.get(id) ?? null;
}

export function getLandUseByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareOsmLandUse[] {
  return forDistrict(landUseByDistrict, districtId);
}

export function getCrossingsByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareOsmCrossing[] {
  return forDistrict(crossingsByDistrict, districtId);
}

export function getCrossingsBySegmentId(segmentId: string): readonly HarareOsmCrossing[] {
  return crossingsBySegment.get(segmentId) ?? EMPTY_RECORDS;
}

export function getTrafficSignalsByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareOsmTrafficSignal[] {
  return forDistrict(signalsByDistrict, districtId);
}

export function getTrafficSignalsBySegmentId(segmentId: string): readonly HarareOsmTrafficSignal[] {
  return signalsBySegment.get(segmentId) ?? EMPTY_RECORDS;
}

export function getTurnRestrictionsByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareOsmTurnRestriction[] {
  return forDistrict(restrictionsByDistrict, districtId);
}

export function getTurnRestrictionsBySegmentId(
  segmentId: string
): readonly HarareOsmTurnRestriction[] {
  return restrictionsBySegment.get(segmentId) ?? EMPTY_RECORDS;
}

export function getSpeedSignsByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareSpeedLimitSign[] {
  return forDistrict(speedSignsByDistrict, districtId);
}

export function getSpeedSignBySegmentId(segmentId: string): HarareSpeedLimitSign | null {
  return speedSignBySegment.get(segmentId) ?? null;
}

/**
 * Additive speed-limit resolution: an explicit OSM maxspeed sign record wins;
 * otherwise the unchanged hydrated road segment speed is used. Null when no
 * data is available — never a fabricated default.
 */
export function resolveHarareSegmentSpeedLimit(segmentId: string): number | null {
  const sign = speedSignBySegment.get(segmentId);
  if (sign) return sign.speedLimitKmh;
  return getHarareRoadSpeedMetadata(segmentId)?.speedLimitKmh ?? null;
}

/** Districts that have at least one additive infrastructure record. */
export function getHarareInfrastructureDistrictCoverage(): readonly MetropolitanDistrictId[] {
  const covered = new Set<MetropolitanDistrictId>();
  const collect = <T extends { districtId: MetropolitanDistrictId }>(index: RecordIndex<T>): void => {
    for (const key of index.keys()) if (isDistrict(key)) covered.add(key);
  };
  collect(footprintsByDistrict);
  collect(landUseByDistrict);
  collect(crossingsByDistrict);
  collect(signalsByDistrict);
  collect(restrictionsByDistrict);
  collect(speedSignsByDistrict);
  return Object.freeze([...covered]);
}

/** Compact deterministic summary used by G6 evidence and HUD/enforcement consumers. */
export function getHarareInfrastructureSummary(): Readonly<Record<string, number>> {
  return Object.freeze({
    contractVersion: HARARE_GEOGRAPHY_CONTRACT_VERSION,
    footprints: state.footprints.length,
    landUse: state.landUse.length,
    crossings: state.crossings.length,
    trafficSignals: state.trafficSignals.length,
    turnRestrictions: state.turnRestrictions.length,
    speedSigns: state.speedSigns.length,
    rejectedRecords: state.rejectedRecordCount,
    districtsCovered: getHarareInfrastructureDistrictCoverage().length,
  });
}
