import type { MetropolitanDistrictId } from './metropolitanHarare';

/**
 * Geographically Authentic Open-World Greater Harare Road Network (ADR-013)
 * -------------------------------------------------------------------------
 * Anchored on real Harare, Zimbabwe GPS coordinates:
 *   Origin (0, 0) = Harare CBD Central Rank / Samora Machel & Julius Nyerere (-17.8292°, 31.0522°)
 *   World Coordinate System: +X = East, -Z = North, +Z = South (Three.js Y-up right-handed)
 *   Scale: 1:4 metropolitan compression (1 real km ≈ 250 m navigable world meters;
 *          full Greater Harare footprint ≈ 6,000 m E-W × 5,200 m N-S across all 16 districts).
 *
 * Pure TypeScript domain module — ZERO Three.js/DOM/Canvas imports.
 */

export const HARARE_ORIGIN_LAT = -17.8292;
export const HARARE_ORIGIN_LON = 31.0522;
/** 1 degree latitude ≈ 111.1 km -> at 1:4 compression = 27,775 m/deg */
export const METERS_PER_DEG_LAT = 27775;
/** At -17.83° lat, cos(lat) ≈ 0.952 -> 1 degree longitude ≈ 105.77 km -> at 1:4 compression = 26,440 m/deg */
export const METERS_PER_DEG_LON = 26440;

export function gpsToHarareMeters(lat: number, lon: number): { x: number; z: number } {
  const x = Number(((lon - HARARE_ORIGIN_LON) * METERS_PER_DEG_LON).toFixed(1));
  const z = Number(((HARARE_ORIGIN_LAT - lat) * METERS_PER_DEG_LAT).toFixed(1));
  return { x, z };
}

export type OpenRoadClass = 'highway' | 'arterial' | 'cbd_avenue' | 'suburban' | 'rank_access';

export interface OpenWorldNode {
  id: string;
  label: string;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  lat: number;
  lon: number;
  isRoundabout?: boolean;
  roundaboutRadius?: number;
  hasTrafficRobot?: boolean;
}

export interface OpenWorldRoadSegment {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  roadClass: OpenRoadClass;
  districtId: MetropolitanDistrictId;
  /** Full paved carriageway width in meters (both directions combined) */
  widthMeters: number;
  /** Speed limit in km/h (used by ZRP enforcement & AI traffic) */
  speedLimitKmh: number;
  /** Surface wear 0 (pristine) .. 1 (heavily cracked & potholed) */
  surfaceWear: number;
  /** Intermediate polyline control points in world meters (excludes endpoints) */
  controlPoints: readonly { x: number; z: number }[];
  /** Computed length in meters */
  lengthMeters: number;
  /** Pre-sampled polyline points from start to end */
  points: readonly { x: number; z: number }[];
}

export type HararePoiKind =
  | 'rank_bay'
  | 'bus_stop'
  | 'fuel_station'
  | 'workshop'
  | 'dealership'
  | 'zrp_checkpoint';

export interface HarareWorldPoi {
  id: string;
  kind: HararePoiKind;
  name: string;
  districtId: MetropolitanDistrictId;
  routeId?: string;
  x: number;
  z: number;
  headingRad: number;
  radiusMeters: number;
}

export interface HararePotholeHazard {
  id: string;
  segmentId: string;
  districtId: MetropolitanDistrictId;
  x: number;
  z: number;
  radius: number;
  severity: number; // 0.35 .. 1.0
}

export interface RoadSurfaceSample {
  onRoad: boolean;
  onShoulder: boolean;
  distanceFromCenter: number;
  signedLateralOffset: number; // negative = left of forward segment direction
  segment: OpenWorldRoadSegment;
  pointOnCenterline: { x: number; z: number };
  tangent: { x: number; z: number };
  surfaceFriction: number;
  surfaceWear: number;
  speedLimitKmh: number;
  districtId: MetropolitanDistrictId;
}

interface RawNodeDef {
  id: string;
  label: string;
  districtId: MetropolitanDistrictId;
  lat: number;
  lon: number;
  isRoundabout?: boolean;
  roundaboutRadius?: number;
  hasTrafficRobot?: boolean;
}

/**
 * Real GPS-anchored Harare CBD grid & all 16 Greater Harare metropolitan districts.
 * Bearings and relative separations match real Harare geography.
 */
