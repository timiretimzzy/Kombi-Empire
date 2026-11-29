import type { MetropolitanDistrictId } from './metropolitanHarare';

/**
 * KE-LIFE1 shared runtime contract for additive OSM geography fields.
 *
 * This is an in-memory rendering/infrastructure contract, NOT Save Schema V12.
 * It carries no Three.js/DOM references and does not alter existing road
 * segment IDs or navigation topology.
 */
export type OsmFootprintKind =
  | 'shop'
  | 'house'
  | 'market'
  | 'school'
  | 'church'
  | 'warehouse'
  | 'office'
  | 'civic'
  | 'unknown';

export interface HarareOsmFootprint {
  id: string;
  osmWayId?: string;
  districtId: MetropolitanDistrictId;
  kind: OsmFootprintKind;
  /** World-locked 1:1 metre polygon from the OSM extractor. */
  polygon: readonly { x: number; z: number }[];
  name?: string;
  levels?: number;
}

export type OsmLandUseKind =
  | 'residential'
  | 'commercial'
  | 'industrial'
  | 'civic'
  | 'park'
  | 'unknown';

export interface HarareOsmLandUse {
  id: string;
  osmWayId?: string;
  districtId: MetropolitanDistrictId;
  kind: OsmLandUseKind;
  polygon: readonly { x: number; z: number }[];
  name?: string;
}

export type OsmCrossingKind = 'zebra' | 'signal' | 'uncontrolled';

export interface HarareOsmCrossing {
  id: string;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  kind: OsmCrossingKind;
  roadSegmentId?: string;
  widthMeters?: number;
}

export interface HarareOsmTrafficSignal {
  id: string;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  roadSegmentIds: readonly string[];
}

export type OsmTurnRestrictionKind = 'no_left' | 'no_right' | 'no_u_turn';

export interface HarareOsmTurnRestriction {
  id: string;
  districtId: MetropolitanDistrictId;
  fromSegmentId: string;
  toSegmentId: string;
  viaNodeId?: string;
  kind: OsmTurnRestrictionKind;
}

/** Runtime contract version for additive geography records; never a save version. */
export const HARARE_GEOGRAPHY_CONTRACT_VERSION = 1 as const;

export interface HarareGeographyRecords {
  contractVersion: typeof HARARE_GEOGRAPHY_CONTRACT_VERSION;
  osmHydrated: boolean;
  footprints: readonly HarareOsmFootprint[];
  landUse: readonly HarareOsmLandUse[];
  crossings: readonly HarareOsmCrossing[];
  trafficSignals: readonly HarareOsmTrafficSignal[];
  turnRestrictions: readonly HarareOsmTurnRestriction[];
}
