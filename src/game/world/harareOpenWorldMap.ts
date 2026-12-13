import type { MetropolitanDistrictId } from './metropolitanHarare';

/**
 * Real 1:1 Scale Greater Harare OpenStreetMap Road Network & Sector Streaming Engine (KE-VD2 / ADR-014)
 * -----------------------------------------------------------------------------------------------------
 * Source Data: Genuine Geofabrik Zimbabwe OpenStreetMap PBF (`zimbabwe-latest.osm.pbf`, ODbL 1.0),
 * extracted locally via `scripts/extract_harare_osm.mjs` into `public/data/harare-roads/`:
 *   - `harare-manifest.json` (real arterial backbone + junctions + 16 district nodes + real Dijkstra distances)
 *   - `sectors/s_<sx>_<sz>.json` (322 real 2 km x 2 km spatial sectors containing ALL residential,
 *     unclassified, tertiary, secondary, primary, trunk, service, and living_street roads)
 *
 * Projection: True 1:1 real-world metric coordinates centered on Harare CBD (-17.8292°, 31.0522°).
 *   +X = East, -Z = North, +Z = South (Three.js Y-up right-handed).
 *
 * Pure TypeScript domain module — ZERO Three.js / DOM / Canvas / Node-fs imports.
 */

export const HARARE_ORIGIN_LAT = -17.830478;
export const HARARE_ORIGIN_LON = 31.046118;
export const HARARE_ORIGIN_NAME = 'Rezende Bus Stop (Harare CBD)';
export const HARARE_ORIGIN_OSM_WAY_ID = 1454780701;
/** True 1:1 real-world meters per degree latitude */
export const METERS_PER_DEG_LAT = 111132.0;
/** True 1:1 real-world meters per degree longitude at Rezende Bus Stop (-17.830478°) */
export const METERS_PER_DEG_LON = Number(
  (111320.0 * Math.cos((HARARE_ORIGIN_LAT * Math.PI) / 180)).toFixed(2)
);

export function gpsToHarareMeters(lat: number, lon: number): { x: number; z: number } {
  const x = Number(((lon - HARARE_ORIGIN_LON) * METERS_PER_DEG_LON).toFixed(1));
  const z = Number(((HARARE_ORIGIN_LAT - lat) * METERS_PER_DEG_LAT).toFixed(1));
  return { x, z };
}

export function harareMetersToGps(x: number, z: number): { lat: number; lon: number } {
  const lat = Number((HARARE_ORIGIN_LAT - z / METERS_PER_DEG_LAT).toFixed(6));
  const lon = Number((HARARE_ORIGIN_LON + x / METERS_PER_DEG_LON).toFixed(6));
  return { lat, lon };
}

export type OpenRoadClass =
  | 'highway'
  | 'arterial'
  | 'cbd_avenue'
  | 'suburban'
  | 'residential'
  | 'rank_access';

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
  /** Source OpenStreetMap way identifier for geospatial traceability */
  osmWayId?: number;
  /** Optional OSM highway route reference (e.g. A1, A3, A4, A5) */
  ref?: string;
  /** Explicit OSM lanes count when tagged */
  lanes?: number;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  roadClass: OpenRoadClass;
  /** Original OpenStreetMap highway tag (trunk, primary, secondary, tertiary, residential, etc.) */
  osmHighway: string;
  districtId: MetropolitanDistrictId;
  /** Full paved carriageway width in meters */
  widthMeters: number;
  /** Speed limit in km/h */
  speedLimitKmh: number;
  /** Surface wear 0 (pristine) .. 1 (heavily cracked & potholed) */
  surfaceWear: number;
  /** Surface tag from OSM (asphalt, paved, unpaved, gravel, etc.) */
  surfaceType: string;
  /** True if OSM oneway=yes or roundabout (legal travel is strictly fromNodeId -> toNodeId) */
  oneway: boolean;
  /** True if OSM junction=roundabout */
  isRoundabout: boolean;
  /** True if OSM bridge=yes / viaduct */
  isBridge?: boolean;
  /** True if OSM tunnel=yes */
  isTunnel?: boolean;
  /** OSM vertical layer (-5..+5, 0 = ground level) */
  layer?: number;
  /** Computed length in meters */
  lengthMeters: number;
  /** Polyline points from start to end in 1:1 meters */
  points: readonly { x: number; z: number }[];
  /** Bounding box for rapid culling */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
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
  severity: number;
}

export interface RoadSurfaceSample {
  onRoad: boolean;
  onShoulder: boolean;
  distanceFromCenter: number;
  signedLateralOffset: number;
  segment: OpenWorldRoadSegment;
  pointOnCenterline: { x: number; z: number };
  tangent: { x: number; z: number };
  surfaceFriction: number;
  surfaceWear: number;
  speedLimitKmh: number;
  districtId: MetropolitanDistrictId;
  oneway: boolean;
  isRoundabout: boolean;
  /** True when driving opposite a one-way OSM street */
  wrongWay: boolean;
}

export interface HarareNavRoute {
  reachable: boolean;
  distanceMeters: number;
  points: { x: number; z: number }[];
  segmentIds: string[];
  roadNames: string[];
}

// =========================================================================
// COMPACT JSON TYPES FROM `scripts/extract_harare_osm.mjs`
// =========================================================================

export interface RawOsmCompactSegment {
  id: string;
  w: number;
  n: string;
  rf?: string;
  ln?: number;
  br?: 0 | 1;
  tn?: 0 | 1;
  ly?: number;
  hw: string;
  d: MetropolitanDistrictId;
  f: string;
  t: string;
  ow: 0 | 1;
  rb: 0 | 1;
  wd: number;
  sp: number;
  sf: string;
  wr: number;
  len: number;
  pts: [number, number][];
}

export interface RawOsmTurnRestriction {
  osmId: number;
  f: string;
  v: string;
  t: string;
  r: string;
}

export interface OsmBuildingAnchor {
  x: number;
  z: number;
  widthM: number;
  depthM: number;
  rotRad: number;
}

export interface RawOsmSectorFile {
  sx: number;
  sz: number;
  segments: RawOsmCompactSegment[];
  blds?: [number, number, number, number, number][];
}

export interface RawOsmManifest {
  source: {
    provider: string;
    url: string;
    license: string;
    pbfBytes: number;
    pbfMd5: string;
    extractedAtIso: string;
  };
  projection: {
    scale: string;
    originName?: string;
    originOsmWayId?: number;
    originLat: number;
    originLon: number;
    metersPerDegLat: number;
    metersPerDegLon: number;
    sectorSizeMeters: number;
  };
  stats: {
    totalSegments: number;
    arterialSegments: number;
    residentialAndLocalSegments: number;
    totalNodes: number;
    arterialJunctions: number;
    onewaySegments: number;
    roundaboutSegments: number;
    bridgeSegments?: number;
    tunnelSegments?: number;
    turnRestrictionCount?: number;
    osmCrossingCount?: number;
    osmSignalCount?: number;
    totalRoadKm: number;
    connectedComponentsFound: number;
    mainComponentCoveragePct: number;
    byCategory: Record<string, number>;
    byDistrict: Record<string, number>;
    sectorCount: number;
  };
  districtNodes: Record<
    string,
    { nodeId: string; x: number; z: number; lat: number; lon: number }
  >;
  realRouteDistances: Record<
    string,
    {
      districtId: MetropolitanDistrictId;
      name: string;
      reachable: boolean;
      returnReachable?: boolean;
      distanceKm: number;
      returnDistanceKm?: number;
      segmentCount: number;
      returnSegmentCount?: number;
      roadNames?: string[];
    }
  >;
  turnRestrictions?: RawOsmTurnRestriction[];
  osmCrossings?: [number, number, number][];
  osmSignals?: [number, number, number][];
  sectors: { key: string; sx: number; sz: number; file: string; count: number; bldCount?: number }[];
  arterialJunctions: {
    id: string;
    x: number;
    z: number;
    d: MetropolitanDistrictId;
    deg: number;
    rb: 0 | 1;
  }[];
  arterialSegments: RawOsmCompactSegment[];
}