const RAW_HARARE_NODES: readonly RawNodeDef[] = [
  // --- HARARE CBD STREET GRID (Samora Machel, Jason Moyo, Robert Mugabe, Julius Nyerere, Chinhoyi, 2nd St, 4th St) ---
  { id: 'cbd_rank', label: 'Harare Central Rank (Copacabana / Market Sq)', districtId: 'cbd', lat: -17.8312, lon: 31.0462, hasTrafficRobot: true },
  { id: 'cbd_chinhoyi_samora', label: 'Chinhoyi St & Samora Machel Ave', districtId: 'cbd', lat: -17.8266, lon: 31.0462, hasTrafficRobot: true },
  { id: 'cbd_nyerere_samora', label: 'Julius Nyerere Way & Samora Machel Ave', districtId: 'cbd', lat: -17.8266, lon: 31.0518, hasTrafficRobot: true },
  { id: 'cbd_second_samora', label: 'Sam Nujoma (2nd St) & Samora Machel Ave', districtId: 'cbd', lat: -17.8266, lon: 31.0566, hasTrafficRobot: true },
  { id: 'cbd_fourth_samora', label: 'Fourth St (Simon Muzenda) & Samora Machel', districtId: 'cbd', lat: -17.8266, lon: 31.0620, hasTrafficRobot: true },

  { id: 'cbd_nyerere_jason', label: 'Julius Nyerere & Jason Moyo Ave', districtId: 'cbd', lat: -17.8312, lon: 31.0518, hasTrafficRobot: true },
  { id: 'cbd_second_jason', label: 'Second St & Jason Moyo Ave', districtId: 'cbd', lat: -17.8312, lon: 31.0566, hasTrafficRobot: true },
  { id: 'cbd_fourth_terminus', label: 'Fourth Street Commuter Terminus', districtId: 'cbd', lat: -17.8312, lon: 31.0620, hasTrafficRobot: true },

  { id: 'cbd_chinhoyi_mugabe', label: 'Chinhoyi St & Robert Mugabe Rd', districtId: 'cbd', lat: -17.8358, lon: 31.0462, hasTrafficRobot: true },
  { id: 'cbd_nyerere_mugabe', label: 'Julius Nyerere & Robert Mugabe Rd', districtId: 'cbd', lat: -17.8358, lon: 31.0518, hasTrafficRobot: true },
  { id: 'cbd_fourth_mugabe', label: 'Fourth St & Robert Mugabe Rd', districtId: 'cbd', lat: -17.8358, lon: 31.0620, hasTrafficRobot: true },

  // --- SOUTH CORRIDOR: SIMON MAZORODZE RD -> MBARE, SOUTHERTON, HIGHFIELD, GLEN VIEW, BUDIRIRO ---
  { id: 'mbare_roundabout', label: 'Mbare Musika Roundabout (Simon Mazorodze)', districtId: 'mbare', lat: -17.8565, lon: 31.0445, isRoundabout: true, roundaboutRadius: 15 },
  { id: 'mbare_musika', label: 'Mbare Musika Terminus', districtId: 'mbare', lat: -17.8620, lon: 31.0410, hasTrafficRobot: true },
  { id: 'southerton_jct', label: 'Southerton Industrial (Highfield Rd)', districtId: 'southerton', lat: -17.8685, lon: 31.0155, hasTrafficRobot: true },
  { id: 'highfield_machipisa', label: 'Highfield Machipisa Rank', districtId: 'highfield', lat: -17.8895, lon: 30.9965, isRoundabout: true, roundaboutRadius: 13 },
  { id: 'willowvale_jct', label: 'Willowvale & High Glen Rd', districtId: 'glen_view', lat: -17.8980, lon: 30.9740, hasTrafficRobot: true },
  { id: 'glen_view_area8', label: 'Glen View Area 8 Terminus', districtId: 'glen_view', lat: -17.9055, lon: 30.9540 },
  { id: 'budiriro_terminus', label: 'Budiriro 5 Terminus (Patrenda Way)', districtId: 'budiriro', lat: -17.9010, lon: 30.9165 },

  // --- SOUTH-EAST CORRIDOR: SEKE HIGHWAY -> CHITUNGWIZA ---
  { id: 'seke_graniteside', label: 'Seke Rd / Graniteside Interchange', districtId: 'mbare', lat: -17.8540, lon: 31.0615, hasTrafficRobot: true },
  { id: 'seke_hatfield', label: 'Seke Highway (Hatfield / Airport Turnoff)', districtId: 'chitungwiza', lat: -17.8960, lon: 31.0730, hasTrafficRobot: true },
  { id: 'seke_manyame', label: 'Manyame River Bridge (Seke Highway)', districtId: 'chitungwiza', lat: -17.9460, lon: 31.0790 },
  { id: 'chitungwiza_makoni', label: 'Chitungwiza Makoni / Town Centre Rank', districtId: 'chitungwiza', lat: -17.9890, lon: 31.0785, isRoundabout: true, roundaboutRadius: 14 },

  // --- WEST CORRIDOR: SAMORA MACHEL WEST / BULAWAYO RD (A5) -> WARREN PARK, KUWADZANA, DZIVARASEKWA ---
  { id: 'belvedere_jct', label: 'Samora Machel West / Belvedere', districtId: 'warren_park', lat: -17.8295, lon: 31.0155, hasTrafficRobot: true },
  { id: 'warren_park_roundabout', label: 'Warren Park D Roundabout (Bulawayo Rd)', districtId: 'warren_park', lat: -17.8355, lon: 30.9850, isRoundabout: true, roundaboutRadius: 14 },
  { id: 'kuwadzana_terminus', label: 'Kuwadzana Extension Terminus (Bulawayo Rd)', districtId: 'kuwadzana', lat: -17.8325, lon: 30.9355 },
  { id: 'dzivarasekwa_terminus', label: 'Dzivarasekwa Terminus (Kirkman Rd)', districtId: 'dzivarasekwa', lat: -17.8015, lon: 30.9395 },

  // --- NORTH-WEST CORRIDOR: LOMAGUNDI RD -> AVONDALE WEST / WESTGATE ---
  { id: 'avondale_west', label: 'Lomagundi Rd & Nemakonde Way', districtId: 'avondale', lat: -17.8015, lon: 31.0145, hasTrafficRobot: true },
  { id: 'westgate_roundabout', label: 'Westgate Shopping Centre Roundabout', districtId: 'westgate', lat: -17.7745, lon: 30.9685, isRoundabout: true, roundaboutRadius: 15 },

  // --- NORTH CORRIDOR: SECOND ST EXT & BORROWDALE RD -> AVONDALE, MOUNT PLEASANT (UZ), BORROWDALE ---
  { id: 'avondale_plaza', label: 'Avondale Shops (King George Rd)', districtId: 'avondale', lat: -17.7985, lon: 31.0385, hasTrafficRobot: true },
  { id: 'mount_pleasant_uz', label: 'Mount Pleasant / University of Zimbabwe', districtId: 'mount_pleasant', lat: -17.7785, lon: 31.0540, hasTrafficRobot: true },
  { id: 'newlands_jct', label: 'Enterprise Rd & Newlands', districtId: 'borrowdale', lat: -17.8080, lon: 31.0810, hasTrafficRobot: true },
  { id: 'borrowdale_village', label: "Borrowdale Village (Sam Levy's)", districtId: 'borrowdale', lat: -17.7565, lon: 31.1045, isRoundabout: true, roundaboutRadius: 14 },

  // --- EAST CORRIDOR: MUTARE RD (A3) -> MSASA, MABVUKU, TAFARA ---
  { id: 'eastlea_mutare', label: 'Samora Machel East / Mutare Rd (Msasa)', districtId: 'mabvuku', lat: -17.8325, lon: 31.1085, hasTrafficRobot: true },
  { id: 'mabvuku_turnoff', label: 'Mabvuku Terminus (Mutare Rd)', districtId: 'mabvuku', lat: -17.8350, lon: 31.1745, hasTrafficRobot: true },
  { id: 'tafara_terminus', label: 'Tafara Outer Terminus', districtId: 'tafara', lat: -17.8260, lon: 31.2015 },
];

