import type { ModelAssetKey } from '../assets/assetRegistry';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { sampleHarareElevationMeters } from '../../../world/harareElevation';
import { getGraphicsQualityConfig, type GraphicsQualityPreset } from '../../graphicsQuality';
import type {
  HarareGeographyRecords,
  HarareOsmFootprint,
  HarareOsmLandUse,
} from '../../../world/harareGeographyContracts';
import {
  GREATER_HARARE_DISTRICTS,
  type MetropolitanDistrictId,
} from '../../../world/metropolitanHarare';
import {
  HARARE_OPEN_WORLD,
  type OpenWorldRoadSegment,
} from '../../../world/harareOpenWorldMap';
import {
  DrivingStaticInstancedRenderer,
  type CameraCullParams,
  type InstancedPlacement,
} from './drivingStaticInstancer';

/**
 * KE-LIFE1 Lane C — district-specific roadside environment dressing.
 *
 * This module is intentionally standalone: the orchestrator owns the wiring into
 * HarareDrivingScene. It consumes the existing, licensed Blender GLBs through
 * LoadedAssetBundle and delegates every GPU draw to DrivingStaticInstancedRenderer.
 * No primitive geometry, no new GLB, no dependency and no simulation state is added.
 *
 * Placement inputs are, in priority order:
 *   1. HarareGeographyRecords footprints / land-use polygons from Lane D when present;
 *   2. a deterministic fallback derived from exported district constants and the
 *      world map's 16 district POI anchors when geography is absent/unhydrated.
 * Every candidate is rejected if it intersects a road carriageway, a rank/bus-stop
 * POI, the player exclusion circle or another decor placement.
 */

export const KE_LIFE1_ENV_DECOR_VERSION = 1 as const;

export const KE_LIFE1_DECOR_CAPACITY = {
  perDistrict: { low: 6, balanced: 10, high: 14 },
  total: { low: 96, balanced: 160, high: 224 },
  visibleBatch: {
    low: { placements: 18, assetKeys: 6 },
    balanced: { placements: 28, assetKeys: 8 },
    high: { placements: 40, assetKeys: 10 },
  },
  /**
   * Conservative incremental Driving-Mode draw-call ceiling. The largest GLB layer
   * count in the curated palette is 4; the High profile admits at most 10 distinct
   * asset keys, so <= 31 instanced pool layers, rounded up to 32.
   */
  maxIncrementalDrawCalls: 32,
} as const;

/** Baked instancer layer counts for the curated GLB palette (verified from GLB materials). */
export const KE_LIFE1_DECOR_INSTANCER_LAYERS: Readonly<Partial<Record<ModelAssetKey, number>>> = {
  bldgHarareArcadedShops: 2,
  bldgCornerTuckshop: 3,
  bldgShoppingCentre: 3,
  bldgHighveldCompound: 3,
  bldgMbareMarketHall: 3,
  bldgSouthertonWarehouse: 4,
  landmarkReserveBank: 2,
  landmarkEastgateCentre: 2,
  landmarkMbareWaterTower: 3,
  landmarkBorrowdaleArch: 3,
  propMarketStall: 3,
  propVendorUmbrella: 3,
  propStreetLamp: 3,
  propBusStopShelter: 3,
  propUtilityPole: 3,
  propJacarandaTree: 1,
  propAcaciaTree: 1,
  propRoadworksBarrier: 3,
  propRoadSign: 2,
} as const;

export type KeLife1DecorKind =
  | 'shopfront'
  | 'market_hall'
  | 'vendor_stall'
  | 'vendor_umbrella'
  | 'civic_landmark'
  | 'perimeter_wall'
  | 'temporary_barrier'
  | 'street_furniture'
  | 'street_tree';

export type KeLife1DecorSource = 'osm_footprint' | 'osm_landuse' | 'district_fallback';

export interface KeLife1DecorPlacement extends InstancedPlacement {
  /** Stable descriptor id; also used as the deterministic hash seed. */
  id: string;
  districtId: MetropolitanDistrictId;
  decorKind: KeLife1DecorKind;
  source: KeLife1DecorSource;
}

export interface KeLife1DecorExclusion {
  x: number;
  z: number;
  radiusMeters: number;
}

export interface KeLife1EnvironmentDecorOptions {
  assets: LoadedAssetBundle;
  geography?: HarareGeographyRecords | null;
  graphicsPreset?: GraphicsQualityPreset;
  /** Explicit seed; district ids and stable record ids still dominate placement. */
  seed?: number;
}