export interface HarareOpenWorldNetwork {
  osmHydrated: boolean;
  osmSource: RawOsmManifest['source'] | null;
  osmStats: RawOsmManifest['stats'] | null;
  realRouteDistances: RawOsmManifest['realRouteDistances'];
  sectorSizeMeters: number;
  availableSectors: Map<string, { key: string; sx: number; sz: number; file: string; count: number }>;
  loadedSectorKeys: Set<string>;
  /** Revision counter incremented when manifest or new road sectors stream in */
  dataVersion: number;
  nodes: OpenWorldNode[];
  nodesById: Map<string, OpenWorldNode>;
  segments: OpenWorldRoadSegment[];
  segmentsById: Map<string, OpenWorldRoadSegment>;
  adjacency: Map<string, { segmentId: string; toNodeId: string; reverse: boolean }[]>;
  pois: HarareWorldPoi[];
  potholes: HararePotholeHazard[];
  turnRestrictions: RawOsmTurnRestriction[];
  osmCrossings: { x: number; z: number; osmId: number }[];
  osmSignals: { x: number; z: number; osmId: number }[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

// =========================================================================
// SPATIAL HASHING FOR O(1) REAL-WORLD QUERIES ACROSS 40,000+ HARARE STREETS
// =========================================================================

const SPATIAL_CELL_SIZE = 250; // 250 m spatial hash bucket
const segmentGrid = new Map<string, OpenWorldRoadSegment[]>();
const potholeGrid = new Map<string, HararePotholeHazard[]>();
const nodeGrid = new Map<string, OpenWorldNode[]>();
const buildingGrid = new Map<string, OsmBuildingAnchor[]>();
const noTurnRestrictionSet = new Set<string>();
const onlyTurnRestrictionMap = new Map<string, Set<string>>();

function cellKey(cx: number, cz: number): string {
  return `${cx}_${cz}`;
}

function indexSegmentSpatially(seg: OpenWorldRoadSegment): void {
  const x0 = Math.floor(seg.minX / SPATIAL_CELL_SIZE);
  const x1 = Math.floor(seg.maxX / SPATIAL_CELL_SIZE);
  const z0 = Math.floor(seg.minZ / SPATIAL_CELL_SIZE);
  const z1 = Math.floor(seg.maxZ / SPATIAL_CELL_SIZE);
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      const k = cellKey(cx, cz);
      let list = segmentGrid.get(k);
      if (!list) {
        list = [];
        segmentGrid.set(k, list);
      }
      list.push(seg);
    }
  }
}

function indexPotholeSpatially(p: HararePotholeHazard): void {
  const k = cellKey(Math.floor(p.x / SPATIAL_CELL_SIZE), Math.floor(p.z / SPATIAL_CELL_SIZE));
  let list = potholeGrid.get(k);
  if (!list) {
    list = [];
    potholeGrid.set(k, list);
  }
  list.push(p);
}

function indexNodeSpatially(n: OpenWorldNode): void {
  const k = cellKey(Math.floor(n.x / SPATIAL_CELL_SIZE), Math.floor(n.z / SPATIAL_CELL_SIZE));
  let list = nodeGrid.get(k);
  if (!list) {
    list = [];
    nodeGrid.set(k, list);
  }
  list.push(n);
}

function osmHighwayToOpenClass(hw: string, districtId: MetropolitanDistrictId): OpenRoadClass {
  if (hw === 'motorway' || hw === 'motorway_link' || hw === 'trunk' || hw === 'trunk_link') {
    return 'highway';
  }
  if (hw === 'primary' || hw === 'primary_link') {
    return districtId === 'cbd' ? 'cbd_avenue' : 'arterial';
  }
  if (hw === 'secondary' || hw === 'secondary_link') {
    return districtId === 'cbd' ? 'cbd_avenue' : 'arterial';
  }
  if (hw === 'tertiary' || hw === 'tertiary_link') {
    return 'suburban';
  }
  if (hw === 'service') {
    return 'rank_access';
  }
  return 'residential';
}

function humanizeRoadName(raw: RawOsmCompactSegment): string {
  if (raw.n && raw.n.trim().length > 0) return raw.n.trim();
  const distTitle = raw.d
    .split('_')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ');
  switch (raw.hw) {
    case 'trunk':
    case 'trunk_link':
      return `${distTitle} Trunk Highway`;
    case 'primary':
    case 'primary_link':
      return `${distTitle} Primary Arterial`;
    case 'secondary':
    case 'secondary_link':
      return `${distTitle} Secondary Road`;
    case 'tertiary':
    case 'tertiary_link':
      return `${distTitle} Collector Road`;
    case 'residential':
    case 'living_street':
      return `${distTitle} Residential Street`;
    case 'service':
      return `${distTitle} Access Lane`;
    default:
      return `${distTitle} Local Road`;
  }
}

function convertRawOsmSegment(raw: RawOsmCompactSegment): OpenWorldRoadSegment {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const points = raw.pts.map(([x, z]) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    return { x, z };
  });
  return {
    id: raw.id,
    osmWayId: raw.w,
    ref: raw.rf,
    lanes: raw.ln,
    name: humanizeRoadName(raw),
    fromNodeId: raw.f,
    toNodeId: raw.t,
    roadClass: osmHighwayToOpenClass(raw.hw, raw.d),
    osmHighway: raw.hw,
    districtId: raw.d,
    widthMeters: raw.wd,
    speedLimitKmh: raw.sp,
    surfaceWear: raw.wr,
    surfaceType: raw.sf || 'asphalt',
    oneway: raw.ow === 1,
    isRoundabout: raw.rb === 1,
    isBridge: raw.br === 1,
    isTunnel: raw.tn === 1,
    layer: raw.ly ?? (raw.br === 1 ? 1 : raw.tn === 1 ? -1 : 0),
    lengthMeters: raw.len,
    points,
    minX,
    maxX,
    minZ,
    maxZ,
  };
}

function addSegmentToNetwork(net: HarareOpenWorldNetwork, seg: OpenWorldRoadSegment): boolean {
  if (net.segmentsById.has(seg.id)) return false;
  net.segments.push(seg);
  net.segmentsById.set(seg.id, seg);
  indexSegmentSpatially(seg);

  // Ensure endpoints exist in adjacency
  if (!net.adjacency.has(seg.fromNodeId)) net.adjacency.set(seg.fromNodeId, []);
  if (!net.adjacency.has(seg.toNodeId)) net.adjacency.set(seg.toNodeId, []);
  net.adjacency.get(seg.fromNodeId)!.push({
    segmentId: seg.id,
    toNodeId: seg.toNodeId,
    reverse: false,
  });
  if (!seg.oneway) {
    net.adjacency.get(seg.toNodeId)!.push({
      segmentId: seg.id,
      toNodeId: seg.fromNodeId,
      reverse: true,
    });
  }

  // Register lightweight endpoint nodes if not already present (for Dijkstra routing across residential streets)
  const startPt = seg.points[0];
  const endPt = seg.points[seg.points.length - 1];
  if (!net.nodesById.has(seg.fromNodeId)) {
    const n: OpenWorldNode = {
      id: seg.fromNodeId,
      label: seg.name,
      districtId: seg.districtId,
      x: startPt.x,
      z: startPt.z,
      lat: Number((HARARE_ORIGIN_LAT - startPt.z / METERS_PER_DEG_LAT).toFixed(5)),
      lon: Number((HARARE_ORIGIN_LON + startPt.x / METERS_PER_DEG_LON).toFixed(5)),
      isRoundabout: seg.isRoundabout,
    };
    net.nodes.push(n);
    net.nodesById.set(n.id, n);
    indexNodeSpatially(n);
  }
  if (!net.nodesById.has(seg.toNodeId)) {
    const n: OpenWorldNode = {
      id: seg.toNodeId,
      label: seg.name,
      districtId: seg.districtId,
      x: endPt.x,
      z: endPt.z,
      lat: Number((HARARE_ORIGIN_LAT - endPt.z / METERS_PER_DEG_LAT).toFixed(5)),
      lon: Number((HARARE_ORIGIN_LON + endPt.x / METERS_PER_DEG_LON).toFixed(5)),
      isRoundabout: seg.isRoundabout,
    };
    net.nodes.push(n);
    net.nodesById.set(n.id, n);
    indexNodeSpatially(n);
  }

  // Deterministic potholes on worn roads (scaled realistically to 1:1 street lengths)
  if (seg.surfaceWear >= 0.44 && seg.lengthMeters >= 55 && seg.points.length >= 2) {
    const hash = hashString(seg.id);
    if (hash % 3 === 0) {
      const mid = seg.points[Math.floor(seg.points.length / 2)];
      const p: HararePotholeHazard = {
        id: `ph_${seg.id}`,
        segmentId: seg.id,
        districtId: seg.districtId,
        x: Number((mid.x + ((hash % 5) - 2) * 0.45).toFixed(1)),
        z: Number((mid.z + (((hash >> 3) % 5) - 2) * 0.45).toFixed(1)),
        radius: 1.35 + (hash % 3) * 0.25,
        severity: Number(Math.min(1, 0.35 + seg.surfaceWear * 0.65).toFixed(2)),
      };
      net.potholes.push(p);
      indexPotholeSpatially(p);
    }
  }

  return true;
}

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