interface RawRoadDef {
  id: string;
  name: string;
  from: string;
  to: string;
  roadClass: OpenRoadClass;
  districtId: MetropolitanDistrictId;
  speedLimitKmh: number;
  surfaceWear: number;
  midCurve?: { lat: number; lon: number }[];
}

const RAW_HARARE_ROADS: readonly RawRoadDef[] = [
  // CBD East-West Avenues
  { id: 'rd_samora_w', name: 'Samora Machel Ave', from: 'cbd_chinhoyi_samora', to: 'cbd_nyerere_samora', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.28 },
  { id: 'rd_samora_c', name: 'Samora Machel Ave', from: 'cbd_nyerere_samora', to: 'cbd_second_samora', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.25 },
  { id: 'rd_samora_e', name: 'Samora Machel Ave', from: 'cbd_second_samora', to: 'cbd_fourth_samora', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.26 },
  { id: 'rd_jason_w', name: 'Jason Moyo Ave', from: 'cbd_rank', to: 'cbd_nyerere_jason', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 45, surfaceWear: 0.34 },
  { id: 'rd_jason_c', name: 'Jason Moyo Ave', from: 'cbd_nyerere_jason', to: 'cbd_second_jason', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 45, surfaceWear: 0.30 },
  { id: 'rd_jason_e', name: 'Jason Moyo Ave', from: 'cbd_second_jason', to: 'cbd_fourth_terminus', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 45, surfaceWear: 0.32 },
  { id: 'rd_mugabe_w', name: 'Robert Mugabe Rd', from: 'cbd_chinhoyi_mugabe', to: 'cbd_nyerere_mugabe', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 45, surfaceWear: 0.38 },
  { id: 'rd_mugabe_e', name: 'Robert Mugabe Rd', from: 'cbd_nyerere_mugabe', to: 'cbd_fourth_mugabe', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.34 },

  // CBD North-South Streets
  { id: 'rd_chinhoyi_n', name: 'Chinhoyi Street', from: 'cbd_chinhoyi_samora', to: 'cbd_rank', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 45, surfaceWear: 0.36 },
  { id: 'rd_chinhoyi_s', name: 'Chinhoyi Street', from: 'cbd_rank', to: 'cbd_chinhoyi_mugabe', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 45, surfaceWear: 0.40 },
  { id: 'rd_nyerere_n', name: 'Julius Nyerere Way', from: 'cbd_nyerere_samora', to: 'cbd_nyerere_jason', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.30 },
  { id: 'rd_nyerere_s', name: 'Julius Nyerere Way', from: 'cbd_nyerere_jason', to: 'cbd_nyerere_mugabe', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.34 },
  { id: 'rd_second_cbd', name: 'Sam Nujoma (2nd St)', from: 'cbd_second_samora', to: 'cbd_second_jason', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.24 },
  { id: 'rd_fourth_n', name: 'Fourth Street (Simon Muzenda)', from: 'cbd_fourth_samora', to: 'cbd_fourth_terminus', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.32 },
  { id: 'rd_fourth_s', name: 'Fourth Street', from: 'cbd_fourth_terminus', to: 'cbd_fourth_mugabe', roadClass: 'cbd_avenue', districtId: 'cbd', speedLimitKmh: 50, surfaceWear: 0.35 },

  // South Arterial: Simon Mazorodze Rd -> Mbare -> Southerton -> Highfield -> Glen View -> Budiriro
  { id: 'rd_mazorodze_cbd', name: 'Simon Mazorodze Rd', from: 'cbd_nyerere_mugabe', to: 'mbare_roundabout', roadClass: 'arterial', districtId: 'mbare', speedLimitKmh: 60, surfaceWear: 0.56, midCurve: [{ lat: -17.8465, lon: 31.0485 }] },
  { id: 'rd_mbare_musika', name: 'Mbare Musika Rd', from: 'mbare_roundabout', to: 'mbare_musika', roadClass: 'suburban', districtId: 'mbare', speedLimitKmh: 50, surfaceWear: 0.68 },
  { id: 'rd_highfield_1', name: 'Highfield Rd', from: 'mbare_roundabout', to: 'southerton_jct', roadClass: 'arterial', districtId: 'southerton', speedLimitKmh: 60, surfaceWear: 0.58, midCurve: [{ lat: -17.8615, lon: 31.0305 }] },
  { id: 'rd_highfield_2', name: 'Highfield Rd', from: 'southerton_jct', to: 'highfield_machipisa', roadClass: 'arterial', districtId: 'highfield', speedLimitKmh: 60, surfaceWear: 0.64 },
  { id: 'rd_willowvale', name: 'Willowvale Rd', from: 'highfield_machipisa', to: 'willowvale_jct', roadClass: 'arterial', districtId: 'glen_view', speedLimitKmh: 60, surfaceWear: 0.62 },
  { id: 'rd_highglen_gv', name: 'High Glen Rd', from: 'willowvale_jct', to: 'glen_view_area8', roadClass: 'suburban', districtId: 'glen_view', speedLimitKmh: 50, surfaceWear: 0.65 },
  { id: 'rd_patrenda_bud', name: 'Patrenda Way (Budiriro)', from: 'glen_view_area8', to: 'budiriro_terminus', roadClass: 'suburban', districtId: 'budiriro', speedLimitKmh: 50, surfaceWear: 0.68, midCurve: [{ lat: -17.9040, lon: 30.9355 }] },

  // South-East Arterial: Seke Highway -> Chitungwiza
  { id: 'rd_seke_cbd', name: 'Seke Road (Graniteside)', from: 'cbd_fourth_mugabe', to: 'seke_graniteside', roadClass: 'arterial', districtId: 'mbare', speedLimitKmh: 60, surfaceWear: 0.48 },
  { id: 'rd_mbare_seke_link', name: 'Cripps Rd Connector', from: 'mbare_roundabout', to: 'seke_graniteside', roadClass: 'suburban', districtId: 'mbare', speedLimitKmh: 50, surfaceWear: 0.54 },
  { id: 'rd_seke_hwy_1', name: 'Seke Highway', from: 'seke_graniteside', to: 'seke_hatfield', roadClass: 'highway', districtId: 'chitungwiza', speedLimitKmh: 80, surfaceWear: 0.44, midCurve: [{ lat: -17.8750, lon: 31.0675 }] },
  { id: 'rd_seke_hwy_2', name: 'Seke Highway', from: 'seke_hatfield', to: 'seke_manyame', roadClass: 'highway', districtId: 'chitungwiza', speedLimitKmh: 80, surfaceWear: 0.48 },
  { id: 'rd_seke_hwy_3', name: 'Seke Highway (Chitungwiza)', from: 'seke_manyame', to: 'chitungwiza_makoni', roadClass: 'highway', districtId: 'chitungwiza', speedLimitKmh: 70, surfaceWear: 0.55 },

  // West Arterial: Samora Machel West / Bulawayo Rd (A5) -> Warren Park, Kuwadzana, Dzivarasekwa
  { id: 'rd_samora_west_1', name: 'Samora Machel Ave West', from: 'cbd_chinhoyi_samora', to: 'belvedere_jct', roadClass: 'arterial', districtId: 'warren_park', speedLimitKmh: 60, surfaceWear: 0.40 },
  { id: 'rd_bulawayo_wp', name: 'Bulawayo Rd (A5)', from: 'belvedere_jct', to: 'warren_park_roundabout', roadClass: 'highway', districtId: 'warren_park', speedLimitKmh: 70, surfaceWear: 0.46 },
  { id: 'rd_bulawayo_kuw', name: 'Bulawayo Rd (Kuwadzana)', from: 'warren_park_roundabout', to: 'kuwadzana_terminus', roadClass: 'highway', districtId: 'kuwadzana', speedLimitKmh: 80, surfaceWear: 0.52 },
  { id: 'rd_kirkman_dz', name: 'Kirkman Road (Dzivarasekwa)', from: 'warren_park_roundabout', to: 'dzivarasekwa_terminus', roadClass: 'suburban', districtId: 'dzivarasekwa', speedLimitKmh: 60, surfaceWear: 0.58, midCurve: [{ lat: -17.8180, lon: 30.9620 }] },
  { id: 'rd_lytton_link', name: 'Lytton / Kambuzuma Link', from: 'southerton_jct', to: 'warren_park_roundabout', roadClass: 'suburban', districtId: 'southerton', speedLimitKmh: 60, surfaceWear: 0.56 },

  // North-West Arterial: Lomagundi Rd -> Westgate
  { id: 'rd_lomagundi_1', name: 'Lomagundi Rd (Avondale West)', from: 'belvedere_jct', to: 'avondale_west', roadClass: 'arterial', districtId: 'avondale', speedLimitKmh: 60, surfaceWear: 0.30 },
  { id: 'rd_lomagundi_2', name: 'Lomagundi Rd (Westgate)', from: 'avondale_west', to: 'westgate_roundabout', roadClass: 'arterial', districtId: 'westgate', speedLimitKmh: 70, surfaceWear: 0.34, midCurve: [{ lat: -17.7880, lon: 30.9920 }] },
  { id: 'rd_westgate_dz_link', name: 'Harare Drive West', from: 'westgate_roundabout', to: 'dzivarasekwa_terminus', roadClass: 'suburban', districtId: 'westgate', speedLimitKmh: 60, surfaceWear: 0.42 },

  // North Arterials: King George / Second St Ext / Borrowdale Rd -> Avondale, Mount Pleasant (UZ), Borrowdale
  { id: 'rd_king_george', name: 'King George Rd (Avondale)', from: 'cbd_nyerere_samora', to: 'avondale_plaza', roadClass: 'arterial', districtId: 'avondale', speedLimitKmh: 60, surfaceWear: 0.22, midCurve: [{ lat: -17.8120, lon: 31.0450 }] },
  { id: 'rd_avondale_cross', name: 'Cork / Cheryl Rd', from: 'avondale_plaza', to: 'avondale_west', roadClass: 'suburban', districtId: 'avondale', speedLimitKmh: 50, surfaceWear: 0.24 },
  { id: 'rd_second_ext', name: 'Second Street Extension (UZ)', from: 'avondale_plaza', to: 'mount_pleasant_uz', roadClass: 'arterial', districtId: 'mount_pleasant', speedLimitKmh: 60, surfaceWear: 0.20 },
  { id: 'rd_enterprise', name: 'Enterprise Rd (Newlands)', from: 'cbd_fourth_samora', to: 'newlands_jct', roadClass: 'arterial', districtId: 'borrowdale', speedLimitKmh: 60, surfaceWear: 0.22 },
  { id: 'rd_borrowdale', name: 'Borrowdale Rd', from: 'newlands_jct', to: 'borrowdale_village', roadClass: 'arterial', districtId: 'borrowdale', speedLimitKmh: 70, surfaceWear: 0.16, midCurve: [{ lat: -17.7820, lon: 31.0930 }] },
  { id: 'rd_harare_dr_n', name: 'Harare Drive North', from: 'mount_pleasant_uz', to: 'borrowdale_village', roadClass: 'suburban', districtId: 'mount_pleasant', speedLimitKmh: 60, surfaceWear: 0.20 },

  // East Arterial: Mutare Rd (A3) -> Msasa, Mabvuku, Tafara
  { id: 'rd_mutare_1', name: 'Samora Machel East / Mutare Rd', from: 'cbd_fourth_samora', to: 'eastlea_mutare', roadClass: 'highway', districtId: 'mabvuku', speedLimitKmh: 70, surfaceWear: 0.36 },
  { id: 'rd_mutare_2', name: 'Mutare Rd (A3)', from: 'eastlea_mutare', to: 'mabvuku_turnoff', roadClass: 'highway', districtId: 'mabvuku', speedLimitKmh: 80, surfaceWear: 0.44 },
  { id: 'rd_mutare_tafara', name: 'Mutare Rd Extension (Tafara)', from: 'mabvuku_turnoff', to: 'tafara_terminus', roadClass: 'suburban', districtId: 'tafara', speedLimitKmh: 60, surfaceWear: 0.56 },
  { id: 'rd_newlands_eastlea', name: 'Glenara Ave', from: 'newlands_jct', to: 'eastlea_mutare', roadClass: 'suburban', districtId: 'borrowdale', speedLimitKmh: 60, surfaceWear: 0.28 },
];