export interface KeLife1DecorSyncParams {
  /** World-locked stream centre, normally the player or active chunk centre. */
  centerX: number;
  centerZ: number;
  /** Build/search radius around the centre. Defaults to 420 m. */
  radiusMeters?: number;
  /** Already-streamed local road segments; defaults to the exported world network. */
  roads?: readonly OpenWorldRoadSegment[];
  playerX?: number;
  playerZ?: number;
  /** Existing static placements the orchestrator wants decor to avoid. */
  exclusions?: readonly KeLife1DecorExclusion[];
  camera: CameraCullParams;
}

export interface KeLife1EnvironmentDecorStats {
  version: typeof KE_LIFE1_ENV_DECOR_VERSION;
  graphicsPreset: GraphicsQualityPreset;
  geographyHydrated: boolean;
  districtIds: readonly MetropolitanDistrictId[];
  placementCount: number;
  placementCap: number;
  buildingPlacements: number;
  propPlacements: number;
  visiblePlacements: number;
  drawnPoolLayers: number;
  estimatedVisibleInstancerLayers: number;
  maxIncrementalDrawCalls: number;
  assetKeyCounts: Readonly<Record<string, number>>;
}

type DecorRole =
  | 'shopfront'
  | 'wall'
  | 'market'
  | 'vendor'
  | 'civic'
  | 'street'
  | 'tree'
  | 'barrier';

interface DecorProfile {
  readonly shopfront: ModelAssetKey;
  readonly shopfrontAlt: ModelAssetKey;
  readonly wall: ModelAssetKey;
  readonly market?: ModelAssetKey;
  readonly vendor?: ModelAssetKey;
  readonly civic: ModelAssetKey;
  readonly civicAlt?: ModelAssetKey;
  readonly street: ModelAssetKey;
  readonly streetAlt: ModelAssetKey;
  readonly tree: ModelAssetKey;
  readonly barrier?: ModelAssetKey;
}

interface PlanarPoint {
  x: number;
  z: number;
}

interface ClusterContext {
  centerX: number;
  centerZ: number;
  radius: number;
  roads: readonly OpenWorldRoadSegment[];
  exclusions: readonly KeLife1DecorExclusion[];
  playerX: number;
  playerZ: number;
  perDistrictCap: number;
  list: KeLife1DecorPlacement[];
  occupied: PlanarPoint[];
}

const PROFILE_HIGH_DENSITY: DecorProfile = {
  shopfront: 'bldgCornerTuckshop',
  shopfrontAlt: 'bldgHarareArcadedShops',
  wall: 'bldgHighveldCompound',
  market: 'propMarketStall',
  vendor: 'propVendorUmbrella',
  civic: 'propRoadSign',
  street: 'propBusStopShelter',
  streetAlt: 'propStreetLamp',
  tree: 'propAcaciaTree',
  barrier: 'propRoadworksBarrier',
};

const PROFILE_COMMERCIAL: DecorProfile = {
  shopfront: 'bldgHarareArcadedShops',
  shopfrontAlt: 'bldgShoppingCentre',
  wall: 'bldgHighveldCompound',
  market: 'propMarketStall',
  vendor: 'propVendorUmbrella',
  civic: 'propRoadSign',
  street: 'propStreetLamp',
  streetAlt: 'propBusStopShelter',
  tree: 'propJacarandaTree',
};