// =========================================================================
// 1:1 METRIC BOOTSTRAP FALLBACK (USED ONLY BEFORE REAL OSM MANIFEST HYDRATES)
// =========================================================================

interface DistrictPoiBlueprint {
  districtId: MetropolitanDistrictId;
  routeId?: string;
  stopName: string;
  lat: number;
  lon: number;
  kind: 'rank_bay' | 'bus_stop';
}

const DISTRICT_HUB_BLUEPRINTS: readonly DistrictPoiBlueprint[] = [
  { districtId: 'cbd', routeId: 'mbare-cbd', stopName: 'Rezende Bus Stop (Harare CBD)', lat: -17.830478, lon: 31.046118, kind: 'rank_bay' },
  { districtId: 'mbare', routeId: 'mbare-cbd', stopName: 'Mbare Musika Terminus', lat: -17.8615, lon: 31.0365, kind: 'bus_stop' },
  { districtId: 'southerton', routeId: 'southerton-cbd', stopName: 'Southerton Industrial Stop', lat: -17.8685, lon: 31.0155, kind: 'bus_stop' },
  { districtId: 'highfield', routeId: 'highfield-cbd', stopName: 'Highfield Machipisa Rank', lat: -17.891324, lon: 30.986053, kind: 'bus_stop' },
  { districtId: 'glen_view', routeId: 'glen-view-cbd', stopName: 'Glen View Area 8 Terminus', lat: -17.909441, lon: 30.943362, kind: 'bus_stop' },
  { districtId: 'budiriro', routeId: 'budiriro-cbd', stopName: 'Budiriro 5 Terminus', lat: -17.897113, lon: 30.934797, kind: 'bus_stop' },
  { districtId: 'mufakose', routeId: 'mufakose-cbd', stopName: 'Mufakose Terminus', lat: -17.867582, lon: 30.925073, kind: 'bus_stop' },
  { districtId: 'warren_park', routeId: 'warren-park-cbd', stopName: 'Warren Park D Stop', lat: -17.833268, lon: 30.962171, kind: 'bus_stop' },
  { districtId: 'kuwadzana', routeId: 'kuwadzana-cbd', stopName: 'Kuwadzana Terminus', lat: -17.828092, lon: 30.918809, kind: 'bus_stop' },
  { districtId: 'dzivarasekwa', routeId: 'dzivarasekwa-cbd', stopName: 'Dzivarasekwa Terminus', lat: -17.808909, lon: 30.930164, kind: 'bus_stop' },
  { districtId: 'westgate', routeId: 'westgate-cbd', stopName: 'Westgate Mall Stop', lat: -17.765377, lon: 30.973891, kind: 'bus_stop' },
  { districtId: 'avondale', routeId: 'avondale-cbd', stopName: 'Avondale Plaza Stop', lat: -17.793151, lon: 31.036058, kind: 'bus_stop' },
  { districtId: 'mount_pleasant', routeId: 'mount-pleasant-cbd', stopName: 'Mount Pleasant / UZ Campus', lat: -17.773289, lon: 31.052805, kind: 'bus_stop' },
  { districtId: 'vainona', routeId: 'vainona-cbd', stopName: 'Vainona Shops Stop', lat: -17.755365, lon: 31.077795, kind: 'bus_stop' },
  { districtId: 'borrowdale', routeId: 'borrowdale-express', stopName: "Borrowdale Sam Levy's Stop", lat: -17.757299, lon: 31.108096, kind: 'bus_stop' },
  { districtId: 'mabvuku', routeId: 'mabvuku-cbd', stopName: 'Mabvuku Terminus', lat: -17.834666, lon: 31.187722, kind: 'bus_stop' },
  { districtId: 'tafara', routeId: 'tafara-cbd', stopName: 'Tafara Outer Terminus', lat: -17.841052, lon: 31.203968, kind: 'bus_stop' },
  { districtId: 'chitungwiza', routeId: 'chitungwiza-cbd', stopName: 'Chitungwiza Makoni Rank', lat: -18.014346, lon: 31.072674, kind: 'bus_stop' },
];

function buildBootstrapNetwork(): HarareOpenWorldNetwork {
  segmentGrid.clear();
  potholeGrid.clear();
  nodeGrid.clear();

  const net: HarareOpenWorldNetwork = {
    osmHydrated: false,
    osmSource: null,
    osmStats: null,
    realRouteDistances: {},
    sectorSizeMeters: 2000,
    availableSectors: new Map(),
    loadedSectorKeys: new Set(),
    dataVersion: 1,
    nodes: [],
    nodesById: new Map(),
    segments: [],
    segmentsById: new Map(),
    adjacency: new Map(),
    pois: [],
    potholes: [],
    turnRestrictions: [],
    osmCrossings: [],
    osmSignals: [],
    bounds: { minX: -17000, maxX: 20000, minZ: -13000, maxZ: 24500 },
  };

  // Minimal 1:1 GPS radial fallback graph (replaced immediately on browser/test OSM hydration!)
  const cbdPos = gpsToHarareMeters(HARARE_ORIGIN_LAT, HARARE_ORIGIN_LON);
  for (let i = 1; i < DISTRICT_HUB_BLUEPRINTS.length; i += 1) {
    const bp = DISTRICT_HUB_BLUEPRINTS[i];
    const destPos = gpsToHarareMeters(bp.lat, bp.lon);
    const len = Math.hypot(destPos.x - cbdPos.x, destPos.z - cbdPos.z);
    const steps = Math.max(4, Math.ceil(len / 450));
    const pts: [number, number][] = [];
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      pts.push([
        Number((cbdPos.x + (destPos.x - cbdPos.x) * t).toFixed(1)),
        Number((cbdPos.z + (destPos.z - cbdPos.z) * t).toFixed(1)),
      ]);
    }
    addSegmentToNetwork(
      net,
      convertRawOsmSegment({
        id: `boot_${bp.districtId}`,
        w: i,
        n: `${bp.stopName} Corridor`,
        hw: 'primary',
        d: bp.districtId,
        f: 'boot_cbd',
        t: `boot_${bp.districtId}`,
        ow: 0,
        rb: 0,
        wd: 11.4,
        sp: 60,
        sf: 'asphalt',
        wr: 0.35,
        len: Number(len.toFixed(1)),
        pts,
      })
    );
  }

  net.pois = buildSnappedHararePois(net, null);
  return net;
}