function widthForClass(roadClass: OpenRoadClass): number {
  switch (roadClass) {
    case 'highway':
      return 13.6;
    case 'arterial':
      return 11.4;
    case 'cbd_avenue':
      return 10.6;
    case 'suburban':
      return 9.2;
    case 'rank_access':
      return 8.6;
  }
}

function samplePolyline(
  pts: readonly { x: number; z: number }[],
  stepMeters = 28
): { points: { x: number; z: number }[]; lengthMeters: number } {
  const out: { x: number; z: number }[] = [pts[0]];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    totalLen += segLen;
    const steps = Math.max(1, Math.round(segLen / stepMeters));
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      out.push({ x: a.x + dx * t, z: a.z + dz * t });
    }
  }
  return { points: out, lengthMeters: Number(totalLen.toFixed(1)) };
}

export interface HarareOpenWorldNetwork {
  nodes: readonly OpenWorldNode[];
  nodesById: ReadonlyMap<string, OpenWorldNode>;
  segments: readonly OpenWorldRoadSegment[];
  segmentsById: ReadonlyMap<string, OpenWorldRoadSegment>;
  adjacency: ReadonlyMap<string, readonly { segmentId: string; toNodeId: string; reverse: boolean }[]>;
  pois: readonly HarareWorldPoi[];
  potholes: readonly HararePotholeHazard[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

function buildHarareOpenWorldNetwork(): HarareOpenWorldNetwork {
  const nodes: OpenWorldNode[] = RAW_HARARE_NODES.map((n) => {
    const pos = gpsToHarareMeters(n.lat, n.lon);
    return {
      id: n.id,
      label: n.label,
      districtId: n.districtId,
      x: pos.x,
      z: pos.z,
      lat: n.lat,
      lon: n.lon,
      isRoundabout: n.isRoundabout,
      roundaboutRadius: n.roundaboutRadius,
      hasTrafficRobot: n.hasTrafficRobot,
    };
  });

  const nodesById = new Map<string, OpenWorldNode>(nodes.map((n) => [n.id, n]));
  const adjacency = new Map<string, { segmentId: string; toNodeId: string; reverse: boolean }[]>();
  for (const n of nodes) adjacency.set(n.id, []);

  const segments: OpenWorldRoadSegment[] = RAW_HARARE_ROADS.map((r) => {
    const a = nodesById.get(r.from)!;
    const b = nodesById.get(r.to)!;
    const controlPoints = (r.midCurve ?? []).map((p) => gpsToHarareMeters(p.lat, p.lon));
    const rawPts = [{ x: a.x, z: a.z }, ...controlPoints, { x: b.x, z: b.z }];
    const { points, lengthMeters } = samplePolyline(rawPts, 32);

    adjacency.get(r.from)!.push({ segmentId: r.id, toNodeId: r.to, reverse: false });
    adjacency.get(r.to)!.push({ segmentId: r.id, toNodeId: r.from, reverse: true });

    return {
      id: r.id,
      name: r.name,
      fromNodeId: r.from,
      toNodeId: r.to,
      roadClass: r.roadClass,
      districtId: r.districtId,
      widthMeters: widthForClass(r.roadClass),
      speedLimitKmh: r.speedLimitKmh,
      surfaceWear: r.surfaceWear,
      controlPoints,
      lengthMeters,
      points,
    };
  });

  const segmentsById = new Map<string, OpenWorldRoadSegment>(segments.map((s) => [s.id, s]));

  // Deterministic POIs placed neatly beside real Harare road intersections
  const nodePos = (id: string, dx = 0, dz = 0) => {
    const n = nodesById.get(id)!;
    return { x: Number((n.x + dx).toFixed(1)), z: Number((n.z + dz).toFixed(1)) };
  };

  const pois: HarareWorldPoi[] = [
    // Ranks & Commuter Termini (boarding/alighting zones linked to existing routes)
    { id: 'poi_cbd_rank', kind: 'rank_bay', name: 'Harare Central Rank (CBD)', districtId: 'cbd', routeId: 'mbare-cbd', ...nodePos('cbd_rank', 14, -8), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_fourth_rank', kind: 'rank_bay', name: 'Fourth Street Terminus', districtId: 'cbd', routeId: 'chitungwiza-cbd', ...nodePos('cbd_fourth_terminus', 12, 10), headingRad: 0, radiusMeters: 20 },
    { id: 'poi_mbare_stop', kind: 'bus_stop', name: 'Mbare Musika Terminus', districtId: 'mbare', routeId: 'mbare-cbd', ...nodePos('mbare_musika', 10, 0), headingRad: 0, radiusMeters: 22 },
    { id: 'poi_glen_view_stop', kind: 'bus_stop', name: 'Glen View Area 8 Terminus', districtId: 'glen_view', routeId: 'glen-view-cbd', ...nodePos('glen_view_area8', 0, 10), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_avondale_stop', kind: 'bus_stop', name: 'Avondale Plaza Stop', districtId: 'avondale', routeId: 'avondale-cbd', ...nodePos('avondale_plaza', 12, 0), headingRad: 0, radiusMeters: 22 },
    { id: 'poi_warren_park_stop', kind: 'bus_stop', name: 'Warren Park D Stop', districtId: 'warren_park', routeId: 'warren-park-cbd', ...nodePos('warren_park_roundabout', 0, -24), headingRad: -Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_chitungwiza_stop', kind: 'bus_stop', name: 'Chitungwiza Makoni Rank', districtId: 'chitungwiza', routeId: 'chitungwiza-cbd', ...nodePos('chitungwiza_makoni', 16, 0), headingRad: 0, radiusMeters: 24 },
    { id: 'poi_southerton_stop', kind: 'bus_stop', name: 'Southerton Industrial Stop', districtId: 'southerton', routeId: 'southerton-cbd', ...nodePos('southerton_jct', 0, 14), headingRad: -Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_highfield_stop', kind: 'bus_stop', name: 'Highfield Machipisa Rank', districtId: 'highfield', routeId: 'highfield-cbd', ...nodePos('highfield_machipisa', 18, 0), headingRad: 0, radiusMeters: 22 },
    { id: 'poi_westgate_stop', kind: 'bus_stop', name: 'Westgate Mall Stop', districtId: 'westgate', routeId: 'westgate-cbd', ...nodePos('westgate_roundabout', 0, 22), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_budiriro_stop', kind: 'bus_stop', name: 'Budiriro 5 Terminus', districtId: 'budiriro', routeId: 'budiriro-cbd', ...nodePos('budiriro_terminus', 0, -14), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_kuwadzana_stop', kind: 'bus_stop', name: 'Kuwadzana Terminus', districtId: 'kuwadzana', routeId: 'kuwadzana-cbd', ...nodePos('kuwadzana_terminus', 0, -14), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_dz_stop', kind: 'bus_stop', name: 'Dzivarasekwa Terminus', districtId: 'dzivarasekwa', routeId: 'dzivarasekwa-cbd', ...nodePos('dzivarasekwa_terminus', 14, 0), headingRad: Math.PI, radiusMeters: 22 },
    { id: 'poi_uz_stop', kind: 'bus_stop', name: 'Mount Pleasant / UZ Campus', districtId: 'mount_pleasant', routeId: 'mount-pleasant-cbd', ...nodePos('mount_pleasant_uz', 14, 0), headingRad: 0, radiusMeters: 22 },
    { id: 'poi_borrowdale_stop', kind: 'bus_stop', name: "Borrowdale Sam Levy's Stop", districtId: 'borrowdale', routeId: 'borrowdale-cbd', ...nodePos('borrowdale_village', -22, 0), headingRad: Math.PI, radiusMeters: 22 },
    { id: 'poi_mabvuku_stop', kind: 'bus_stop', name: 'Mabvuku Terminus', districtId: 'mabvuku', routeId: 'mabvuku-cbd', ...nodePos('mabvuku_turnoff', 0, -16), headingRad: -Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_tafara_stop', kind: 'bus_stop', name: 'Tafara Outer Terminus', districtId: 'tafara', routeId: 'tafara-cbd', ...nodePos('tafara_terminus', 0, 14), headingRad: -Math.PI / 2, radiusMeters: 22 },

    // Fuel Stations (drive onto forecourt to refuel using real company ledger!)
    { id: 'poi_fuel_cbd', kind: 'fuel_station', name: 'Samora Machel TotalEnergies / Diesel', districtId: 'cbd', ...nodePos('cbd_nyerere_samora', -26, -20), headingRad: 0, radiusMeters: 22 },
    { id: 'poi_fuel_mbare', kind: 'fuel_station', name: 'Simon Mazorodze Kombi Diesel', districtId: 'mbare', ...nodePos('mbare_roundabout', -28, -22), headingRad: Math.PI / 2, radiusMeters: 24 },
    { id: 'poi_fuel_seke', kind: 'fuel_station', name: 'Seke Highway Service Forecourt', districtId: 'chitungwiza', ...nodePos('seke_hatfield', -24, 0), headingRad: Math.PI / 2, radiusMeters: 24 },
    { id: 'poi_fuel_bulawayo', kind: 'fuel_station', name: 'Belvedere / Warren Park Service', districtId: 'warren_park', ...nodePos('belvedere_jct', 0, -24), headingRad: 0, radiusMeters: 24 },
    { id: 'poi_fuel_avondale', kind: 'fuel_station', name: 'Avondale King George Forecourt', districtId: 'avondale', ...nodePos('avondale_plaza', -24, 16), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_fuel_msasa', kind: 'fuel_station', name: 'Msasa Mutare Rd Diesel Depot', districtId: 'mabvuku', ...nodePos('eastlea_mutare', 0, -24), headingRad: 0, radiusMeters: 24 },

    // Workshops (drive in to repair chassis/tyres/engine using company ledger!)
    { id: 'poi_workshop_cbd', kind: 'workshop', name: 'Chinhoyi St Kombi Spares & Garage', districtId: 'cbd', ...nodePos('cbd_chinhoyi_mugabe', -22, 16), headingRad: Math.PI / 2, radiusMeters: 22 },
    { id: 'poi_workshop_southerton', kind: 'workshop', name: 'Southerton Heavy Diesel Workshop', districtId: 'southerton', ...nodePos('southerton_jct', -24, -18), headingRad: 0, radiusMeters: 24 },

    // ZRP / VID Roadblock Checkpoints (real compliance & speed inspection!)
    { id: 'poi_zrp_mazorodze', kind: 'zrp_checkpoint', name: 'ZRP / VID Checkpoint — Simon Mazorodze', districtId: 'mbare', ...sampleMidpoint(segmentsById.get('rd_mazorodze_cbd')!, 0.55), headingRad: 0, radiusMeters: 18 },
    { id: 'poi_zrp_seke', kind: 'zrp_checkpoint', name: 'ZRP / VID Checkpoint — Seke Highway', districtId: 'chitungwiza', ...sampleMidpoint(segmentsById.get('rd_seke_hwy_1')!, 0.50), headingRad: 0, radiusMeters: 18 },
    { id: 'poi_zrp_bulawayo', kind: 'zrp_checkpoint', name: 'ZRP / VID Checkpoint — Bulawayo Rd', districtId: 'warren_park', ...sampleMidpoint(segmentsById.get('rd_bulawayo_wp')!, 0.52), headingRad: Math.PI / 2, radiusMeters: 18 },
    { id: 'poi_zrp_mutare', kind: 'zrp_checkpoint', name: 'ZRP / VID Checkpoint — Mutare Rd', districtId: 'mabvuku', ...sampleMidpoint(segmentsById.get('rd_mutare_2')!, 0.45), headingRad: Math.PI / 2, radiusMeters: 18 },
  ];

  // Deterministic potholes scaled by each road's real Harare surfaceWear
  const potholes: HararePotholeHazard[] = [];
  let pIdx = 0;
  for (const seg of segments) {
    if (seg.surfaceWear < 0.36 || seg.points.length < 4) continue;
    const count = Math.min(4, Math.max(1, Math.floor((seg.surfaceWear - 0.30) * 6)));
    for (let k = 0; k < count; k += 1) {
      const t = 0.22 + (k + 0.5) * (0.56 / count);
      const pt = sampleMidpoint(seg, t);
      // Place slightly inside the left-hand wheel track
      const lateral = ((pIdx % 2 === 0 ? -1 : 1) * (seg.widthMeters * 0.22));
      potholes.push({
        id: `pothole_${seg.id}_${k}`,
        segmentId: seg.id,
        districtId: seg.districtId,
        x: Number((pt.x + lateral * 0.45).toFixed(1)),
        z: Number((pt.z + lateral * 0.45).toFixed(1)),
        radius: 1.45 + (pIdx % 3) * 0.25,
        severity: Number(Math.min(1, 0.35 + seg.surfaceWear * 0.65).toFixed(2)),
      });
      pIdx += 1;
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - 250);
    maxX = Math.max(maxX, n.x + 250);
    minZ = Math.min(minZ, n.z - 250);
    maxZ = Math.max(maxZ, n.z + 250);
  }

  return {
    nodes,
    nodesById,
    segments,
    segmentsById,
    adjacency,
    pois,
    potholes,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

function sampleMidpoint(seg: OpenWorldRoadSegment, t: number): { x: number; z: number } {
  const idx = Math.min(
    seg.points.length - 1,
    Math.max(0, Math.floor(t * (seg.points.length - 1)))
  );
  return { x: seg.points[idx].x, z: seg.points[idx].z };
}

export const HARARE_OPEN_WORLD: HarareOpenWorldNetwork = buildHarareOpenWorldNetwork();

/**
 * Samples the nearest Harare road surface from any (x, z) world coordinate.
 * Used by vehicle physics (surface friction, road recovery, kerb rumble, speed limits, district tracking).
 */
export function sampleHarareRoadSurface(
  x: number,
  z: number,
  isRaining = false
): RoadSurfaceSample {
  let bestDistSq = Infinity;
  let bestSeg = HARARE_OPEN_WORLD.segments[0];
  let bestPt = { x: 0, z: 0 };
  let bestTangent = { x: 1, z: 0 };
  let bestSignedOffset = 0;

  for (const seg of HARARE_OPEN_WORLD.segments) {
    const pts = seg.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const dx = x - px;
      const dz = z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSeg = seg;
        bestPt = { x: px, z: pz };
        const invLen = 1 / Math.sqrt(lenSq);
        const tx = abx * invLen;
        const tz = abz * invLen;
        bestTangent = { x: tx, z: tz };
        // In Three.js (+X East, +Z South), left vector of (tx, tz) is (tz, -tx)
        bestSignedOffset = dx * tz - dz * tx;
      }
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const halfRoad = bestSeg.widthMeters * 0.5;
  const onRoad = dist <= halfRoad + 0.6;
  const onShoulder = !onRoad && dist <= halfRoad + 3.8;

  let baseFriction = onRoad ? 1.0 - bestSeg.surfaceWear * 0.12 : onShoulder ? 0.68 : 0.48;
  if (isRaining) {
    baseFriction *= onRoad ? 0.78 : 0.70;
  }

  return {
    onRoad,
    onShoulder,
    distanceFromCenter: dist,
    signedLateralOffset: bestSignedOffset,
    segment: bestSeg,
    pointOnCenterline: bestPt,
    tangent: bestTangent,
    surfaceFriction: Number(baseFriction.toFixed(3)),
    surfaceWear: bestSeg.surfaceWear,
    speedLimitKmh: bestSeg.speedLimitKmh,
    districtId: bestSeg.districtId,
  };
}

/**
 * Returns the nearest POI within its activation radius (or within extraMarginMeters).
 */
export function findNearbyHararePoi(
  x: number,
  z: number,
  extraMarginMeters = 0
): HarareWorldPoi | null {
  let best: HarareWorldPoi | null = null;
  let bestDist = Infinity;
  for (const poi of HARARE_OPEN_WORLD.pois) {
    const d = Math.hypot(x - poi.x, z - poi.z);
    if (d <= poi.radiusMeters + extraMarginMeters && d < bestDist) {
      bestDist = d;
      best = poi;
    }
  }
  return best;
}

/**
 * Returns the nearest pothole if the vehicle drives directly over one.
 */
export function checkPotholeHit(x: number, z: number): HararePotholeHazard | null {
  for (const p of HARARE_OPEN_WORLD.potholes) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d <= p.radius + 0.75) {
      return p;
    }
  }
  return null;
}

/**
 * Returns the destination POI for a given Kombi Empire routeId (for live GPS navigation!).
 */
export function getDestinationPoiForRoute(routeId: string | null): HarareWorldPoi {
  if (routeId) {
    const match = HARARE_OPEN_WORLD.pois.find(
      (p) => p.kind === 'bus_stop' && p.routeId === routeId
    );
    if (match) return match;
  }
  return HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
}

/**
 * Returns the CBD Central Rank spawn pose cleanly aligned on Jason Moyo Ave facing East (left-hand lane).
 */
export function getCentralRankSpawnPose(): { x: number; z: number; headingRad: number } {
  const rankNode = HARARE_OPEN_WORLD.nodesById.get('cbd_rank')!;
  return {
    x: rankNode.x + 28,
    // Left-hand lane heading East (+X): North side of carriageway (-Z offset)
    z: rankNode.z - 2.6,
    headingRad: Math.PI / 2, // sin(PI/2)=+1 East, cos(PI/2)=0
  };
}