/** Explicit 16-district palette; no district falls through to a generic placeholder. */
const DISTRICT_DECOR_PROFILES: Readonly<Record<MetropolitanDistrictId, DecorProfile>> = {
  cbd: {
    shopfront: 'bldgHarareArcadedShops',
    shopfrontAlt: 'bldgShoppingCentre',
    wall: 'bldgHighveldCompound',
    market: 'propMarketStall',
    vendor: 'propVendorUmbrella',
    civic: 'landmarkReserveBank',
    civicAlt: 'landmarkEastgateCentre',
    street: 'propStreetLamp',
    streetAlt: 'propBusStopShelter',
    tree: 'propJacarandaTree',
    barrier: 'propRoadworksBarrier',
  },
  mbare: {
    shopfront: 'bldgHarareArcadedShops',
    shopfrontAlt: 'bldgCornerTuckshop',
    wall: 'bldgHighveldCompound',
    market: 'bldgMbareMarketHall',
    vendor: 'propMarketStall',
    civic: 'landmarkMbareWaterTower',
    street: 'propBusStopShelter',
    streetAlt: 'propUtilityPole',
    tree: 'propAcaciaTree',
    barrier: 'propRoadworksBarrier',
  },
  glen_view: PROFILE_HIGH_DENSITY,
  mufakose: PROFILE_HIGH_DENSITY,
  avondale: PROFILE_COMMERCIAL,
  vainona: PROFILE_COMMERCIAL,
  warren_park: PROFILE_HIGH_DENSITY,
  chitungwiza: PROFILE_HIGH_DENSITY,
  southerton: {
    shopfront: 'bldgCornerTuckshop',
    shopfrontAlt: 'bldgSouthertonWarehouse',
    wall: 'bldgHighveldCompound',
    market: 'propMarketStall',
    vendor: 'propVendorUmbrella',
    civic: 'propRoadSign',
    street: 'propUtilityPole',
    streetAlt: 'propStreetLamp',
    tree: 'propAcaciaTree',
    barrier: 'propRoadworksBarrier',
  },
  highfield: PROFILE_HIGH_DENSITY,
  westgate: PROFILE_COMMERCIAL,
  budiriro: PROFILE_HIGH_DENSITY,
  kuwadzana: PROFILE_HIGH_DENSITY,
  dzivarasekwa: PROFILE_HIGH_DENSITY,
  mount_pleasant: PROFILE_COMMERCIAL,
  mabvuku: PROFILE_HIGH_DENSITY,
  tafara: PROFILE_HIGH_DENSITY,
  borrowdale: {
    shopfront: 'bldgShoppingCentre',
    shopfrontAlt: 'bldgHarareArcadedShops',
    wall: 'bldgHighveldCompound',
    vendor: 'propVendorUmbrella',
    civic: 'landmarkBorrowdaleArch',
    civicAlt: 'propRoadSign',
    street: 'propStreetLamp',
    streetAlt: 'propBusStopShelter',
    tree: 'propJacarandaTree',
  },
};

const DECOR_KIND_PRIORITY: Readonly<Record<KeLife1DecorKind, number>> = {
  civic_landmark: 0,
  shopfront: 1,
  perimeter_wall: 2,
  market_hall: 3,
  vendor_stall: 4,
  vendor_umbrella: 4,
  street_furniture: 5,
  street_tree: 6,
  temporary_barrier: 7,
};