function buildSnappedHararePois(
  net: HarareOpenWorldNetwork,
  districtNodes: RawOsmManifest['districtNodes'] | null
): HarareWorldPoi[] {
  const snapPos = (
    fallbackLat: number,
    fallbackLon: number,
    districtId?: MetropolitanDistrictId,
    offsetMeters = 12
  ): { x: number; z: number; headingRad: number } => {
    const raw =
      districtId && districtNodes?.[districtId]
        ? { x: districtNodes[districtId].x, z: districtNodes[districtId].z }
        : gpsToHarareMeters(fallbackLat, fallbackLon);

    const sample = sampleRoadSurfaceOnNetwork(net, raw.x, raw.z, false);
    const leftX = sample.tangent.z;
    const leftZ = -sample.tangent.x;
    return {
      x: Number((sample.pointOnCenterline.x + leftX * offsetMeters).toFixed(1)),
      z: Number((sample.pointOnCenterline.z + leftZ * offsetMeters).toFixed(1)),
      headingRad: Math.atan2(sample.tangent.x, sample.tangent.z),
    };
  };

  const pois: HarareWorldPoi[] = [];

  for (const bp of DISTRICT_HUB_BLUEPRINTS) {
    const snapped = snapPos(bp.lat, bp.lon, bp.districtId, bp.kind === 'rank_bay' ? 14 : 8.5);
    const id =
      bp.districtId === 'cbd'
        ? 'poi_cbd_rank'
        : bp.districtId === 'mount_pleasant'
          ? 'poi_uz_stop'
          : bp.districtId === 'dzivarasekwa'
            ? 'poi_dz_stop'
            : `poi_${bp.districtId}_stop`;
    pois.push({
      id,
      kind: bp.kind,
      name: bp.stopName,
      districtId: bp.districtId,
      routeId: bp.routeId,
      x: snapped.x,
      z: snapped.z,
      headingRad: snapped.headingRad,
      radiusMeters: 26,
    });
  }

  // Fourth Street Commuter Terminus in East CBD
  const fourth = snapPos(-17.8285, 31.0615, undefined, 13);
  pois.push({
    id: 'poi_fourth_rank',
    kind: 'rank_bay',
    name: 'Fourth Street Commuter Terminus',
    districtId: 'cbd',
    routeId: 'chitungwiza-cbd',
    ...fourth,
    radiusMeters: 26,
  });

  // Fuel Stations along major Harare corridors (snapped directly beside real OSM roads!)
  const fuelSpecs: { id: string; name: string; d: MetropolitanDistrictId; lat: number; lon: number }[] = [
    { id: 'poi_fuel_cbd', name: 'Samora Machel TotalEnergies Diesel', d: 'cbd', lat: -17.8275, lon: 31.0475 },
    { id: 'poi_fuel_mbare', name: 'Simon Mazorodze Kombi Diesel', d: 'mbare', lat: -17.8550, lon: 31.0445 },
    { id: 'poi_fuel_seke', name: 'Seke Highway Service Forecourt', d: 'chitungwiza', lat: -17.8960, lon: 31.0730 },
    { id: 'poi_fuel_bulawayo', name: 'Belvedere / Warren Park Service', d: 'warren_park', lat: -17.8320, lon: 31.0080 },
    { id: 'poi_fuel_avondale', name: 'Avondale King George Forecourt', d: 'avondale', lat: -17.8010, lon: 31.0390 },
    { id: 'poi_fuel_msasa', name: 'Msasa Mutare Rd Diesel Depot', d: 'mabvuku', lat: -17.8330, lon: 31.1140 },
    { id: 'poi_fuel_borrowdale', name: 'Borrowdale Rd Service Station', d: 'borrowdale', lat: -17.7680, lon: 31.0960 },
    { id: 'poi_fuel_glenview', name: 'High Glen Diesel Forecourt', d: 'glen_view', lat: -17.8980, lon: 30.9710 },
  ];
  for (const f of fuelSpecs) {
    const p = snapPos(f.lat, f.lon, undefined, 15);
    pois.push({
      id: f.id,
      kind: 'fuel_station',
      name: f.name,
      districtId: f.d,
      ...p,
      radiusMeters: 26,
    });
  }

  // Workshops
  const wsSpecs: { id: string; name: string; d: MetropolitanDistrictId; lat: number; lon: number }[] = [
    { id: 'poi_workshop_cbd', name: 'Chinhoyi St Kombi Spares & Garage', d: 'cbd', lat: -17.8345, lon: 31.0455 },
    { id: 'poi_workshop_southerton', name: 'Southerton Heavy Diesel Workshop', d: 'southerton', lat: -17.8660, lon: 31.0210 },
    { id: 'poi_workshop_msasa', name: 'Msasa Fleet Engineering Garage', d: 'mabvuku', lat: -17.8365, lon: 31.1220 },
  ];
  for (const w of wsSpecs) {
    const p = snapPos(w.lat, w.lon, undefined, 15);
    pois.push({
      id: w.id,
      kind: 'workshop',
      name: w.name,
      districtId: w.d,
      ...p,
      radiusMeters: 26,
    });
  }

  // ZRP / VID Roadside Checkpoints placed cleanly on major real OSM arterial corridors
  const zrpSpecs: { id: string; name: string; d: MetropolitanDistrictId; lat: number; lon: number }[] = [
    { id: 'poi_zrp_mazorodze', name: 'ZRP / VID Checkpoint — Simon Mazorodze', d: 'mbare', lat: -17.8475, lon: 31.0470 },
    { id: 'poi_zrp_seke', name: 'ZRP / VID Checkpoint — Seke Highway', d: 'chitungwiza', lat: -17.8780, lon: 31.0695 },
    { id: 'poi_zrp_bulawayo', name: 'ZRP / VID Checkpoint — Bulawayo Rd', d: 'warren_park', lat: -17.8330, lon: 30.9960 },
    { id: 'poi_zrp_mutare', name: 'ZRP / VID Checkpoint — Mutare Rd', d: 'mabvuku', lat: -17.8345, lon: 31.1480 },
    { id: 'poi_zrp_lomagundi', name: 'ZRP / VID Checkpoint — Lomagundi Rd', d: 'westgate', lat: -17.7860, lon: 30.9910 },
  ];
  for (const z of zrpSpecs) {
    const p = snapPos(z.lat, z.lon, undefined, 0);
    pois.push({
      id: z.id,
      kind: 'zrp_checkpoint',
      name: z.name,
      districtId: z.d,
      ...p,
      radiusMeters: 20,
    });
  }

  return pois;
}

export const HARARE_OPEN_WORLD: HarareOpenWorldNetwork = buildBootstrapNetwork();

/**
 * Hydrates `HARARE_OPEN_WORLD` with the REAL Geofabrik Zimbabwe OpenStreetMap Harare manifest.
 * Pure TypeScript — caller passes parsed JSON (from browser `fetch` or Node test harness).
 */
export function hydrateHarareOsmManifest(manifest: RawOsmManifest): void {
  segmentGrid.clear();
  potholeGrid.clear();
  nodeGrid.clear();
  buildingGrid.clear();
  noTurnRestrictionSet.clear();
  onlyTurnRestrictionMap.clear();

  HARARE_OPEN_WORLD.osmHydrated = true;
  HARARE_OPEN_WORLD.osmSource = manifest.source;
  HARARE_OPEN_WORLD.osmStats = manifest.stats;
  HARARE_OPEN_WORLD.realRouteDistances = manifest.realRouteDistances ?? {};
  HARARE_OPEN_WORLD.turnRestrictions = manifest.turnRestrictions ?? [];
  HARARE_OPEN_WORLD.osmCrossings = (manifest.osmCrossings ?? []).map(([x, z, osmId]) => ({
    x,
    z,
    osmId,
  }));
  HARARE_OPEN_WORLD.osmSignals = (manifest.osmSignals ?? []).map(([x, z, osmId]) => ({
    x,
    z,
    osmId,
  }));
  for (const tr of HARARE_OPEN_WORLD.turnRestrictions) {
    if (tr.r.startsWith('no_')) {
      noTurnRestrictionSet.add(`${tr.f}|${tr.v}|${tr.t}`);
    } else if (tr.r.startsWith('only_')) {
      const k = `${tr.f}|${tr.v}`;
      let allowed = onlyTurnRestrictionMap.get(k);
      if (!allowed) {
        allowed = new Set();
        onlyTurnRestrictionMap.set(k, allowed);
      }
      allowed.add(tr.t);
    }
  }
  HARARE_OPEN_WORLD.sectorSizeMeters = manifest.projection.sectorSizeMeters || 2000;
  HARARE_OPEN_WORLD.availableSectors.clear();
  for (const s of manifest.sectors) {
    HARARE_OPEN_WORLD.availableSectors.set(s.key, s);
  }
  HARARE_OPEN_WORLD.loadedSectorKeys.clear();

  HARARE_OPEN_WORLD.nodes.length = 0;
  HARARE_OPEN_WORLD.nodesById.clear();
  HARARE_OPEN_WORLD.segments.length = 0;
  HARARE_OPEN_WORLD.segmentsById.clear();
  HARARE_OPEN_WORLD.adjacency.clear();
  HARARE_OPEN_WORLD.potholes.length = 0;

  // Register real OSM arterial junctions & traffic signal robots (degree >= 4 in urban districts)
  for (const j of manifest.arterialJunctions) {
    const node: OpenWorldNode = {
      id: j.id,
      label: `${j.d.toUpperCase()} Junction`,
      districtId: j.d,
      x: j.x,
      z: j.z,
      lat: Number((HARARE_ORIGIN_LAT - j.z / METERS_PER_DEG_LAT).toFixed(5)),
      lon: Number((HARARE_ORIGIN_LON + j.x / METERS_PER_DEG_LON).toFixed(5)),
      isRoundabout: j.rb === 1,
      roundaboutRadius: j.rb === 1 ? 14 : undefined,
      hasTrafficRobot: j.deg >= 4 && j.rb === 0 && (j.d === 'cbd' || j.d === 'mbare' || j.d === 'avondale' || j.d === 'southerton' || j.d === 'warren_park'),
    };
    HARARE_OPEN_WORLD.nodes.push(node);
    HARARE_OPEN_WORLD.nodesById.set(node.id, node);
    indexNodeSpatially(node);
  }

  // Add ALL real OSM arterial segments (trunk, primary, secondary, tertiary + links)
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const rawSeg of manifest.arterialSegments) {
    const seg = convertRawOsmSegment(rawSeg);
    addSegmentToNetwork(HARARE_OPEN_WORLD, seg);
    if (seg.minX < minX) minX = seg.minX;
    if (seg.maxX > maxX) maxX = seg.maxX;
    if (seg.minZ < minZ) minZ = seg.minZ;
    if (seg.maxZ > maxZ) maxZ = seg.maxZ;
  }

  HARARE_OPEN_WORLD.bounds = {
    minX: Number.isFinite(minX) ? minX - 500 : -17000,
    maxX: Number.isFinite(maxX) ? maxX + 500 : 20000,
    minZ: Number.isFinite(minZ) ? minZ - 500 : -13000,
    maxZ: Number.isFinite(maxZ) ? maxZ + 500 : 24500,
  };

  // Snap every Harare rank, bus stop, fuel station, workshop & ZRP checkpoint onto the REAL OSM roads!
  HARARE_OPEN_WORLD.pois = buildSnappedHararePois(HARARE_OPEN_WORLD, manifest.districtNodes);
  HARARE_OPEN_WORLD.dataVersion += 1;
}

/**
 * Ingests a streamed 2 km x 2 km Greater Harare OSM road sector containing ALL local,
 * residential, unclassified, living_street, and service roads inside that tile.
 */
export function ingestHarareOsmSector(sector: RawOsmSectorFile): number {
  const key = `${sector.sx}_${sector.sz}`;
  if (HARARE_OPEN_WORLD.loadedSectorKeys.has(key)) return 0;
  HARARE_OPEN_WORLD.loadedSectorKeys.add(key);

  let added = 0;
  for (const rawSeg of sector.segments) {
    if (HARARE_OPEN_WORLD.segmentsById.has(rawSeg.id)) continue;
    const seg = convertRawOsmSegment(rawSeg);
    if (addSegmentToNetwork(HARARE_OPEN_WORLD, seg)) {
      added += 1;
    }
  }
  if (sector.blds && sector.blds.length > 0) {
    for (const [x, z, widthM, depthM, rotRad] of sector.blds) {
      const cx = Math.floor(x / SPATIAL_CELL_SIZE);
      const cz = Math.floor(z / SPATIAL_CELL_SIZE);
      const cellKey = `${cx},${cz}`;
      let list = buildingGrid.get(cellKey);
      if (!list) {
        list = [];
        buildingGrid.set(cellKey, list);
      }
      list.push({ x, z, widthM, depthM, rotRad });
    }
  }
  if (added > 0) {
    HARARE_OPEN_WORLD.dataVersion += 1;
  }
  return added;
}

export function getHarareBuildingFootprintsInRect(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): OsmBuildingAnchor[] {
  const out: OsmBuildingAnchor[] = [];
  const x0 = Math.floor(minX / SPATIAL_CELL_SIZE);
  const x1 = Math.floor(maxX / SPATIAL_CELL_SIZE);
  const z0 = Math.floor(minZ / SPATIAL_CELL_SIZE);
  const z1 = Math.floor(maxZ / SPATIAL_CELL_SIZE);
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      const list = buildingGrid.get(`${cx},${cz}`);
      if (!list) continue;
      for (const b of list) {
        if (b.x >= minX && b.x <= maxX && b.z >= minZ && b.z <= maxZ) {
          out.push(b);
        }
      }
    }
  }
  return out;
}

export function isHarareTurnAllowed(
  fromSegmentId: string | null,
  viaNodeId: string,
  toSegmentId: string
): boolean {
  if (!fromSegmentId) return true;
  if (noTurnRestrictionSet.has(`${fromSegmentId}|${viaNodeId}|${toSegmentId}`)) {
    return false;
  }
  const onlyAllowed = onlyTurnRestrictionMap.get(`${fromSegmentId}|${viaNodeId}`);
  if (onlyAllowed && onlyAllowed.size > 0 && !onlyAllowed.has(toSegmentId)) {
    return false;
  }
  return true;
}

/**
 * Returns the list of unstreamed `2 km x 2 km` real OSM sector descriptors near `(x, z)`.
 */
export function getNeededHarareSectorDescriptors(
  x: number,
  z: number,
  radiusMeters = 2200
): { key: string; sx: number; sz: number; file: string; count: number }[] {
  if (!HARARE_OPEN_WORLD.osmHydrated) return [];
  const szM = HARARE_OPEN_WORLD.sectorSizeMeters;
  const minSx = Math.floor((x - radiusMeters) / szM);
  const maxSx = Math.floor((x + radiusMeters) / szM);
  const minSz = Math.floor((z - radiusMeters) / szM);
  const maxSz = Math.floor((z + radiusMeters) / szM);
  const needed: { key: string; sx: number; sz: number; file: string; count: number }[] = [];

  for (let sx = minSx; sx <= maxSx; sx += 1) {
    for (let sz = minSz; sz <= maxSz; sz += 1) {
      const key = `${sx}_${sz}`;
      if (HARARE_OPEN_WORLD.loadedSectorKeys.has(key)) continue;
      const meta = HARARE_OPEN_WORLD.availableSectors.get(key);
      if (meta) needed.push(meta);
    }
  }
  return needed;
}

/**
 * Fast O(1) spatial query returning all loaded OSM road segments intersecting a world rectangle.
 */
export function getHarareRoadSegmentsInRect(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): OpenWorldRoadSegment[] {
  const x0 = Math.floor(minX / SPATIAL_CELL_SIZE);
  const x1 = Math.floor(maxX / SPATIAL_CELL_SIZE);
  const z0 = Math.floor(minZ / SPATIAL_CELL_SIZE);
  const z1 = Math.floor(maxZ / SPATIAL_CELL_SIZE);
  const seen = new Set<string>();
  const out: OpenWorldRoadSegment[] = [];

  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      const bucket = segmentGrid.get(cellKey(cx, cz));
      if (!bucket) continue;
      for (const seg of bucket) {
        if (seen.has(seg.id)) continue;
        if (seg.maxX < minX || seg.minX > maxX || seg.maxZ < minZ || seg.minZ > maxZ) continue;
        seen.add(seg.id);
        out.push(seg);
      }
    }
  }
  return out;
}

export function getHarareNodesInRect(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): OpenWorldNode[] {
  const x0 = Math.floor(minX / SPATIAL_CELL_SIZE);
  const x1 = Math.floor(maxX / SPATIAL_CELL_SIZE);
  const z0 = Math.floor(minZ / SPATIAL_CELL_SIZE);
  const z1 = Math.floor(maxZ / SPATIAL_CELL_SIZE);
  const out: OpenWorldNode[] = [];
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      const bucket = nodeGrid.get(cellKey(cx, cz));
      if (!bucket) continue;
      for (const n of bucket) {
        if (n.x >= minX && n.x <= maxX && n.z >= minZ && n.z <= maxZ) {
          out.push(n);
        }
      }
    }
  }
  return out;
}

export function getHararePotholesInRect(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): HararePotholeHazard[] {
  const x0 = Math.floor(minX / SPATIAL_CELL_SIZE);
  const x1 = Math.floor(maxX / SPATIAL_CELL_SIZE);
  const z0 = Math.floor(minZ / SPATIAL_CELL_SIZE);
  const z1 = Math.floor(maxZ / SPATIAL_CELL_SIZE);
  const out: HararePotholeHazard[] = [];
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      const bucket = potholeGrid.get(cellKey(cx, cz));
      if (!bucket) continue;
      for (const p of bucket) {
        if (p.x >= minX && p.x <= maxX && p.z >= minZ && p.z <= maxZ) {
          out.push(p);
        }
      }
    }
  }
  return out;
}