function hashString(value: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mixSeed(base: number, salt: number): number {
  return (base ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
}

function hashUnit(seed: number): number {
  let x = (seed * 374761393 + 668265263) >>> 0;
  x = ((x ^ (x >>> 13)) * 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 0xffffffff;
}

function distanceSq(a: PlanarPoint, b: PlanarPoint): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

function polygonCentroid(polygon: readonly PlanarPoint[]): PlanarPoint | null {
  if (polygon.length === 0) return null;
  if (polygon.length < 3) return { x: polygon[0].x, z: polygon[0].z };
  let area = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const cross = a.x * b.z - b.x * a.z;
    area += cross;
    cx += (a.x + b.x) * cross;
    cz += (a.z + b.z) * cross;
  }
  if (Math.abs(area) < 1e-6) {
    const sum = polygon.reduce(
      (acc, p) => ({ x: acc.x + p.x, z: acc.z + p.z }),
      { x: 0, z: 0 }
    );
    return { x: sum.x / polygon.length, z: sum.z / polygon.length };
  }
  return { x: cx / (6 * area), z: cz / (6 * area) };
}

function polygonRadius(polygon: readonly PlanarPoint[], centroid: PlanarPoint): number {
  let max = 8;
  for (const p of polygon) {
    max = Math.max(max, Math.sqrt(distanceSq(p, centroid)));
  }
  return Math.min(64, max + 4);
}

function isOffRoad(
  x: number,
  z: number,
  roads: readonly OpenWorldRoadSegment[],
  marginMeters: number
): boolean {
  for (const seg of roads) {
    const clearance = seg.widthMeters * 0.5 + marginMeters;
    if (
      x < seg.minX - clearance ||
      x > seg.maxX + clearance ||
      z < seg.minZ - clearance ||
      z > seg.maxZ + clearance
    ) {
      continue;
    }
    const clearSq = clearance * clearance;
    for (let i = 0; i < seg.points.length - 1; i += 1) {
      const a = seg.points[i];
      const b = seg.points[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const t =
        lenSq > 1e-4
          ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq))
          : 0;
      const dx = x - (a.x + abx * t);
      const dz = z - (a.z + abz * t);
      if (dx * dx + dz * dz < clearSq) return false;
    }
  }
  return true;
}

function nearestRoadHeading(
  x: number,
  z: number,
  roads: readonly OpenWorldRoadSegment[]
): number {
  let bestSq = Number.POSITIVE_INFINITY;
  let heading = 0;
  for (const seg of roads) {
    const pad = seg.widthMeters + 42;
    if (x < seg.minX - pad || x > seg.maxX + pad || z < seg.minZ - pad || z > seg.maxZ + pad) {
      continue;
    }
    for (let i = 0; i < seg.points.length - 1; i += 1) {
      const a = seg.points[i];
      const b = seg.points[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
      const dx = x - (a.x + abx * t);
      const dz = z - (a.z + abz * t);
      const d2 = dx * dx + dz * dz;
      if (d2 < bestSq) {
        bestSq = d2;
        const len = Math.sqrt(lenSq);
        heading = Math.atan2(abx / len, abz / len);
      }
    }
  }
  return heading;
}

function isAwayFromPois(x: number, z: number, extra: readonly KeLife1DecorExclusion[]): boolean {
  for (const poi of HARARE_OPEN_WORLD.pois) {
    if (distanceSq({ x, z }, poi) < 14 * 14) return false;
  }
  for (const exclusion of extra) {
    const r = exclusion.radiusMeters;
    if (distanceSq({ x, z }, exclusion) < r * r) return false;
  }
  return true;
}

function isAwayFromPlaced(
  x: number,
  z: number,
  placed: readonly PlanarPoint[],
  minDistance: number
): boolean {
  const minSq = minDistance * minDistance;
  for (const p of placed) {
    if (distanceSq({ x, z }, p) < minSq) return false;
  }
  return true;
}

function decorKindForAsset(assetKey: ModelAssetKey): KeLife1DecorKind {
  switch (assetKey) {
    case 'bldgHarareArcadedShops':
    case 'bldgCornerTuckshop':
    case 'bldgShoppingCentre':
    case 'bldgSouthertonWarehouse':
      return 'shopfront';
    case 'bldgMbareMarketHall':
      return 'market_hall';
    case 'propMarketStall':
      return 'vendor_stall';
    case 'propVendorUmbrella':
      return 'vendor_umbrella';
    case 'landmarkReserveBank':
    case 'landmarkEastgateCentre':
    case 'landmarkMbareWaterTower':
    case 'landmarkBorrowdaleArch':
    case 'propRoadSign':
      return 'civic_landmark';
    case 'bldgHighveldCompound':
      return 'perimeter_wall';
    case 'propRoadworksBarrier':
      return 'temporary_barrier';
    case 'propJacarandaTree':
    case 'propAcaciaTree':
      return 'street_tree';
    default:
      return 'street_furniture';
  }
}

function isSmallProp(assetKey: ModelAssetKey): boolean {
  switch (assetKey) {
    case 'propJacarandaTree':
    case 'propAcaciaTree':
    case 'bldgHarareArcadedShops':
    case 'bldgCornerTuckshop':
    case 'bldgShoppingCentre':
    case 'bldgSouthertonWarehouse':
    case 'bldgMbareMarketHall':
    case 'bldgHighveldCompound':
    case 'landmarkReserveBank':
    case 'landmarkEastgateCentre':
    case 'landmarkMbareWaterTower':
    case 'landmarkBorrowdaleArch':
      return false;
    default:
      return true;
  }
}

function minSeparation(kind: KeLife1DecorKind): number {
  switch (kind) {
    case 'civic_landmark':
      return 28;
    case 'shopfront':
    case 'market_hall':
    case 'perimeter_wall':
      return 17;
    case 'temporary_barrier':
      return 8;
    default:
      return 10;
  }
}

function rolesForProfile(profile: DecorProfile): readonly DecorRole[] {
  const roles: DecorRole[] = ['civic', 'shopfront', 'wall', 'street', 'tree'];
  if (profile.market) roles.push('market');
  if (profile.vendor) roles.push('vendor');
  if (profile.barrier) roles.push('barrier');
  return roles;
}

function rolesForFootprint(kind: HarareOsmFootprint['kind']): readonly DecorRole[] {
  switch (kind) {
    case 'shop':
      return ['shopfront', 'street', 'vendor'];
    case 'market':
      return ['market', 'vendor', 'street'];
    case 'school':
    case 'church':
    case 'civic':
      return ['civic', 'street', 'tree'];
    case 'warehouse':
      return ['shopfront', 'barrier', 'street'];
    case 'office':
      return ['shopfront', 'street', 'tree'];
    case 'house':
      return ['wall', 'tree', 'street'];
    default:
      return ['shopfront', 'wall', 'street'];
  }
}

function rolesForLandUse(kind: HarareOsmLandUse['kind']): readonly DecorRole[] {
  switch (kind) {
    case 'commercial':
      return ['shopfront', 'vendor', 'street'];
    case 'industrial':
      return ['shopfront', 'barrier', 'street'];
    case 'civic':
      return ['civic', 'street', 'tree'];
    case 'park':
      return ['tree', 'street'];
    case 'residential':
      return ['wall', 'tree', 'street'];
    default:
      return ['shopfront', 'wall', 'street'];
  }
}

function clusterCountForFootprint(kind: HarareOsmFootprint['kind'], seed: number): number {
  const base =
    kind === 'market'
      ? 4
      : kind === 'shop' || kind === 'office'
        ? 3
        : kind === 'civic' || kind === 'school' || kind === 'church'
          ? 2
          : 2;
  return base + (hashUnit(seed) > 0.82 ? 1 : 0);
}

function resolveRole(profile: DecorProfile, role: DecorRole, u: number): ModelAssetKey | null {
  switch (role) {
    case 'shopfront':
      return u < 0.62 ? profile.shopfront : profile.shopfrontAlt;
    case 'wall':
      return profile.wall;
    case 'market':
      return profile.market ?? null;
    case 'vendor':
      return profile.vendor ?? null;
    case 'civic':
      return u < 0.7 || !profile.civicAlt ? profile.civic : profile.civicAlt;
    case 'street':
      return u < 0.58 ? profile.street : profile.streetAlt;
    case 'tree':
      return profile.tree;
    case 'barrier':
      return profile.barrier ?? null;
  }
}

function districtAnchor(districtId: MetropolitanDistrictId): PlanarPoint {
  const poi =
    HARARE_OPEN_WORLD.pois.find(
      (p) => p.districtId === districtId && p.kind === 'rank_bay'
    ) ??
    HARARE_OPEN_WORLD.pois.find(
      (p) => p.districtId === districtId && p.kind === 'bus_stop'
    );
  if (poi) return { x: poi.x, z: poi.z };
  const district = GREATER_HARARE_DISTRICTS.find((d) => d.id === districtId);
  if (!district) return { x: 0, z: 0 };
  // 100 normalized map units span the exported 36 km world; CBD sits near 50/48.
  return { x: (district.mapX - 50) * 360, z: (district.mapY - 48) * 360 };
}

function sumLayerCounts(assetKeys: Iterable<ModelAssetKey>): number {
  let total = 0;
  for (const key of assetKeys) {
    total += KE_LIFE1_DECOR_INSTANCER_LAYERS[key] ?? 1;
  }
  return total;
}

export class KeLife1EnvironmentDecor {
  /** Add this group to the driving scene when integrating; this lane never wires it. */
  public readonly root: DrivingStaticInstancedRenderer['root'];
  public readonly instancer: DrivingStaticInstancedRenderer;

  private readonly graphicsPreset: GraphicsQualityPreset;
  private readonly seed: number;
  private geography: HarareGeographyRecords | null;
  private geographyVersion = 0;
  private placements: KeLife1DecorPlacement[] = [];
  private visiblePlacements: KeLife1DecorPlacement[] = [];
  private activeDistrictIds: MetropolitanDistrictId[] = [];
  private lastBuildKey = '';
  private lastVisibleCount = 0;
  private disposed = false;

  constructor(options: KeLife1EnvironmentDecorOptions) {
    this.graphicsPreset = options.graphicsPreset ?? 'balanced';
    this.seed = options.seed ?? 0x4c494645;
    this.geography = options.geography ?? null;
    this.instancer = new DrivingStaticInstancedRenderer(options.assets);
    this.root = this.instancer.root;
  }

  /** Called by the orchestrator once Lane D geography records become available. */
  public setGeography(records: HarareGeographyRecords | null): void {
    this.geography = records;
    this.geographyVersion += 1;
    this.lastBuildKey = '';
  }

  public getPlacements(): readonly KeLife1DecorPlacement[] {
    return this.placements;
  }

  public getVisiblePlacements(): readonly KeLife1DecorPlacement[] {
    return this.visiblePlacements;
  }

  public getStats(): KeLife1EnvironmentDecorStats {
    const assetKeyCounts: Record<string, number> = {};
    let buildingPlacements = 0;
    for (const p of this.placements) {
      assetKeyCounts[p.assetKey] = (assetKeyCounts[p.assetKey] ?? 0) + 1;
      if (!p.isSmallProp) buildingPlacements += 1;
    }
    const visibleKeys = new Set<ModelAssetKey>(
      this.visiblePlacements.map((p) => p.assetKey)
    );
    return {
      version: KE_LIFE1_ENV_DECOR_VERSION,
      graphicsPreset: this.graphicsPreset,
      geographyHydrated: this.geography?.osmHydrated === true,
      districtIds: [...this.activeDistrictIds],
      placementCount: this.placements.length,
      placementCap: KE_LIFE1_DECOR_CAPACITY.total[this.graphicsPreset],
      buildingPlacements,
      propPlacements: this.placements.length - buildingPlacements,
      visiblePlacements: this.lastVisibleCount,
      drawnPoolLayers: this.instancer.lastActivePoolDrawCalls,
      estimatedVisibleInstancerLayers: sumLayerCounts(visibleKeys),
      maxIncrementalDrawCalls: KE_LIFE1_DECOR_CAPACITY.maxIncrementalDrawCalls,
      assetKeyCounts,
    };
  }

  /**
   * Rebuilds (only when the bucket signature changes), camera-culls and submits one
   * bounded batch to the existing GPU instancer. Management Mode is untouched.
   */
  public sync(params: KeLife1DecorSyncParams): void {
    if (this.disposed) return;
    const radius = Math.max(120, params.radiusMeters ?? 420);
    const playerX = params.playerX ?? params.centerX;
    const playerZ = params.playerZ ?? params.centerZ;
    const roads = (params.roads ?? HARARE_OPEN_WORLD.segments).filter(
      (seg) =>
        seg.maxX >= params.centerX - radius - 80 &&
        seg.minX <= params.centerX + radius + 80 &&
        seg.maxZ >= params.centerZ - radius - 80 &&
        seg.minZ <= params.centerZ + radius + 80
    );
    const exclusions = params.exclusions ?? [];
    const buildKey = [
      Math.round(params.centerX / 24),
      Math.round(params.centerZ / 24),
      Math.round(radius / 24),
      roads.length,
      roads[0]?.id ?? '',
      roads[roads.length - 1]?.id ?? '',
      HARARE_OPEN_WORLD.dataVersion,
      this.geographyVersion,
      this.seed,
    ].join('|');

    if (buildKey !== this.lastBuildKey) {
      this.rebuild(params.centerX, params.centerZ, radius, roads, playerX, playerZ, exclusions);
      this.lastBuildKey = buildKey;
    }

    const cap = KE_LIFE1_DECOR_CAPACITY.visibleBatch[this.graphicsPreset];
    const ordered = [...this.placements].sort((a, b) => {
      const priority = DECOR_KIND_PRIORITY[a.decorKind] - DECOR_KIND_PRIORITY[b.decorKind];
      if (priority !== 0) return priority;
      return (
        distanceSq({ x: a.x, z: a.z }, { x: playerX, z: playerZ }) -
        distanceSq({ x: b.x, z: b.z }, { x: playerX, z: playerZ })
      );
    });
    const batch: KeLife1DecorPlacement[] = [];
    const admittedKeys = new Set<ModelAssetKey>();
    for (const placement of ordered) {
      if (batch.length >= cap.placements) break;
      if (!admittedKeys.has(placement.assetKey)) {
        if (admittedKeys.size >= cap.assetKeys) continue;
        admittedKeys.add(placement.assetKey);
      }
      batch.push(placement);
    }
    this.visiblePlacements = batch;
    this.lastVisibleCount = batch.length;

    const quality = getGraphicsQualityConfig(this.graphicsPreset);
    this.instancer.syncPlacements(
      [batch],
      playerX,
      playerZ,
      quality.drivingSmallPropRadius,
      quality.drivingBuildingRadius,
      params.camera
    );
  }

  /** Deterministic GPU-resource cleanup; safe to call more than once. */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.instancer.dispose();
    this.placements = [];
    this.visiblePlacements = [];
    this.activeDistrictIds = [];
    this.lastBuildKey = '';
    this.lastVisibleCount = 0;
  }

  private rebuild(
    centerX: number,
    centerZ: number,
    radius: number,
    roads: readonly OpenWorldRoadSegment[],
    playerX: number,
    playerZ: number,
    exclusions: readonly KeLife1DecorExclusion[]
  ): void {
    const perDistrictCap = KE_LIFE1_DECOR_CAPACITY.perDistrict[this.graphicsPreset];
    const totalCap = KE_LIFE1_DECOR_CAPACITY.total[this.graphicsPreset];
    const list: KeLife1DecorPlacement[] = [];
    const occupied: PlanarPoint[] = [];
    const districtCounts = new Map<MetropolitanDistrictId, number>();
    const centre = { x: centerX, z: centerZ };
    const context: ClusterContext = {
      centerX,
      centerZ,
      radius,
      roads,
      exclusions,
      playerX,
      playerZ,
      perDistrictCap,
      list,
      occupied,
    };

    const countFor = (id: MetropolitanDistrictId): number => districtCounts.get(id) ?? 0;
    const remainingFor = (id: MetropolitanDistrictId): number =>
      Math.max(0, perDistrictCap - countFor(id));

    const geography = this.geography;
    if (geography?.osmHydrated) {
      const footprints = [...geography.footprints].sort((a, b) => a.id.localeCompare(b.id));
      for (const footprint of footprints) {
        if (list.length >= totalCap) break;
        const remaining = remainingFor(footprint.districtId);
        if (remaining <= 0) continue;
        const centroid = polygonCentroid(footprint.polygon);
        if (!centroid || distanceSq(centroid, centre) > (radius + 40) ** 2) continue;
        const seedBase = hashString(`foot:${footprint.id}:${geography.contractVersion}`);
        this.addCluster({
          context,
          districtId: footprint.districtId,
          profile: DISTRICT_DECOR_PROFILES[footprint.districtId],
          anchor: centroid,
          clusterRadius: polygonRadius(footprint.polygon, centroid),
          roles: rolesForFootprint(footprint.kind),
          maxAdd: Math.min(remaining, clusterCountForFootprint(footprint.kind, seedBase)),
          seedBase,
          source: 'osm_footprint',
        });
      }

      const landUse = [...geography.landUse].sort((a, b) => a.id.localeCompare(b.id));
      for (const area of landUse) {
        if (list.length >= totalCap) break;
        if (countFor(area.districtId) >= Math.ceil(perDistrictCap * 0.6)) continue;
        const centroid = polygonCentroid(area.polygon);
        if (!centroid || distanceSq(centroid, centre) > (radius + 40) ** 2) continue;
        const seedBase = hashString(`land:${area.id}:${geography.contractVersion}`);
        this.addCluster({
          context,
          districtId: area.districtId,
          profile: DISTRICT_DECOR_PROFILES[area.districtId],
          anchor: centroid,
          clusterRadius: polygonRadius(area.polygon, centroid),
          roles: rolesForLandUse(area.kind),
          maxAdd: Math.min(remainingFor(area.districtId), 3),
          seedBase,
          source: 'osm_landuse',
        });
      }
    }

    // Deterministic fallback from exported district constants + world-map POI anchors.
    // Fills only districts the OSM footprints did not already dress.
    for (const district of GREATER_HARARE_DISTRICTS) {
      if (list.length >= totalCap) break;
      const id = district.id;
      const remaining = remainingFor(id);
      if (remaining <= 0) continue;
      const anchor = districtAnchor(id);
      if (distanceSq(anchor, centre) > (radius + 120) ** 2) continue;
      const seedBase = hashString(`district:${id}:${this.seed}`);
      this.addCluster({
        context,
        districtId: id,
        profile: DISTRICT_DECOR_PROFILES[id],
        anchor,
        clusterRadius: 78,
        roles: rolesForProfile(DISTRICT_DECOR_PROFILES[id]),
        maxAdd: Math.min(remaining, 8),
        seedBase,
        source: 'district_fallback',
      });
    }

    list.sort((a, b) => a.id.localeCompare(b.id));
    const capped = list.slice(0, totalCap);
    this.placements = capped;
    const ids = new Set<MetropolitanDistrictId>(capped.map((p) => p.districtId));
    this.activeDistrictIds = GREATER_HARARE_DISTRICTS.filter((d) => ids.has(d.id)).map(
      (d) => d.id
    );
  }

  private addCluster(params: {
    context: ClusterContext;
    districtId: MetropolitanDistrictId;
    profile: DecorProfile;
    anchor: PlanarPoint;
    clusterRadius: number;
    roles: readonly DecorRole[];
    maxAdd: number;
    seedBase: number;
    source: KeLife1DecorSource;
  }): void {
    const { context } = params;
    let added = 0;
    const attemptsPerRole = 3;
    for (let i = 0; i < params.roles.length * attemptsPerRole && added < params.maxAdd; i += 1) {
      const role = params.roles[Math.floor(i / attemptsPerRole) % params.roles.length];
      const attempt = i % attemptsPerRole;
      const roleSeed = mixSeed(params.seedBase, i + 1);
      const u = hashUnit(roleSeed);
      const assetKey = resolveRole(params.profile, role, u);
      if (!assetKey) continue;
      const angle =
        hashUnit(mixSeed(roleSeed, 101)) * Math.PI * 2 + attempt * 2.399963229728653;
      const distance = 12 + hashUnit(mixSeed(roleSeed, 202)) * params.clusterRadius + attempt * 6;
      const x = params.anchor.x + Math.cos(angle) * distance;
      const z = params.anchor.z + Math.sin(angle) * distance;
      if (distanceSq({ x, z }, { x: context.centerX, z: context.centerZ }) > (context.radius + 24) ** 2) {
        continue;
      }
      const decorKind = decorKindForAsset(assetKey);
      if (
        this.tryAddPlacement({
          context,
          districtId: params.districtId,
          assetKey,
          decorKind,
          source: params.source,
          x,
          z,
          seed: roleSeed,
        })
      ) {
        added += 1;
      }
    }
  }

  private tryAddPlacement(params: {
    context: ClusterContext;
    districtId: MetropolitanDistrictId;
    assetKey: ModelAssetKey;
    decorKind: KeLife1DecorKind;
    source: KeLife1DecorSource;
    x: number;
    z: number;
    seed: number;
  }): boolean {
    const { context } = params;
    const smallProp = isSmallProp(params.assetKey);
    const roadMargin = params.decorKind === 'civic_landmark' ? 9 : smallProp ? 2.6 : 7.5;
    if (!isOffRoad(params.x, params.z, context.roads, roadMargin)) return false;
    if (!isAwayFromPois(params.x, params.z, context.exclusions)) return false;
    if (
      distanceSq(
        { x: params.x, z: params.z },
        { x: context.playerX, z: context.playerZ }
      ) <
      16 * 16
    ) {
      return false;
    }
    if (
      !isAwayFromPlaced(
        params.x,
        params.z,
        context.occupied,
        minSeparation(params.decorKind)
      )
    ) {
      return false;
    }

    const roadHeading = nearestRoadHeading(params.x, params.z, context.roads);
    const facingSign = hashUnit(mixSeed(params.seed, 303)) < 0.5 ? -1 : 1;
    const jitter = (hashUnit(mixSeed(params.seed, 404)) - 0.5) * 0.12;
    const rotY = (roadHeading === 0 && context.roads.length === 0
      ? hashUnit(mixSeed(params.seed, 505)) * Math.PI * 2
      : roadHeading + facingSign * Math.PI * 0.5) + jitter;
    const scaleRaw =
      params.decorKind === 'civic_landmark'
        ? 1
        : smallProp
          ? 0.94 + hashUnit(mixSeed(params.seed, 606)) * 0.14
          : 0.98 + hashUnit(mixSeed(params.seed, 707)) * 0.06;
    const scale = Math.round(scaleRaw * 100) / 100;
    const id = `${params.source}:${params.districtId}:${params.assetKey}:${context.list.length}`;

    context.list.push({
      id,
      districtId: params.districtId,
      decorKind: params.decorKind,
      source: params.source,
      assetKey: params.assetKey,
      x: Math.round(params.x * 100) / 100,
      y: sampleHarareElevationMeters(params.x, params.z),
      z: Math.round(params.z * 100) / 100,
      rotY: Math.round(rotY * 1000) / 1000,
      scale,
      isSmallProp: smallProp,
    });
    context.occupied.push({ x: params.x, z: params.z });
    return true;
  }
}