function sampleRoadSurfaceOnNetwork(
  net: HarareOpenWorldNetwork,
  x: number,
  z: number,
  isRaining = false,
  headingRad?: number
): RoadSurfaceSample {
  const cx = Math.floor(x / SPATIAL_CELL_SIZE);
  const cz = Math.floor(z / SPATIAL_CELL_SIZE);

  // Gather candidate segments from 3x3 spatial buckets (fast O(1)!), expanding if far off-road
  let candidates: OpenWorldRoadSegment[] = [];
  for (let ring = 1; ring <= 3 && candidates.length === 0; ring += 1) {
    const seen = new Set<string>();
    for (let dx = -ring; dx <= ring; dx += 1) {
      for (let dz = -ring; dz <= ring; dz += 1) {
        const bucket = segmentGrid.get(cellKey(cx + dx, cz + dz));
        if (!bucket) continue;
        for (const seg of bucket) {
          if (!seen.has(seg.id)) {
            seen.add(seg.id);
            candidates.push(seg);
          }
        }
      }
    }
  }
  if (candidates.length === 0) {
    candidates = net.segments;
  }

  let bestDistSq = Infinity;
  let bestSeg = candidates[0] ?? net.segments[0];
  let bestPt = { x: 0, z: 0 };
  let bestTangent = { x: 1, z: 0 };
  let bestSignedOffset = 0;

  for (const seg of candidates) {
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
        bestSignedOffset = dx * tz - dz * tx;
      }
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const halfRoad = bestSeg.widthMeters * 0.5;
  const onRoad = dist <= halfRoad + 0.85;
  const onShoulder = !onRoad && dist <= halfRoad + 4.2;

  const isUnpaved =
    bestSeg.surfaceType === 'unpaved' ||
    bestSeg.surfaceType === 'dirt' ||
    bestSeg.surfaceType === 'gravel' ||
    bestSeg.surfaceType === 'earth';
  let baseFriction = onRoad
    ? (isUnpaved ? 0.82 : 1.0) - bestSeg.surfaceWear * 0.12
    : onShoulder
      ? 0.68
      : 0.48;
  if (isRaining) {
    baseFriction *= onRoad ? 0.78 : 0.7;
  }

  // Real OSM one-way direction check (if driving opposite a oneway=yes street!)
  let wrongWay = false;
  if (bestSeg.oneway && onRoad && headingRad !== undefined) {
    const fx = Math.sin(headingRad);
    const fz = Math.cos(headingRad);
    const dot = fx * bestTangent.x + fz * bestTangent.z;
    if (dot < -0.45) {
      wrongWay = true;
    }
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
    oneway: bestSeg.oneway,
    isRoundabout: bestSeg.isRoundabout,
    wrongWay,
  };
}

/**
 * O(1) spatial sample of the nearest real Greater Harare OSM street surface.
 */
export function sampleHarareRoadSurface(
  x: number,
  z: number,
  isRaining = false,
  headingRad?: number
): RoadSurfaceSample {
  return sampleRoadSurfaceOnNetwork(HARARE_OPEN_WORLD, x, z, isRaining, headingRad);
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
 * Fast O(1) spatial check for Harare potholes directly under the vehicle.
 */
export function checkPotholeHit(x: number, z: number): HararePotholeHazard | null {
  const cx = Math.floor(x / SPATIAL_CELL_SIZE);
  const cz = Math.floor(z / SPATIAL_CELL_SIZE);
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const bucket = potholeGrid.get(cellKey(cx + dx, cz + dz));
      if (!bucket) continue;
      for (const p of bucket) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d <= p.radius + 0.75) {
          return p;
        }
      }
    }
  }
  return null;
}

/**
 * Returns the destination POI for a given Kombi Empire routeId.
 */
export function getDestinationPoiForRoute(routeId: string | null): HarareWorldPoi {
  if (routeId) {
    const match = HARARE_OPEN_WORLD.pois.find(
      (p) => p.kind === 'bus_stop' && p.routeId === routeId
    );
    if (match) return match;
  }
  return HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop') ?? HARARE_OPEN_WORLD.pois[0];
}

/**
 * Finds the nearest wide arterial/collector street point around `(x, z)` so spawns never land on
 * narrow private service alleys or inside bus stop shelters!
 */
function sampleSpawnArterialSurface(x: number, z: number): RoadSurfaceSample {
  const local = getHarareRoadSegmentsInRect(x - 320, x + 320, z - 320, z + 320).filter(
    (s) => s.roadClass !== 'rank_access' && s.osmHighway !== 'service' && s.lengthMeters >= 24
  );
  const arterials = local.filter(
    (s) =>
      s.roadClass === 'highway' ||
      s.roadClass === 'arterial' ||
      s.roadClass === 'cbd_avenue' ||
      s.roadClass === 'suburban'
  );
  const wideArterials = arterials.filter((s) => s.lengthMeters >= 90 && s.widthMeters >= 12.0);
  const pool = wideArterials.length > 0 ? wideArterials : arterials.length > 0 ? arterials : local;
  if (pool.length === 0) return sampleHarareRoadSurface(x, z, false);

  let bestDistSq = Infinity;
  let bestSeg = pool[0];
  let bestPt = pool[0].points[0];
  let bestTangent = { x: 1, z: 0 };
  for (const seg of pool) {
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
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSeg = seg;
        bestPt = { x: px, z: pz };
        const inv = 1 / Math.sqrt(lenSq);
        bestTangent = { x: abx * inv, z: abz * inv };
      }
    }
  }
  return {
    onRoad: true,
    onShoulder: false,
    distanceFromCenter: 0,
    signedLateralOffset: 0,
    segment: bestSeg,
    pointOnCenterline: bestPt,
    tangent: bestTangent,
    surfaceFriction: 0.94,
    surfaceWear: bestSeg.surfaceWear,
    speedLimitKmh: bestSeg.speedLimitKmh,
    districtId: bestSeg.districtId,
    oneway: bestSeg.oneway,
    isRoundabout: bestSeg.isRoundabout,
    wrongWay: false,
  };
}

/**
 * Returns a clean, legal left-hand lane spawn pose on the nearest real OSM arterial in Harare CBD.
 */
export function getCentralRankSpawnPose(): { x: number; z: number; headingRad: number } {
  const s = sampleSpawnArterialSurface(0, 0);
  const leftX = s.tangent.z;
  const leftZ = -s.tangent.x;
  const laneOff = s.oneway ? 0 : Math.min(2.5, s.segment.widthMeters * 0.24);
  return {
    x: Number((s.pointOnCenterline.x + leftX * laneOff).toFixed(1)),
    z: Number((s.pointOnCenterline.z + leftZ * laneOff).toFixed(1)),
    headingRad: Math.atan2(s.tangent.x, s.tangent.z),
  };
}

/**
 * Returns a clean legal arterial road spawn pose in any of the 16 real Greater Harare districts,
 * placed 18 m back along the carriageway so the bus stop shelter is cleanly visible ahead!
 */
export function getDistrictSpawnPose(
  districtId: MetropolitanDistrictId
): { x: number; z: number; headingRad: number } {
  if (districtId === 'cbd') return getCentralRankSpawnPose();
  const poi =
    HARARE_OPEN_WORLD.pois.find(
      (p) => p.districtId === districtId && (p.kind === 'rank_bay' || p.kind === 'bus_stop')
    ) ?? HARARE_OPEN_WORLD.pois[0];
  const s = sampleSpawnArterialSurface(poi.x, poi.z);
  const leftX = s.tangent.z;
  const leftZ = -s.tangent.x;
  const laneOff = s.oneway ? 0 : Math.min(2.5, s.segment.widthMeters * 0.24);
  // Step 16 m back along the tangent so the kombi sits cleanly in open tarmac, never inside a shelter!
  const candidateX = s.pointOnCenterline.x - s.tangent.x * 16 + leftX * laneOff;
  const candidateZ = s.pointOnCenterline.z - s.tangent.z * 16 + leftZ * laneOff;
  const verified = sampleHarareRoadSurface(candidateX, candidateZ, false);
  const vLeftX = verified.tangent.z;
  const vLeftZ = -verified.tangent.x;
  const vOff = verified.oneway ? 0 : Math.min(2.5, verified.segment.widthMeters * 0.24);
  return {
    x: Number((verified.pointOnCenterline.x + vLeftX * vOff).toFixed(1)),
    z: Number((verified.pointOnCenterline.z + vLeftZ * vOff).toFixed(1)),
    headingRad: Math.atan2(verified.tangent.x, verified.tangent.z),
  };
}

/**
 * Real Directed Dijkstra Shortest-Path Router over the genuine Greater Harare OSM Road Network.
 * Respects OSM `oneway` rules and favors higher-speed arterials for realistic kombi GPS navigation.
 */
export function computeHarareNavRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number
): HarareNavRoute {
  const startSample = sampleHarareRoadSurface(fromX, fromZ, false);
  const endSample = sampleHarareRoadSurface(toX, toZ, false);
  const startId = startSample.segment.toNodeId;
  const endId = endSample.segment.fromNodeId;

  if (startId === endId) {
    return {
      reachable: true,
      distanceMeters: Math.round(Math.hypot(toX - fromX, toZ - fromZ)),
      points: [
        { x: fromX, z: fromZ },
        { x: toX, z: toZ },
      ],
      segmentIds: [startSample.segment.id],
      roadNames: [startSample.segment.name],
    };
  }

  const dist = new Map<string, number>([[startId, 0]]);
  const meters = new Map<string, number>([[startId, 0]]);
  const prev = new Map<string, { from: string; segId: string; reverse: boolean }>();
  const heap: [number, string][] = [[0, startId]];

  let expansions = 0;
  const MAX_EXPANSIONS = 14000;

  while (heap.length > 0 && expansions < MAX_EXPANSIONS) {
    expansions += 1;
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        let sm = i;
        if (l < heap.length && heap[l][0] < heap[sm][0]) sm = l;
        if (r < heap.length && heap[r][0] < heap[sm][0]) sm = r;
        if (sm === i) break;
        const tmp = heap[i];
        heap[i] = heap[sm];
        heap[sm] = tmp;
        i = sm;
      }
    }

    const [curCost, u] = top;
    if (curCost > (dist.get(u) ?? Infinity)) continue;
    if (u === endId) break;

    const prevSegId = prev.get(u)?.segId ?? (u === startId ? startSample.segment.id : null);
    const edges = HARARE_OPEN_WORLD.adjacency.get(u);
    if (!edges) continue;
    for (const e of edges) {
      if (!isHarareTurnAllowed(prevSegId, u, e.segmentId)) continue;
      const seg = HARARE_OPEN_WORLD.segmentsById.get(e.segmentId);
      if (!seg) continue;
      // Weight favors higher speed limit roads (arterials/highways over narrow residential alleys)
      // while `meters` strictly tracks unmodified physical road distance.
      const weight = seg.lengthMeters / Math.max(0.42, seg.speedLimitKmh / 60);
      const nextCost = curCost + weight;
      if (nextCost < (dist.get(e.toNodeId) ?? Infinity)) {
        dist.set(e.toNodeId, nextCost);
        meters.set(e.toNodeId, (meters.get(u) ?? 0) + seg.lengthMeters);
        prev.set(e.toNodeId, { from: u, segId: seg.id, reverse: e.reverse });
        heap.push([nextCost, e.toNodeId]);
        let idx = heap.length - 1;
        while (idx > 0) {
          const p = (idx - 1) >> 1;
          if (heap[p][0] <= heap[idx][0]) break;
          const tmp = heap[p];
          heap[p] = heap[idx];
          heap[idx] = tmp;
          idx = p;
        }
      }
    }
  }

  if (!meters.has(endId)) {
    return {
      reachable: false,
      distanceMeters: Math.round(Math.hypot(toX - fromX, toZ - fromZ)),
      points: [
        { x: fromX, z: fromZ },
        { x: toX, z: toZ },
      ],
      segmentIds: [],
      roadNames: [],
    };
  }

  const chain: { segId: string; reverse: boolean }[] = [];
  let cur = endId;
  while (cur !== startId) {
    const step = prev.get(cur);
    if (!step) break;
    chain.push({ segId: step.segId, reverse: step.reverse });
    cur = step.from;
  }
  chain.reverse();

  const points: { x: number; z: number }[] = [{ x: startSample.pointOnCenterline.x, z: startSample.pointOnCenterline.z }];
  const segmentIds: string[] = [];
  const roadNames: string[] = [];

  for (const step of chain) {
    const seg = HARARE_OPEN_WORLD.segmentsById.get(step.segId);
    if (!seg) continue;
    segmentIds.push(seg.id);
    if (roadNames[roadNames.length - 1] !== seg.name) {
      roadNames.push(seg.name);
    }
    const pts = step.reverse ? [...seg.points].reverse() : seg.points;
    for (let i = 1; i < pts.length; i += 1) {
      points.push(pts[i]);
    }
  }
  points.push({ x: endSample.pointOnCenterline.x, z: endSample.pointOnCenterline.z });

  return {
    reachable: true,
    distanceMeters: Math.round(meters.get(endId) ?? Math.hypot(toX - fromX, toZ - fromZ)),
    points,
    segmentIds,
    roadNames,
  };
}

// =========================================================================
// PURE-TS 3D ROAD CHUNK COVERAGE, POLYLINE CLIPPING & Y-TIERING HELPERS (KE-PLAY1)
// =========================================================================

/**
 * Guaranteed minimum 3D road chunk coverage radius (meters).
 * Exceeds the 280 m minimap radius including its 280 * sqrt(2) ≈ 396 m square corners,
 * so no road visible on the minimap ever vanishes in 3D across Low, Balanced, or High presets.
 */
export const MIN_ROAD_CHUNK_RADIUS_METERS = 420;

export interface RoadChunkCoord {
  cx: number;
  cz: number;
  key: string;
}

export interface ClippedPolylinePiece {
  points: { x: number; z: number }[];
  startArcMeters: number;
  endArcMeters: number;
}

/**
 * Returns all `(cx, cz)` road chunks of size `chunkSize` whose AABB intersects the circle
 * of radius `Math.max(MIN_ROAD_CHUNK_RADIUS_METERS, activeRadiusMeters)` around `(px, pz)`.
 * Uses exact circle-vs-AABB distance so every point within the coverage radius (including
 * minimap corners at 396 m) is 100% guaranteed to belong to an active chunk.
 */
export function getRequiredRoadChunkCoords(
  px: number,
  pz: number,
  chunkSize: number,
  activeRadiusMeters: number
): RoadChunkCoord[] {
  const effectiveRadius = Math.max(MIN_ROAD_CHUNK_RADIUS_METERS, activeRadiusMeters);
  const centerCx = Math.floor(px / chunkSize);
  const centerCz = Math.floor(pz / chunkSize);
  const cellRadius = Math.ceil(effectiveRadius / chunkSize) + 1;
  const radiusSq = effectiveRadius * effectiveRadius;
  const coords: RoadChunkCoord[] = [];

  for (let dx = -cellRadius; dx <= cellRadius; dx += 1) {
    for (let dz = -cellRadius; dz <= cellRadius; dz += 1) {
      const cx = centerCx + dx;
      const cz = centerCz + dz;
      const minX = cx * chunkSize;
      const maxX = minX + chunkSize;
      const minZ = cz * chunkSize;
      const maxZ = minZ + chunkSize;
      const nearestX = Math.max(minX, Math.min(px, maxX));
      const nearestZ = Math.max(minZ, Math.min(pz, maxZ));
      const ddx = nearestX - px;
      const ddz = nearestZ - pz;
      if (ddx * ddx + ddz * ddz < radiusSq) {
        coords.push({ cx, cz, key: `${cx},${cz}` });
      }
    }
  }
  return coords;
}

/**
 * Liang–Barsky clipping of a single edge `(ax, az) -> (bx, bz)` against `[minX, maxX] × [minZ, maxZ]`,
 * with deterministic half-open ownership along `maxX` and `maxZ` boundaries so boundary-coincident
 * edges are owned by exactly one chunk (zero double-drawn overlap across chunk seams).
 */
function clipEdgeToRectHalfOpen(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): [number, number] | null {
  if (ax === bx && ax === maxX) return null;
  if (az === bz && az === maxZ) return null;

  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;

  const p0 = -dx;
  const q0 = ax - minX;
  const p1 = dx;
  const q1 = maxX - ax;
  const p2 = -dz;
  const q2 = az - minZ;
  const p3 = dz;
  const q3 = maxZ - az;

  const ps = [p0, p1, p2, p3];
  const qs = [q0, q1, q2, q3];

  for (let i = 0; i < 4; i += 1) {
    const p = ps[i];
    const q = qs[i];
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  if (t1 - t0 < 1e-6) return null;
  return [t0, t1];
}

/**
 * Clips a road polyline cleanly to a chunk rectangle `[minX, maxX] × [minZ, maxZ]`,
 * preserving exact cumulative world arc-length (`startArcMeters` / `endArcMeters`) from
 * the start of the full polyline so asphalt UVs and dashed lane markings stay 100%
 * seamless across chunk boundaries with zero double-drawn overlap and zero missing long roads.
 */
export function clipPolylineToRect(
  pts: readonly { x: number; z: number }[],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): ClippedPolylinePiece[] {
  if (pts.length < 2) return [];
  const pieces: ClippedPolylinePiece[] = [];
  let curPts: { x: number; z: number }[] | null = null;
  let curStartArc = 0;
  let curEndArc = 0;
  let arc = 0;

  const flush = () => {
    if (curPts && curPts.length >= 2 && curEndArc - curStartArc >= 0.05) {
      pieces.push({
        points: curPts,
        startArcMeters: curStartArc,
        endArcMeters: curEndArc,
      });
    }
    curPts = null;
  };

  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (edgeLen < 1e-4) continue;

    const clip = clipEdgeToRectHalfOpen(a.x, a.z, b.x, b.z, minX, maxX, minZ, maxZ);
    if (!clip) {
      flush();
      arc += edgeLen;
      continue;
    }

    const [t0, t1] = clip;
    const clippedLen = (t1 - t0) * edgeLen;
    if (clippedLen < 0.02) {
      flush();
      arc += edgeLen;
      continue;
    }

    const p0 = { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 };
    const p1 = { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 };
    const pieceArc0 = arc + t0 * edgeLen;
    const pieceArc1 = arc + t1 * edgeLen;

    if (curPts && t0 <= 1e-5) {
      const prev = curPts[curPts.length - 1];
      if (Math.hypot(prev.x - p0.x, prev.z - p0.z) <= 0.05) {
        curPts.push(p1);
        curEndArc = pieceArc1;
      } else {
        flush();
        curPts = [p0, p1];
        curStartArc = pieceArc0;
        curEndArc = pieceArc1;
      }
    } else {
      flush();
      curPts = [p0, p1];
      curStartArc = pieceArc0;
      curEndArc = pieceArc1;
    }

    if (t1 < 1 - 1e-5) {
      flush();
    }

    arc += edgeLen;
  }

  flush();
  return pieces;
}

/**
 * Trims `trimMeters` cleanly from both ends of a polyline so yellow edge lines stop cleanly
 * at junction aprons instead of overlapping and Z-fighting across intersections.
 */
export function trimPolylineEndpoints(
  pts: readonly { x: number; z: number }[],
  trimMeters: number
): { x: number; z: number }[] {
  if (pts.length < 2 || trimMeters <= 0.1) return pts.map((p) => ({ x: p.x, z: p.z }));
  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  }
  const total = cum[cum.length - 1];
  if (total <= trimMeters * 2.15) return [];

  const sampleAt = (dist: number): { x: number; z: number } => {
    for (let i = 0; i < pts.length - 1; i += 1) {
      if (dist <= cum[i + 1]) {
        const span = Math.max(1e-4, cum[i + 1] - cum[i]);
        const t = Math.max(0, Math.min(1, (dist - cum[i]) / span));
        return {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
          z: pts[i].z + (pts[i + 1].z - pts[i].z) * t,
        };
      }
    }
    return { x: pts[pts.length - 1].x, z: pts[pts.length - 1].z };
  };

  const startDist = trimMeters;
  const endDist = total - trimMeters;
  const out: { x: number; z: number }[] = [sampleAt(startDist)];
  for (let i = 1; i < pts.length - 1; i += 1) {
    if (cum[i] > startDist + 0.25 && cum[i] < endDist - 0.25) {
      out.push({ x: pts[i].x, z: pts[i].z });
    }
  }
  out.push(sampleAt(endDist));
  return out;
}

/**
 * Deterministic, strictly monotonic road-class Y elevation (meters):
 *   motorway (0.038) > trunk (0.034) > primary (0.030) > secondary (0.026)
 *   > tertiary (0.022) > residential (0.018) > service (0.015) > unpaved (0.012)
 *   > sunken intersection filler disc top (0.010).
 *
 * Adds a deterministic +0.001 m micro-tiebreaker for predominantly North–South segments
 * so perpendicular same-class intersections (e.g. CBD grid crossings) never share an
 * identical Y plane, while preserving strict monotonicity across all road classes.
 */
export function getRoadSurfaceElevation(
  osmHighway: string,
  roadClass: OpenRoadClass,
  surfaceType: string,
  points?: readonly { x: number; z: number }[]
): number {
  const isUnpaved =
    surfaceType === 'unpaved' ||
    surfaceType === 'dirt' ||
    surfaceType === 'gravel' ||
    surfaceType === 'earth';
  if (isUnpaved) return 0.012;

  let baseY: number;
  switch (osmHighway) {
    case 'motorway':
    case 'motorway_link':
      baseY = 0.038;
      break;
    case 'trunk':
    case 'trunk_link':
      baseY = 0.034;
      break;
    case 'primary':
    case 'primary_link':
      baseY = 0.030;
      break;
    case 'secondary':
    case 'secondary_link':
      baseY = 0.026;
      break;
    case 'tertiary':
    case 'tertiary_link':
      baseY = 0.022;
      break;
    case 'residential':
    case 'unclassified':
    case 'living_street':
      baseY = 0.018;
      break;
    case 'service':
      baseY = 0.015;
      break;
    default:
      if (roadClass === 'highway') baseY = 0.034;
      else if (roadClass === 'cbd_avenue' || roadClass === 'arterial') baseY = 0.026;
      else if (roadClass === 'suburban') baseY = 0.022;
      else if (roadClass === 'rank_access') baseY = 0.015;
      else baseY = 0.018;
      break;
  }

  let axisTieBreak = 0;
  if (points && points.length >= 2) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.abs(last.z - first.z) > Math.abs(last.x - first.x)) {
      axisTieBreak = 0.001;
    }
  }
  return baseY + axisTieBreak;
}

/**
 * Computes the exact Three.js `CanvasTexture.offset` `(u, v)` that keeps a `PlaneGeometry`
 * rotated by `rotation.x = -Math.PI / 2` and positioned at `(groundSnapX, y, groundSnapZ)`
 * 100% world-locked (zero terrain UV sliding while driving or across 200 m snap steps).
 */
export function computeWorldLockedTerrainUvOffset(
  groundSnapX: number,
  groundSnapZ: number,
  tileWorldMeters: number
): { u: number; v: number } {
  return {
    u: groundSnapX / tileWorldMeters,
    v: -groundSnapZ / tileWorldMeters,
  };
}

// =========================================================================
// KE-LIFE1 LANE D — ADDITIVE SPEED-LIMIT / SIGN METADATA EXPORTS
// -------------------------------------------------------------------------
// Read-only projections over the SAME hydrated road segments. No segment ID,
// geometry, adjacency, navigation weight, minimap projection or existing
// export is touched. Caches are keyed by `dataVersion` so streamed sectors
// are reflected without stale metadata.
// =========================================================================

export const HARARE_SPEED_LIMIT_MIN_KMH = 20;
export const HARARE_SPEED_LIMIT_MAX_KMH = 120;

export interface HarareRoadSpeedMetadata {
  segmentId: string;
  districtId: MetropolitanDistrictId;
  osmHighway: string;
  roadName: string;
  speedLimitKmh: number;
}

let speedMetadataCacheVersion = -1;
let speedMetadataCache: Map<string, HarareRoadSpeedMetadata> | null = null;
let junctionCacheVersion = -1;
let junctionCache: Map<string, string[]> | null = null;

function ensureSpeedMetadataCache(): Map<string, HarareRoadSpeedMetadata> {
  if (speedMetadataCache && speedMetadataCacheVersion === HARARE_OPEN_WORLD.dataVersion) {
    return speedMetadataCache;
  }
  const rebuilt = new Map<string, HarareRoadSpeedMetadata>();
  for (const seg of HARARE_OPEN_WORLD.segments) {
    rebuilt.set(seg.id, {
      segmentId: seg.id,
      districtId: seg.districtId,
      osmHighway: seg.osmHighway,
      roadName: seg.name,
      speedLimitKmh: seg.speedLimitKmh,
    });
  }
  speedMetadataCache = rebuilt;
  speedMetadataCacheVersion = HARARE_OPEN_WORLD.dataVersion;
  return rebuilt;
}

function ensureJunctionCache(): Map<string, string[]> {
  if (junctionCache && junctionCacheVersion === HARARE_OPEN_WORLD.dataVersion) return junctionCache;
  const rebuilt = new Map<string, string[]>();
  for (const seg of HARARE_OPEN_WORLD.segments) {
    for (const nodeId of [seg.fromNodeId, seg.toNodeId]) {
      let list = rebuilt.get(nodeId);
      if (!list) {
        list = [];
        rebuilt.set(nodeId, list);
      }
      list.push(seg.id);
    }
  }
  junctionCache = rebuilt;
  junctionCacheVersion = HARARE_OPEN_WORLD.dataVersion;
  return rebuilt;
}

/** O(1) additive speed-limit/sign lookup by the unchanged OSM segment ID. */
export function getHarareRoadSpeedMetadata(segmentId: string): HarareRoadSpeedMetadata | null {
  return ensureSpeedMetadataCache().get(segmentId) ?? null;
}

/** Additive read-only speed-limit projection for one of the 16 districts. */
export function getHarareRoadSpeedMetadataByDistrict(
  districtId: MetropolitanDistrictId
): readonly HarareRoadSpeedMetadata[] {
  const out: HarareRoadSpeedMetadata[] = [];
  for (const meta of ensureSpeedMetadataCache().values()) {
    if (meta.districtId === districtId) out.push(meta);
  }
  return out;
}

/** Real segment IDs incident to a committed OSM junction node (for robot/crossing metadata). */
export function getHarareJunctionSegmentIds(nodeId: string): readonly string[] {
  return ensureJunctionCache().get(nodeId) ?? EMPTY_JUNCTION_SEGMENT_IDS;
}

const EMPTY_JUNCTION_SEGMENT_IDS: readonly string[] = Object.freeze([]);
