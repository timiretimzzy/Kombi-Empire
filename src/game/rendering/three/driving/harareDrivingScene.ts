import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HarareDrivingSession } from '../../../driving/drivingSession';
import type { CivilianVehicleKind } from '../../../driving/openWorldTraffic';
import type { RankNpcAgent } from '../../../driving/rankNpcSimulation';
import type { SimulationSnapshot } from '../../../simulation/engine';
import { getHarareGeographyRecords } from '../../../world/harareRoadInfrastructure';
import {
  clipPolylineToRect,
  computeWorldLockedTerrainUvOffset,
  getHarareBuildingFootprintsInRect,
  getHarareNodesInRect,
  getHararePotholesInRect,
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  getRequiredRoadChunkCoords,
  getRoadSurfaceElevation,
  gpsToHarareMeters,
  harareMetersToGps,
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  MIN_ROAD_CHUNK_RADIUS_METERS,
  sampleHarareRoadSurface,
  trimPolylineEndpoints,
  type OpenWorldRoadSegment,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../../world/harareOpenWorldMap';
import {
  sampleHarareAslMeters,
  sampleHarareElevationMeters,
  sampleHarareSurfacePitchRad,
} from '../../../world/harareElevation';
import { getRoadLaneLayout } from '../../../world/harareLaneGeometry';
import {
  buildCleanSidewalkSpans,
  buildLaneCenteredNavPath,
  type LaneCenteredNavPoint,
} from '../../../world/harareRoadSurfaceGeometry';
import {
  computeBridgePierPlacements,
  getSegmentElevationProfile,
  sampleSegmentDeckLiftMeters,
  sampleSegmentVerticalPitchRad,
  type SegmentElevationProfile,
} from '../../../world/harareElevatedStructures';
import {
  evaluateJunctionSignal,
  getSignalizedJunctionsInRect,
} from '../../../driving/harareJunctionControl';
import type { MetropolitanDistrictId } from '../../../world/metropolitanHarare';
import {
  createCivilianInstancedPool,
  OPEN_WORLD_CIVILIAN_ASSET_KEYS,
  type CivilianAssetKey,
} from '../animation/ambientTraffic3d';
import type { ModelAssetKey } from '../assets/assetRegistry';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import {
  getGraphicsQualityConfig,
  loadGraphicsQualityPreset,
  type GraphicsQualityPreset,
} from '../../graphicsQuality';
import {
  buildBatchedStaticEnvironment,
  disposeBatchedStaticGroup,
} from '../environment/staticEnvironmentBatcher';
import {
  DrivingStaticInstancedRenderer,
  type InstancedPlacement,
} from './drivingStaticInstancer';
import {
  assembleModularKombi3D,
  type AssembledKombi3D,
} from '../vehicles/modularKombiAssembler';
import { KeLife1EnvironmentDecor } from './keLife1EnvironmentDecor';
import { KeLife1NpcScene } from './keLife1NpcScene';

/**
 * Kombi Empire — 1:1 Real OpenStreetMap Greater Harare 3D Driving Engine (KE-VD2 / ADR-014)
 * -----------------------------------------------------------------------------------------
 * Dynamically streams the genuine 36 km × 36 km 1:1 Greater Harare OpenStreetMap road network
 * (`59,600` connected segments · `7,559 km` of real streets across all 16 districts):
 *   - Lazy-hydrates `harare-manifest.json` + on-demand `2 km × 2 km` residential road sectors
 *   - Builds merged GPU road chunks (`450 m × 450 m`) on the fly (PBR asphalt, Zimbabwean
 *     red-earth unpaved roads, kerbs/pavements, yellow shoulders, white dashed dividers,
 *     one-way directional chevrons, roundabout islands, and 3D potholes)
 *   - Populates all 14 Blender 4.5 architectural families & 12 streetscape props with strict
 *     road-clearance checks (ZERO box buildings, ZERO buildings clipping into OSM roads!)
 *   - Renders ALL 7 sculpted Blender 4.5 civilian traffic models via 14 GPU InstancedMesh draws
 *   - Renders a live 3D amber Dijkstra GPS route ribbon + animated RHD Cockpit steering wheel!
 */

export type DrivingCameraMode = 'chase' | 'far_chase' | 'hood' | 'cockpit';

const CAMERA_MODES: readonly DrivingCameraMode[] = ['chase', 'far_chase', 'hood', 'cockpit'];
const CHUNK_SIZE = 420; // 420 m x 420 m dynamic road + building streaming chunks
const CHUNK_ACTIVE_RADIUS = 720;
const BASE_URL = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
/** Cache-busting dataset token so returning browsers never serve stale pre-KE-GEO1 road JSON. */
export const HARARE_OSM_DATASET_VERSION = 'ke-geo2-20261214';

interface RenderWorldChunk {
  key: string;
  cx: number;
  cz: number;
  builtDataVersion: number;
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  placements: InstancedPlacement[];
}

function deterministicHash(seed: number): number {
  let x = (seed * 374761393 + 668265263) >>> 0;
  x = ((x ^ (x >>> 13)) * 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 0xffffffff;
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function civilianKindToAssetKey(kind: CivilianVehicleKind): CivilianAssetKey {
  switch (kind) {
    case 'civ_honda_fit':
      return 'civHondaFit';
    case 'civ_corolla_sedan':
      return 'civCorollaSedan';
    case 'civ_hilux_bakkie':
      return 'civHiluxBakkie';
    case 'civ_isuzu_truck':
      return 'civIsuzuTruck';
    case 'civ_toyota_vitz':
      return 'civToyotaVitz';
    case 'civ_toyota_wish':
      return 'civToyotaWish';
    case 'civ_zupco_bus':
      return 'civZupcoBus';
  }
}

let osmManifestLoadPromise: Promise<void> | null = null;
const inFlightSectorFetches = new Map<string, Promise<number>>();

/**
 * Loads `public/data/harare-roads/harare-manifest.json` cleanly once in the browser
 * with versioned cache-busting and automatic retry so live players never get stuck
 * on the 25-node approximate bootstrap fallback.
 */
export function ensureHarareOsmManifestLoaded(): Promise<void> {
  if (HARARE_OPEN_WORLD.osmHydrated) return Promise.resolve();
  if (osmManifestLoadPromise) return osmManifestLoadPromise;
  const manifestUrl = `${BASE_URL}data/harare-roads/harare-manifest.json?v=${HARARE_OSM_DATASET_VERSION}`;
  const fetchOnce = async (): Promise<RawOsmManifest> => {
    const res = await fetch(manifestUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as RawOsmManifest;
  };
  osmManifestLoadPromise = fetchOnce()
    .catch(async () => {
      await new Promise((r) => setTimeout(r, 1200));
      return fetchOnce();
    })
    .then((json) => {
      hydrateHarareOsmManifest(json);
    })
    .catch((err) => {
      console.warn('[HarareOSM] Manifest load fallback active:', err);
      osmManifestLoadPromise = null;
    });
  return osmManifestLoadPromise;
}

/**
 * Streams any uncached `2 km x 2 km` real OSM residential street sectors around `(x, z)`.
 * Coalesces concurrent requests for the same sector so callers cleanly await completion!
 */
export function streamHarareOsmSectorsAround(x: number, z: number, radiusMeters = 2400): Promise<number> {
  const needed = getNeededHarareSectorDescriptors(x, z, radiusMeters);
  if (needed.length === 0) return Promise.resolve(0);

  const jobs = needed.map((desc) => {
    const existing = inFlightSectorFetches.get(desc.key);
    if (existing) return existing;
    const p = fetch(`${BASE_URL}data/harare-roads/sectors/${desc.file}?v=${HARARE_OSM_DATASET_VERSION}`)
      .then(async (res) => {
        if (!res.ok) return 0;
        const json = (await res.json()) as RawOsmSectorFile;
        return ingestHarareOsmSector(json);
      })
      .catch(() => 0)
      .finally(() => {
        inFlightSectorFetches.delete(desc.key);
      });
    inFlightSectorFetches.set(desc.key, p);
    return p;
  });

  return Promise.all(jobs).then((counts) => counts.reduce((a, b) => a + b, 0));
}

export class HarareDrivingScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public cameraMode: DrivingCameraMode = 'chase';

  private readonly assets: LoadedAssetBundle;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly groundMesh: THREE.Mesh;
  private readonly chunkRoot = new THREE.Group();
  private readonly geoInspectorRoot = new THREE.Group();
  private geoInspectorEnabled = false;
  private lastGeoInspectCellKey = '';
  private readonly activeChunks = new Map<string, RenderWorldChunk>();

  // Shared road materials across all streamed chunks (MeshLambertMaterial slashes Intel HD 520 & mobile pixel shader cost!)
  private readonly asphaltMat: THREE.MeshLambertMaterial;
  private readonly unpavedMat: THREE.MeshLambertMaterial;
  private readonly sidewalkMat: THREE.MeshLambertMaterial;
  private readonly lotPadMat: THREE.MeshLambertMaterial;
  private readonly yellowLineMat: THREE.MeshLambertMaterial;
  private readonly whiteLineMat: THREE.MeshLambertMaterial;
  private readonly islandMat: THREE.MeshLambertMaterial;
  private readonly potholeMat: THREE.MeshLambertMaterial;
  private readonly concreteDeckMat: THREE.MeshLambertMaterial;
  private readonly bridgeUndersideMat: THREE.MeshLambertMaterial;
  private readonly bridgeShadowMat: THREE.MeshBasicMaterial;
  private smoothedPlayerDeckLift = 0;
  private lastPlayerElevX = Number.NaN;
  private lastPlayerElevZ = Number.NaN;
  private readonly groundTex: THREE.CanvasTexture;
  private readonly skyDomeMesh: THREE.Mesh;
  private readonly skyDomeTopColor = new THREE.Color('#4B86C4');
  private readonly skyDomeMidColor = new THREE.Color('#8CB8DF');
  private readonly skyDomeHorizColor = new THREE.Color('#DCE7EE');
  private lastSkyPaletteKey = '';

  // Hero player kombi + grounded contact shadow + zero-recompile headlight beam + RHD Cockpit!
  private heroKombi: AssembledKombi3D | null = null;
  private heroVehicleId: string | null = null;
  private readonly heroPivot = new THREE.Group();
  private readonly heroContactShadow: THREE.Mesh;
  private readonly heroHeadlightBeams: THREE.Mesh;
  private readonly cockpitRig = new THREE.Group();
  private readonly steeringWheelPivot = new THREE.Group();
  private readonly headlightL: THREE.SpotLight;
  private readonly headlightR: THREE.SpotLight;
  private readonly headlightTargetL = new THREE.Object3D();
  private readonly headlightTargetR = new THREE.Object3D();
  private headlightsAttached = false;

  // 14-DC GPU-Instanced Sculpted Blender 4.5 civilian traffic pool (ALL 7 vehicle models!)
  private readonly trafficRoot = new THREE.Group();
  private readonly trafficPools = new Map<
    CivilianAssetKey,
    { bodyMesh: THREE.InstancedMesh; detailMesh: THREE.InstancedMesh }
  >();
  private readonly trafficCounts = new Map<CivilianAssetKey, number>();
  private readonly trafficDummy = new THREE.Object3D();
  private readonly trafficColorTmp = new THREE.Color();

  // KE-GEO3 GPU-Instanced 3-Aspect Approach-Oriented Harare Traffic Robots (5 DC total)
  private readonly signalPoleInstanced: THREE.InstancedMesh;
  private readonly signalHousingInstanced: THREE.InstancedMesh;
  private readonly signalRedInstanced: THREE.InstancedMesh;
  private readonly signalAmberInstanced: THREE.InstancedMesh;
  private readonly signalGreenInstanced: THREE.InstancedMesh;
  private readonly signalDummy = new THREE.Object3D();
  private readonly signalColorTmp = new THREE.Color();

  // POI glowing ground beacon rings (1 GPU InstancedMesh total!) + live 3D Dijkstra GPS route ribbon
  private readonly poiBeacons = new THREE.Group();
  private poiBeaconInstanced: THREE.InstancedMesh | null = null;
  private lastPoiVersion = -1;
  private readonly navBeam: THREE.Mesh;
  private navRibbonMesh: THREE.Mesh | null = null;
  private readonly navChevronTex: THREE.CanvasTexture;
  private readonly navRibbonMat: THREE.MeshBasicMaterial;
  private lastNavRibbonSignature = '';

  // Scene-wide GPU Instanced buildings, props, traffic lights, POI structures & commuters (KE-BETA5)
  private readonly staticInstancer: DrivingStaticInstancedRenderer;
  private readonly landmarkEntries: Array<{ group: THREE.Group; x: number; z: number }> = [];
  private instancerDirty = true;
  private lastInstancerSyncX = Number.NaN;
  private lastInstancerSyncZ = Number.NaN;
  private lastInstancerSyncYaw = Number.NaN;

  // KE-LIFE1 Stage 3 living-street presentation. Orchestrator-owned; quality rebuilds are explicit.
  private keLife1Decor: KeLife1EnvironmentDecor | null = null;
  private keLife1NpcScene: KeLife1NpcScene | null = null;
  private keLife1NpcAgents: readonly RankNpcAgent[] = [];
  private keLife1NpcPresentationEnabled = false;

  // Rain weather streaks
  private readonly rainPoints: THREE.Points;

  // Smooth spring-damped camera state (pre-allocated vectors -> 0 per-frame GC allocations!)
  private readonly camCurrentPos = new THREE.Vector3();
  private readonly camCurrentLook = new THREE.Vector3();
  private readonly camTargetPos = new THREE.Vector3();
  private readonly camTargetLook = new THREE.Vector3();
  private lastAspect = 0;
  private camInitialized = false;
  private indicatorBlinkTimer = 0;
  private sectorPollTimer = 0;
  private lastObservedOsmHydrated = false;
  private graphicsQuality: GraphicsQualityPreset = loadGraphicsQualityPreset();
  private chunkActiveRadius = CHUNK_ACTIVE_RADIUS;
  private buildingVisibleRadius = 540;
  private smallPropVisibleRadius = 250;
  private maxBuildingsPerChunk = 52;
  private maxPropsPerChunk = 36;
  private fogFarScale = 0.9;
  private shadowRefreshStride = 3;
  private frameCounter = 0;
  private lastGroundSnapX = Number.NaN;
  private lastGroundSnapZ = Number.NaN;

  constructor(
    assets: LoadedAssetBundle,
    envTexture: THREE.Texture | null,
    aspect: number
  ) {
    this.assets = assets;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8FB7DC');
    this.scene.fog = new THREE.Fog('#B9D2E6', 210, 680);
    if (envTexture) {
      this.scene.environment = envTexture;
      this.scene.environmentIntensity = 0.6;
    }

    // Raised near plane (0.55 Chase / 0.30 Cockpit) increases 24-bit depth resolution ~2.8x vs 0.2..820
    // while keeping 760 m sky dome cleanly inside far=800 m even in far_chase!
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.55, 800);

    // Highveld Harare sun + sky hemisphere lighting
    this.hemiLight = new THREE.HemisphereLight('#DCEBFF', '#6F6852', 0.94);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF3D9', 2.25);
    this.sunLight.position.set(110, 145, -75);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Shared Lambert road & terrain materials with strictly opposing polygonOffset tiers so road
    // markings NEVER Z-fight, shimmer, or appear to slide across asphalt at any camera angle!
    const asphaltTex = this.assets.textures.asphalt.clone();
    asphaltTex.needsUpdate = true;
    asphaltTex.wrapS = THREE.RepeatWrapping;
    asphaltTex.wrapT = THREE.RepeatWrapping;
    this.asphaltMat = new THREE.MeshLambertMaterial({
      color: '#C6CBD2',
      map: asphaltTex,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });

    const dirtTex = this.assets.textures.marketEarth.clone();
    dirtTex.needsUpdate = true;
    dirtTex.wrapS = THREE.RepeatWrapping;
    dirtTex.wrapT = THREE.RepeatWrapping;
    this.unpavedMat = new THREE.MeshLambertMaterial({
      color: '#D59C72', // Authentic Zimbabwean Mashonaland red earth road
      map: dirtTex,
      polygonOffset: true,
      polygonOffsetFactor: 3,
      polygonOffsetUnits: 3,
    });

    const paverTex = this.assets.textures.sidewalk.clone();
    paverTex.needsUpdate = true;
    paverTex.wrapS = THREE.RepeatWrapping;
    paverTex.wrapT = THREE.RepeatWrapping;
    this.sidewalkMat = new THREE.MeshLambertMaterial({
      color: '#B6AEA0',
      map: paverTex,
    });

    this.lotPadMat = new THREE.MeshLambertMaterial({
      color: '#9B968B',
      map: paverTex,
      polygonOffset: true,
      polygonOffsetFactor: 4,
      polygonOffsetUnits: 4,
    });

    this.yellowLineMat = new THREE.MeshLambertMaterial({
      color: '#E8A832',
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.whiteLineMat = new THREE.MeshLambertMaterial({
      color: '#EAE7DE',
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.islandMat = new THREE.MeshLambertMaterial({ color: '#5D7D48' });
    this.potholeMat = new THREE.MeshLambertMaterial({
      color: '#24272B',
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    // KE-GEO4 structural concrete, underside soffit & under-bridge ambient shadow materials
    this.concreteDeckMat = new THREE.MeshLambertMaterial({ color: '#A4A7AC' });
    this.bridgeUndersideMat = new THREE.MeshLambertMaterial({
      color: '#5A5E66',
      side: THREE.DoubleSide,
    });
    this.bridgeShadowMat = new THREE.MeshBasicMaterial({
      color: '#0C0F14',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // Procedural Highveld Zimbabwean grass + Mashonaland red-earth terrain heightfield (no flat green plane!)
    this.groundTex = createHighveldTerrainTexture();
    const groundGeo = new THREE.PlaneGeometry(2400, 2400, 48, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshLambertMaterial({
      map: this.groundTex,
      polygonOffset: true,
      polygonOffsetFactor: 5,
      polygonOffsetUnits: 5,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.position.y = -0.14;
    this.groundMesh.receiveShadow = false;
    this.updateGroundElevation(0, 0);
    this.scene.add(this.groundMesh);

    // Atmospheric Highveld Sky Dome (zenith -> horizon gradient synced to Harare time & weather!)
    this.skyDomeMesh = createHighveldSkyDome();
    this.scene.add(this.skyDomeMesh);

    this.scene.add(this.chunkRoot);
    this.geoInspectorRoot.visible = false;
    this.scene.add(this.geoInspectorRoot);
    this.scene.add(this.poiBeacons);

    // Scene-wide GPU instanced static world renderer (KE-BETA5: ~90% fewer draw calls in CBD!)
    this.staticInstancer = new DrivingStaticInstancedRenderer(assets);
    this.scene.add(this.staticInstancer.root);

    // Mount 4 iconic Blender 4.5 Harare Hero Landmarks at their real 1:1 GPS anchors (batched!)
    this.mountIconicHarareLandmarks();

    // Build GPU-instanced pools for ALL 7 Blender 4.5 sculpted civilian vehicles (14 DC total!)
    for (const key of OPEN_WORLD_CIVILIAN_ASSET_KEYS) {
      const pool = createCivilianInstancedPool(assets, key, 16);
      pool.bodyMesh.count = 0;
      pool.detailMesh.count = 0;
      this.trafficPools.set(key, pool);
      this.trafficRoot.add(pool.bodyMesh, pool.detailMesh);
    }
    this.scene.add(this.trafficRoot);

    // KE-GEO3 GPU-instanced 3-aspect Harare traffic robots (poles, visor housings, R/A/G lenses = 5 DC)
    const sigCap = 96; // Up to 48 nearby signalized junctions × 2 orthogonal approaches (NS + EW)
    const sigPoleGeo = new THREE.CylinderGeometry(0.09, 0.11, 4.3, 6);
    sigPoleGeo.translate(0, 2.15, 0);
    const sigPoleMat = new THREE.MeshLambertMaterial({ color: '#262b33' });
    this.signalPoleInstanced = new THREE.InstancedMesh(sigPoleGeo, sigPoleMat, sigCap);
    this.signalPoleInstanced.count = 0;
    this.signalPoleInstanced.frustumCulled = false;

    const sigHouseGeo = new THREE.BoxGeometry(0.46, 1.2, 0.34);
    const sigHouseMat = new THREE.MeshLambertMaterial({ color: '#161920' });
    this.signalHousingInstanced = new THREE.InstancedMesh(sigHouseGeo, sigHouseMat, sigCap);
    this.signalHousingInstanced.count = 0;
    this.signalHousingInstanced.frustumCulled = false;

    // Flush-shielded lens cylinder (0.35 m depth inside 0.34 m housing -> crisp front/back
    // visibility along the approach axis with zero oblique cross-approach lens bleed!)
    const sigLensGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.35, 10);
    sigLensGeo.rotateX(Math.PI / 2);
    const sigLensMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.signalRedInstanced = new THREE.InstancedMesh(sigLensGeo, sigLensMat, sigCap);
    this.signalAmberInstanced = new THREE.InstancedMesh(sigLensGeo, sigLensMat, sigCap);
    this.signalGreenInstanced = new THREE.InstancedMesh(sigLensGeo, sigLensMat, sigCap);
    this.signalRedInstanced.count = 0;
    this.signalAmberInstanced.count = 0;
    this.signalGreenInstanced.count = 0;
    this.signalRedInstanced.frustumCulled = false;
    this.signalAmberInstanced.frustumCulled = false;
    this.signalGreenInstanced.frustumCulled = false;
    this.scene.add(
      this.signalPoleInstanced,
      this.signalHousingInstanced,
      this.signalRedInstanced,
      this.signalAmberInstanced,
      this.signalGreenInstanced
    );

    // Live 3D amber GPS waypoint beam + Dijkstra road route ribbon
    const beamGeo = new THREE.CylinderGeometry(0.65, 2.2, 28, 14, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#E9A13B',
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.navBeam = new THREE.Mesh(beamGeo, beamMat);
    this.scene.add(this.navBeam);

    this.navChevronTex = createNavChevronTexture();
    this.navRibbonMat = new THREE.MeshBasicMaterial({
      map: this.navChevronTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });

    // Hero vehicle pivot + zero-FBO grounded contact shadow + zero-recompile headlight beam + RHD Cockpit!
    this.scene.add(this.heroPivot);
    this.heroContactShadow = createVehicleContactShadowMesh();
    this.heroPivot.add(this.heroContactShadow);
    this.heroHeadlightBeams = createHeadlightBeamMesh();
    this.heroHeadlightBeams.visible = false;
    this.heroPivot.add(this.heroHeadlightBeams);
    this.buildCockpitInteriorRig();
    this.heroPivot.add(this.cockpitRig);

    this.headlightL = new THREE.SpotLight('#FFF4D2', 0, 82, Math.PI / 4.6, 0.45, 1.3);
    this.headlightR = new THREE.SpotLight('#FFF4D2', 0, 82, Math.PI / 4.6, 0.45, 1.3);
    this.headlightL.position.set(-0.62, 0.85, 2.5);
    this.headlightR.position.set(0.62, 0.85, 2.5);
    this.headlightTargetL.position.set(-0.9, 0.1, 26);
    this.headlightTargetR.position.set(0.9, 0.1, 26);
    this.headlightL.target = this.headlightTargetL;
    this.headlightR.target = this.headlightTargetR;
    // Only attach dynamic SpotLights on High preset so Low & Balanced never trigger mid-drive shader recompiles!
    this.heroPivot.add(this.headlightTargetL, this.headlightTargetR);

    // Lightweight rain particle field around camera
    this.rainPoints = this.createRainSystem();
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // KE-LIFE1: build the quality-matched living-street roots before the first frame.
    this.createKeLife1Presentation(this.graphicsQuality);

    // Apply persisted Graphics Quality preset immediately
    this.applyGraphicsQuality(this.graphicsQuality, false);

    // Kick off real Geofabrik Harare OSM manifest hydration immediately!
    void ensureHarareOsmManifestLoaded();
  }

  /** Creates the KE-LIFE1 decor + rank NPC render roots for one graphics preset. */
  private createKeLife1Presentation(preset: GraphicsQualityPreset): void {
    const npcCapacity = preset === 'low' ? 24 : preset === 'balanced' ? 36 : 48;
    const decor = new KeLife1EnvironmentDecor({
      assets: this.assets,
      geography: getHarareGeographyRecords(),
      graphicsPreset: preset,
    });
    this.scene.add(decor.root);
    this.keLife1Decor = decor;

    const npcScene = new KeLife1NpcScene(this.assets, {
      maxInstances: npcCapacity,
      visibleRadiusMeters: preset === 'low' ? 180 : preset === 'balanced' ? 240 : 300,
    });
    this.scene.add(npcScene.root);
    this.keLife1NpcScene = npcScene;
  }

  private rebuildKeLife1Presentation(preset: GraphicsQualityPreset): void {
    if (this.keLife1Decor) {
      this.scene.remove(this.keLife1Decor.root);
      this.keLife1Decor.dispose();
      this.keLife1Decor = null;
    }
    if (this.keLife1NpcScene) {
      this.scene.remove(this.keLife1NpcScene.root);
      this.keLife1NpcScene.dispose();
      this.keLife1NpcScene = null;
    }
    this.createKeLife1Presentation(preset);
  }

  /** Called by the orchestrator after infrastructure hydration or quality changes. */
  public setKeLife1Geography(): void {
    this.keLife1Decor?.setGeography(getHarareGeographyRecords());
  }

  /** Supplies the live pure-TS rank NPC view; null restores the legacy static POI commuters. */
  public setKeLife1RankNpcAgents(agents: readonly RankNpcAgent[] | null): void {
    this.keLife1NpcAgents = agents ?? [];
    this.keLife1NpcPresentationEnabled = agents !== null;
  }

  public applyGraphicsQuality(preset: GraphicsQualityPreset, rebuildChunks = true): void {
    const presetChanged = this.graphicsQuality !== preset;
    this.graphicsQuality = preset;
    const gfx = getGraphicsQualityConfig(preset);
    this.chunkActiveRadius = gfx.drivingChunkRadius;
    this.buildingVisibleRadius = gfx.drivingBuildingRadius;
    this.smallPropVisibleRadius = gfx.drivingSmallPropRadius;
    this.maxBuildingsPerChunk = gfx.drivingBuildingsPerChunk;
    this.maxPropsPerChunk = gfx.drivingPropsPerChunk;
    this.fogFarScale = gfx.fogFarScale;
    this.shadowRefreshStride = gfx.drivingShadowRefreshStride;
    const useDynamicDrivingShadows = gfx.shadowsEnabled && gfx.drivingShadowRefreshStride > 0;
    this.sunLight.castShadow = useDynamicDrivingShadows;
    this.heroContactShadow.visible = !useDynamicDrivingShadows;
    const wantSpotLights = preset === 'high';
    if (wantSpotLights && !this.headlightsAttached) {
      this.heroPivot.add(this.headlightL, this.headlightR);
      this.headlightsAttached = true;
    } else if (!wantSpotLights && this.headlightsAttached) {
      this.heroPivot.remove(this.headlightL, this.headlightR);
      this.headlightsAttached = false;
    }
    if (useDynamicDrivingShadows && this.sunLight.shadow.mapSize.width !== gfx.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(gfx.shadowMapSize, gfx.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.rainPoints.geometry.setDrawRange(0, gfx.rainParticleCount);
    // Decor/NPC pools capture their preset at construction; rebuild roots on real changes only.
    if (presetChanged) this.rebuildKeLife1Presentation(preset);
    this.instancerDirty = true;
    if (rebuildChunks && this.activeChunks.size > 0) {
      for (const chunk of this.activeChunks.values()) {
        this.disposeChunk(chunk);
      }
      this.activeChunks.clear();
      this.staticInstancer.clearAllInstances();
    }
  }

  public shouldRefreshShadowThisFrame(): boolean {
    if (!this.sunLight.castShadow || this.shadowRefreshStride <= 0) return false;
    return this.frameCounter % this.shadowRefreshStride === 0;
  }

  public getDrivingDiagnostics(): {
    activeChunks: number;
    instancedBuildings: number;
    instancedProps: number;
    instancedPoolDraws: number;
    keLife1Decor: ReturnType<KeLife1EnvironmentDecor['getStats']> | null;
    keLife1NpcVisible: number;
    keLife1NpcDrawCalls: number;
    keLife1StaticCommutersGated: boolean;
  } {
    return {
      activeChunks: this.activeChunks.size,
      instancedBuildings: this.staticInstancer.lastBuildingCount,
      instancedProps: this.staticInstancer.lastPropCount,
      instancedPoolDraws: this.staticInstancer.lastActivePoolDrawCalls,
      keLife1Decor: this.keLife1Decor?.getStats() ?? null,
      keLife1NpcVisible: this.keLife1NpcScene?.lastVisibleCount ?? 0,
      keLife1NpcDrawCalls: this.keLife1NpcScene?.lastDrawCalls ?? 0,
      keLife1StaticCommutersGated: this.keLife1NpcPresentationEnabled,
    };
  }

  /**
   * Places Harare's 4 iconic Blender 4.5 Hero Landmarks at real 1:1 GPS coordinates,
   * collapsed via `buildBatchedStaticEnvironment` into minimal GPU draw calls!
   */
  private mountIconicHarareLandmarks(): void {
    const specs: { key: ModelAssetKey; lat: number; lon: number; rotY: number; scale: number }[] = [
      // Reserve Bank of Zimbabwe (Samora Machel Ave, CBD)
      { key: 'landmarkReserveBank', lat: -17.8261, lon: 31.0494, rotY: 0, scale: 1.0 },
      // Eastgate Centre (Robert Mugabe / 2nd St, CBD)
      { key: 'landmarkEastgateCentre', lat: -17.8322, lon: 31.0536, rotY: Math.PI / 2, scale: 1.0 },
      // Mbare Musika Water Tower & Southern Gateway
      { key: 'landmarkMbareWaterTower', lat: -17.8592, lon: 31.0428, rotY: 0, scale: 1.0 },
      // Borrowdale Sam Levy's Village Clocktower Archway
      { key: 'landmarkBorrowdaleArch', lat: -17.7564, lon: 31.1066, rotY: 0.35, scale: 1.0 },
    ];
    for (const sp of specs) {
      const gltf = this.assets.models[sp.key];
      if (!gltf) continue;
      const pos = gpsToHarareMeters(sp.lat, sp.lon);
      const batched = buildBatchedStaticEnvironment(
        [
          {
            sourceRoot: gltf.scene,
            position: new THREE.Vector3(pos.x, sampleHarareElevationMeters(pos.x, pos.z), pos.z),
            rotYDeg: THREE.MathUtils.radToDeg(sp.rotY),
            scale: sp.scale,
          },
        ],
        `HarareLandmark_${sp.key}`
      );
      batched.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.castShadow = false;
          c.receiveShadow = false;
        }
      });
      this.scene.add(batched);
      this.landmarkEntries.push({ group: batched, x: pos.x, z: pos.z });
    }
  }

  /**
   * Mounts the Blender 4.5 sculpted Right-Hand-Drive Toyota HiAce cockpit interior GLB
   * (`kombi_cockpit_rhd.glb` — curved dash, recessed instrument cluster gauges, A-pillars,
   * roof header, sun visors, rearview mirror, side mirrors, wipers, center radio & gearstick)
   * together with our live-rotating steering wheel pivot!
   */
  private buildCockpitInteriorRig(): void {
    const trimMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.55, metalness: 0.12 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#15181D', roughness: 0.52 });
    const badgeMat = new THREE.MeshStandardMaterial({ color: '#E9A13B', roughness: 0.35, metalness: 0.25 });

    const cockpitGltf = this.assets.models.kombiCockpitRhd;
    if (cockpitGltf) {
      const cockpitModel = cockpitGltf.scene.clone(true);
      cockpitModel.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.castShadow = false;
          c.receiveShadow = true;
        }
      });
      this.cockpitRig.add(cockpitModel);
    } else {
      const dashMat = new THREE.MeshStandardMaterial({ color: '#1F242B', roughness: 0.82 });
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 0.44), dashMat);
      dash.position.set(0, 1.10, 1.72);
      this.cockpitRig.add(dash);
    }

    // Live-rotating RHD steering wheel pivot (in Three.js local vehicle space, -X is RIGHT side facing +Z!)
    this.steeringWheelPivot.position.set(-0.42, 1.24, 1.43);
    this.steeringWheelPivot.rotation.x = -0.38;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 12, 32), wheelMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.042, 16), trimMat);
    hub.rotation.x = Math.PI / 2;
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.045), badgeMat);
    const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.02), wheelMat);
    spokeL.position.set(-0.08, -0.02, 0);
    const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.02), wheelMat);
    spokeR.position.set(0.08, -0.02, 0);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.02), wheelMat);
    spokeB.position.set(0, -0.09, 0);

    this.steeringWheelPivot.add(rim, hub, emblem, spokeL, spokeR, spokeB);
    this.cockpitRig.add(this.steeringWheelPivot);
    this.cockpitRig.visible = false;
  }

  public setAspect(width: number, height: number): void {
    const nextAspect = Math.max(0.5, width / Math.max(1, height));
    if (Math.abs(nextAspect - this.lastAspect) < 0.0005) return;
    this.lastAspect = nextAspect;
    this.camera.aspect = nextAspect;
    this.camera.updateProjectionMatrix();
  }

  public cycleCameraMode(): DrivingCameraMode {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    return this.cameraMode;
  }

  public setCameraMode(mode: DrivingCameraMode): void {
    this.cameraMode = mode;
  }

  public bindSession(session: HarareDrivingSession): void {
    const vehicle = session.getVehicle();
    if (this.heroKombi) {
      this.heroPivot.remove(this.heroKombi.root);
      this.heroKombi.dispose();
      this.heroKombi = null;
    }
    this.heroKombi = assembleModularKombi3D(this.assets, vehicle);
    this.heroVehicleId = vehicle.id;
    this.heroPivot.add(this.heroKombi.root);
    this.camInitialized = false;
    void ensureHarareOsmManifestLoaded().then(() =>
      streamHarareOsmSectorsAround(session.physics.x, session.physics.z)
    );
    this.syncPoiBeacons();
    this.updateActiveChunks(session.physics.x, session.physics.z);
  }

  public update(
    session: HarareDrivingSession,
    snapshot: SimulationSnapshot,
    dtSeconds: number
  ): void {
    this.frameCounter += 1;
    const phys = session.physics;
    const vehicle = session.getVehicle();
    if (!this.heroKombi || this.heroVehicleId !== vehicle.id) {
      this.bindSession(session);
    }

    // If OSM manifest just finished hydrating asynchronously, snap vehicle & refresh sectors cleanly!
    if (HARARE_OPEN_WORLD.osmHydrated && !this.lastObservedOsmHydrated) {
      this.lastObservedOsmHydrated = true;
      session.recoverToRoad();
      session.traffic.seedInitialTraffic(session.physics.x, session.physics.z);
      void streamHarareOsmSectorsAround(session.physics.x, session.physics.z, 2600);
      this.syncPoiBeacons();
    }

    // Periodically trigger sector streaming as the player drives into new 2 km x 2 km Harare sectors
    this.sectorPollTimer += dtSeconds;
    if (this.sectorPollTimer >= 0.75) {
      this.sectorPollTimer = 0;
      if (HARARE_OPEN_WORLD.osmHydrated) {
        void streamHarareOsmSectorsAround(phys.x, phys.z, 2400);
      }
    }

    // Keep infinite highveld ground centered beneath the player's kombi, conform vertices to real
    // Harare Highveld elevation, and lock UVs strictly to the snapped origin (zero texture drift!)
    const groundSnapX = Math.round(phys.x / 200) * 200;
    const groundSnapZ = Math.round(phys.z / 200) * 200;
    if (groundSnapX !== this.lastGroundSnapX || groundSnapZ !== this.lastGroundSnapZ) {
      this.lastGroundSnapX = groundSnapX;
      this.lastGroundSnapZ = groundSnapZ;
      this.groundMesh.position.set(groundSnapX, -0.14, groundSnapZ);
      this.updateGroundElevation(groundSnapX, groundSnapZ);
      const uvOffset = computeWorldLockedTerrainUvOffset(groundSnapX, groundSnapZ, 2400 / 85);
      this.groundTex.offset.set(uvOffset.u, uvOffset.v);
    }

    // 1. Sync player's real Toyota HiAce transform + layer-aware terrain/flyover/ramp elevation
    const teleported =
      !Number.isFinite(this.lastPlayerElevX) ||
      Math.hypot(phys.x - this.lastPlayerElevX, phys.z - this.lastPlayerElevZ) > 25;
    this.lastPlayerElevX = phys.x;
    this.lastPlayerElevZ = phys.z;

    const playerRoadSample = sampleHarareRoadSurface(phys.x, phys.z, false, phys.headingRad);
    let activeElevSeg = playerRoadSample.segment;
    let activeElevArc = projectPointArcAlongSegment(activeElevSeg, phys.x, phys.z);
    let targetBridgeLift = playerRoadSample.onRoad
      ? sampleSegmentDeckLiftMeters(activeElevSeg, activeElevArc)
      : 0;

    // During continuous driving, enforce vertical tier continuity so driving underneath a +5.8 m
    // flyover NEVER lifts the kombi/camera through the concrete soffit onto the upper deck!
    if (!teleported && Math.abs(targetBridgeLift - this.smoothedPlayerDeckLift) > 2.2) {
      const nearby = getHarareRoadSegmentsInRect(phys.x - 18, phys.x + 18, phys.z - 18, phys.z + 18);
      let bestMatchScore = Infinity;
      for (let i = 0; i < nearby.length; i += 1) {
        const cand = nearby[i];
        const cArc = projectPointArcAlongSegment(cand, phys.x, phys.z);
        const cLift = sampleSegmentDeckLiftMeters(cand, cArc);
        if (Math.abs(cLift - this.smoothedPlayerDeckLift) > 2.2) continue;
        // Distance to candidate centerline
        const pts = cand.points;
        let minDistSq = Infinity;
        for (let k = 0; k < pts.length - 1; k += 1) {
          const ax = pts[k].x;
          const az = pts[k].z;
          const dx = pts[k + 1].x - ax;
          const dz = pts[k + 1].z - az;
          const lsq = dx * dx + dz * dz;
          const t = lsq > 1e-6 ? Math.max(0, Math.min(1, ((phys.x - ax) * dx + (phys.z - az) * dz) / lsq)) : 0;
          const ex = phys.x - (ax + dx * t);
          const ez = phys.z - (az + dz * t);
          minDistSq = Math.min(minDistSq, ex * ex + ez * ez);
        }
        const distM = Math.sqrt(minDistSq);
        if (distM <= cand.widthMeters * 0.5 + 3.0 && distM < bestMatchScore) {
          bestMatchScore = distM;
          activeElevSeg = cand;
          activeElevArc = cArc;
          targetBridgeLift = cLift;
        }
      }
    }

    if (teleported) {
      this.smoothedPlayerDeckLift = targetBridgeLift;
    } else {
      const liftBlend = Math.min(1, dtSeconds * 16);
      this.smoothedPlayerDeckLift += (targetBridgeLift - this.smoothedPlayerDeckLift) * liftBlend;
      if (Math.abs(targetBridgeLift - this.smoothedPlayerDeckLift) < 0.01) {
        this.smoothedPlayerDeckLift = targetBridgeLift;
      }
    }
    const playerTerrainY = sampleHarareElevationMeters(phys.x, phys.z) + this.smoothedPlayerDeckLift;
    const fwdDot =
      Math.sin(phys.headingRad) * playerRoadSample.tangent.x +
      Math.cos(phys.headingRad) * playerRoadSample.tangent.z;
    const playerRampPitch = playerRoadSample.onRoad
      ? sampleSegmentVerticalPitchRad(activeElevSeg, activeElevArc, fwdDot < 0)
      : 0;
    const playerSlopePitch =
      sampleHarareSurfacePitchRad(phys.x, phys.z, phys.headingRad) + playerRampPitch;
    this.heroPivot.position.set(phys.x, playerTerrainY + Math.max(0, phys.chassisBounceY), phys.z);
    if (this.geoInspectorEnabled) {
      this.refreshGeoInspectorOverlay(phys.x, phys.z, session);
    }
    this.heroPivot.rotation.set(0, phys.headingRad, 0);
    this.cockpitRig.visible = this.cameraMode === 'cockpit';
    if (this.cockpitRig.visible) {
      this.steeringWheelPivot.rotation.z = phys.steerAngleRad * 3.2;
    }

    if (this.heroKombi) {
      this.heroKombi.root.rotation.set(phys.chassisPitchRad + playerSlopePitch, 0, phys.chassisRollRad);
      // Hide opaque exterior shell during cockpit mode so windshield sightline & animated wheel are 100% crisp!
      this.heroKombi.root.visible = this.cameraMode !== 'cockpit';
      this.heroKombi.setWheelSpin(phys.wheelSpinRad);
      this.indicatorBlinkTimer += dtSeconds;
      const blinkOn = Math.floor(this.indicatorBlinkTimer * 3.2) % 2 === 0;
      const isNight = snapshot.clock.minuteOfDay < 360 || snapshot.clock.minuteOfDay > 1090;
      const lightsActive = phys.headlightsOn || isNight;
      this.heroHeadlightBeams.visible = lightsActive && !this.headlightsAttached;
      if (this.headlightsAttached) {
        this.headlightL.visible = lightsActive;
        this.headlightR.visible = lightsActive;
        this.headlightL.intensity = lightsActive ? 30 : 0;
        this.headlightR.intensity = lightsActive ? 30 : 0;
      }
      for (const m of this.heroKombi.headlightMats) {
        m.emissiveIntensity = lightsActive ? 1.85 : 0.45;
      }
      for (const m of this.heroKombi.taillightMats) {
        m.emissiveIntensity = phys.braking ? 2.4 : lightsActive ? 1.15 : 0.45;
      }
      if (blinkOn && (phys.indicatorLeft || phys.indicatorRight || phys.hazardsOn)) {
        for (const m of this.heroKombi.drlMats) {
          m.emissiveIntensity = 2.0;
        }
      }
    }

    // 2. Keep sky dome centered and sun shadow frustum centered on kombi
    this.skyDomeMesh.position.set(phys.x, 0, phys.z);
    this.sunLight.target.position.set(phys.x, 0, phys.z);
    this.updateSkyAndWeather(snapshot, phys.x, phys.z, dtSeconds);

    // 6. Update selected Driving Camera FIRST so chunk instancer uses the exact live camera view cone!
    this.updateCamera(phys, dtSeconds);

    // 3. Dynamically stream & rebuild 420 m × 420 m road + frustum-culled GPU-instanced chunks
    this.syncPoiBeacons();
    this.updateActiveChunks(phys.x, phys.z);
    for (const lm of this.landmarkEntries) {
      const dx = lm.x - phys.x;
      const dz = lm.z - phys.z;
      lm.group.visible = dx * dx + dz * dz <= 720 * 720;
    }

    // 4. Sync all 7 Blender 4.5 sculpted civilian traffic pools + live 3D Harare traffic robots
    this.syncCivilianTraffic(session);
    this.syncTrafficSignalHeads(session);

    // 5. Update live 3D Dijkstra GPS route ribbon + destination waypoint beam
    const navTarget = session.getNavigationTarget();
    this.navBeam.position.set(
      navTarget.x,
      sampleHarareElevationMeters(navTarget.x, navTarget.z) + 14,
      navTarget.z
    );
    this.navBeam.rotation.y += dtSeconds * 0.9;
    // Animate forward-pointing navigation chevrons smoothly along the lane
    this.navChevronTex.offset.y = (this.navChevronTex.offset.y - dtSeconds * 0.85) % 1;
    this.syncNavRouteRibbon(session);

    // KE-LIFE1 rank NPCs use the already-updated camera cone; no extra render pass.
    this.syncKeLife1Npcs();
  }

  private syncNavRouteRibbon(session: HarareDrivingSession): void {
    const segIds = session.navRoute.segmentIds;
    const pts = session.navRoute.points;
    const sig = `${HARARE_OPEN_WORLD.dataVersion}_${session.navRoute.distanceMeters}_${segIds.length}_${segIds[0] ?? ''}_${segIds[segIds.length - 1] ?? ''}`;
    if (sig === this.lastNavRibbonSignature) return;
    this.lastNavRibbonSignature = sig;

    if (this.navRibbonMesh) {
      this.scene.remove(this.navRibbonMesh);
      this.navRibbonMesh.geometry.dispose();
      this.navRibbonMesh = null;
    }
    if (!session.navRoute.reachable || (segIds.length === 0 && pts.length < 2)) return;

    // KE-GEO3: Derive navigation ribbon strictly from authoritative LHT lane geometry
    // with smooth Bézier intersection fillets and exact Highveld/bridge elevation.
    const lanePath = buildLaneCenteredNavPath(
      segIds,
      { x: session.physics.x, z: session.physics.z },
      320
    );
    const geo =
      lanePath.length >= 2
        ? createElevatedRibbonGeometry(lanePath, -0.58, 0.58, 0.055, 0.28)
        : createRibbonGeometry(pts.length > 260 ? pts.slice(0, 260) : pts, -0.52, 0.52, 0.102, 0.28);
    this.navRibbonMesh = new THREE.Mesh(geo, this.navRibbonMat);
    this.navRibbonMesh.renderOrder = 4;
    this.scene.add(this.navRibbonMesh);
  }

  private syncKeLife1Decor(
    px: number,
    pz: number,
    fwdX: number,
    fwdZ: number,
    tanHalfHorizFov: number
  ): void {
    const decor = this.keLife1Decor;
    if (!decor) return;
    const exclusions: Array<{ x: number; z: number; radiusMeters: number }> = [];
    for (const chunk of this.activeChunks.values()) {
      for (const placement of chunk.placements) {
        if (placement.isSmallProp) continue;
        if (Math.hypot(placement.x - px, placement.z - pz) > 460) continue;
        exclusions.push({ x: placement.x, z: placement.z, radiusMeters: 8 });
        if (exclusions.length >= 96) break;
      }
      if (exclusions.length >= 96) break;
    }
    decor.sync({
      centerX: px,
      centerZ: pz,
      radiusMeters: 420,
      roads: getHarareRoadSegmentsInRect(px - 430, px + 430, pz - 430, pz + 430),
      playerX: px,
      playerZ: pz,
      exclusions,
      camera: {
        camX: this.camCurrentPos.x,
        camZ: this.camCurrentPos.z,
        fwdX,
        fwdZ,
        tanHalfHorizFov,
      },
    });
  }

  private syncKeLife1Npcs(): void {
    const npcScene = this.keLife1NpcScene;
    if (!npcScene) return;
    const camDx = this.camCurrentLook.x - this.camCurrentPos.x;
    const camDz = this.camCurrentLook.z - this.camCurrentPos.z;
    const camLen = Math.hypot(camDx, camDz) || 1;
    const camYaw = Math.atan2(camDx / camLen, camDz / camLen);
    const halfVFovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
    const tanHalfHorizFov = Math.tan(halfVFovRad) * Math.max(1.0, this.camera.aspect) * 1.18;
    npcScene.update(
      this.keLife1NpcAgents,
      this.camCurrentPos.x,
      this.camCurrentPos.z,
      camYaw,
      tanHalfHorizFov
    );
  }

  private syncPoiBeacons(): void {
    if (this.lastPoiVersion === HARARE_OPEN_WORLD.dataVersion && this.poiBeaconInstanced) {
      return;
    }
    this.lastPoiVersion = HARARE_OPEN_WORLD.dataVersion;
    if (this.poiBeaconInstanced) {
      this.poiBeacons.remove(this.poiBeaconInstanced);
      this.poiBeaconInstanced.geometry.dispose();
      (this.poiBeaconInstanced.material as THREE.Material).dispose();
      this.poiBeaconInstanced.dispose();
      this.poiBeaconInstanced = null;
    }

    const visiblePois = HARARE_OPEN_WORLD.pois.filter((p) => p.kind !== 'zrp_checkpoint');
    if (visiblePois.length === 0) return;

    const ringGeo = new THREE.RingGeometry(4.6, 5.5, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inst = new THREE.InstancedMesh(ringGeo, ringMat, visiblePois.length);
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < visiblePois.length; i += 1) {
      const poi = visiblePois[i];
      dummy.position.set(poi.x, sampleHarareElevationMeters(poi.x, poi.z) + 0.092, poi.z);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.set(
        poi.kind === 'fuel_station'
          ? '#22C55E'
          : poi.kind === 'workshop'
            ? '#3B82F6'
            : '#E9A13B'
      );
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.poiBeaconInstanced = inst;
    this.poiBeacons.add(inst);
  }

  private updateCamera(
    phys: HarareDrivingSession['physics'],
    dtSeconds: number
  ): void {
    const fx = Math.sin(phys.headingRad);
    const fz = Math.cos(phys.headingRad);
    // In Three.js Y-up with fwd=(fx, fz), vehicle local -X (RIGHT side of RHD cab) is (-fz, +fx)
    const rx = -fz;
    const rz = fx;

    const targetPos = this.camTargetPos;
    const targetLook = this.camTargetLook;
    const prevFov = this.camera.fov;
    const prevNear = this.camera.near;
    // Cockpit nearest A-pillar is 0.44 m and tilted steering wheel rim is 0.453 m ahead of cam (z=0.88),
    // so near=0.30 gives a >=0.14 m anti-clipping margin in Cockpit while Chase uses 0.55 for 2.8x depth precision!
    const desiredNear = this.cameraMode === 'cockpit' ? 0.30 : 0.55;
    if (Math.abs(this.camera.near - desiredNear) > 0.005) {
      this.camera.near = desiredNear;
    }

    const baseElev = sampleHarareElevationMeters(phys.x, phys.z) + this.smoothedPlayerDeckLift;
    if (this.cameraMode === 'chase') {
      const dist = 8.4 + Math.min(2.2, phys.speedMs * 0.09);
      targetPos.set(phys.x - fx * dist, baseElev + 3.35 + phys.chassisBounceY * 0.35, phys.z - fz * dist);
      targetLook.set(phys.x + fx * 11, baseElev + 1.45, phys.z + fz * 11);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56 + Math.min(10, phys.speedKmh * 0.09), Math.min(1, dtSeconds * 5));
    } else if (this.cameraMode === 'far_chase') {
      targetPos.set(phys.x - fx * 13.5, baseElev + 6.2, phys.z - fz * 13.5);
      targetLook.set(phys.x + fx * 14, baseElev + 1.2, phys.z + fz * 14);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, Math.min(1, dtSeconds * 5));
    } else if (this.cameraMode === 'hood') {
      targetPos.set(phys.x + fx * 1.45, baseElev + 1.78 + phys.chassisBounceY, phys.z + fz * 1.45);
      targetLook.set(phys.x + fx * 26, baseElev + 1.35, phys.z + fz * 26);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 64, Math.min(1, dtSeconds * 6));
    } else {
      // Right-Hand Drive Cockpit camera positioned right behind the animated steering wheel!
      targetPos.set(
        phys.x + fx * 0.88 + rx * 0.42,
        baseElev + 1.56 + phys.chassisBounceY * 0.85,
        phys.z + fz * 0.88 + rz * 0.42
      );
      targetLook.set(
        phys.x + fx * 28 + rx * 0.36,
        baseElev + 1.32 + phys.chassisPitchRad * 8,
        phys.z + fz * 28 + rz * 0.36
      );
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 68, Math.min(1, dtSeconds * 6));
    }
    if (Math.abs(this.camera.fov - prevFov) > 0.015 || Math.abs(this.camera.near - prevNear) > 0.005) {
      this.camera.updateProjectionMatrix();
    }

    const jumpDist = Math.hypot(
      targetPos.x - this.camCurrentPos.x,
      targetPos.z - this.camCurrentPos.z
    );
    if (
      !this.camInitialized ||
      jumpDist > 55 ||
      this.cameraMode === 'hood' ||
      this.cameraMode === 'cockpit'
    ) {
      this.camCurrentPos.copy(targetPos);
      this.camCurrentLook.copy(targetLook);
      this.camInitialized = true;
    } else {
      const posAlpha = 1 - Math.exp(-7.5 * dtSeconds);
      const lookAlpha = 1 - Math.exp(-10.5 * dtSeconds);
      this.camCurrentPos.lerp(targetPos, posAlpha);
      this.camCurrentLook.lerp(targetLook, lookAlpha);
    }

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateSkyAndWeather(
    snapshot: SimulationSnapshot,
    px: number,
    pz: number,
    dtSeconds: number
  ): void {
    const mins = snapshot.clock.minuteOfDay;
    const isRaining = Boolean(snapshot.zimbabweChaos?.season?.rainyWeather);

    let skyHex = '#8CB8DF';
    let topSkyHex = '#3D78B8';
    let horizSkyHex = '#DFECEF';
    let fogHex = '#C6D9E8';
    let sunHex = '#FFF4DA';
    let sunIntensity = 2.35;
    let hemiIntensity = 0.96;
    let envIntensity = 0.65;
    let sunElev = 135;

    if (mins < 345 || mins >= 1140) {
      skyHex = '#0C1424';
      topSkyHex = '#060B16';
      horizSkyHex = '#192942';
      fogHex = '#121E33';
      sunHex = '#7596CC';
      sunIntensity = 0.28;
      hemiIntensity = 0.28;
      envIntensity = 0.14;
      sunElev = 65;
    } else if (mins < 435) {
      skyHex = '#DFB68D';
      topSkyHex = '#5B80AC';
      horizSkyHex = '#F5CBA0';
      fogHex = '#E9CAA8';
      sunHex = '#FFC27A';
      sunIntensity = 1.95;
      hemiIntensity = 0.84;
      envIntensity = 0.48;
      sunElev = 72;
    } else if (mins >= 1035) {
      skyHex = '#D48A63';
      topSkyHex = '#485A86';
      horizSkyHex = '#F0A46C';
      fogHex = '#E0A47E';
      sunHex = '#FFA252';
      sunIntensity = 1.80;
      hemiIntensity = 0.76;
      envIntensity = 0.42;
      sunElev = 58;
    }

    if (isRaining) {
      skyHex = '#5B6B7C';
      topSkyHex = '#3A4654';
      horizSkyHex = '#7B8A98';
      fogHex = '#6C7A8A';
      sunHex = '#CEDAE6';
      sunIntensity *= 0.62;
      envIntensity *= 0.65;
    }

    const palKey = `${topSkyHex}|${skyHex}|${horizSkyHex}`;
    if (palKey !== this.lastSkyPaletteKey) {
      this.lastSkyPaletteKey = palKey;
      this.skyDomeTopColor.set(topSkyHex);
      this.skyDomeMidColor.set(skyHex);
      this.skyDomeHorizColor.set(horizSkyHex);
      updateSkyDomeVertexColors(
        this.skyDomeMesh.geometry as THREE.BufferGeometry,
        this.skyDomeTopColor,
        this.skyDomeMidColor,
        this.skyDomeHorizColor
      );
    }

    (this.scene.background as THREE.Color).set(skyHex);
    this.scene.environmentIntensity = envIntensity;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(fogHex);
      this.scene.fog.far = Math.round((isRaining ? 420 : 720) * this.fogFarScale);
    }
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.intensity = hemiIntensity;
    this.sunLight.position.set(px + 95, sunElev, pz - 70);

    this.rainPoints.visible = isRaining;
    if (isRaining) {
      this.rainPoints.position.set(px, 0, pz);
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i += 1) {
        let y = posAttr.getY(i) - 34 * dtSeconds;
        if (y < 0) y = 28;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }
  }

  private syncCivilianTraffic(session: HarareDrivingSession): void {
    const counts = this.trafficCounts;
    for (const key of OPEN_WORLD_CIVILIAN_ASSET_KEYS) counts.set(key, 0);

    // 2D camera view-cone + distance culling slashes unseen civilian car vertex load by ~65%!
    const camX = this.camCurrentPos.x;
    const camZ = this.camCurrentPos.z;
    const camDx = this.camCurrentLook.x - camX;
    const camDz = this.camCurrentLook.z - camZ;
    const camLen = Math.hypot(camDx, camDz) || 1;
    const fwdX = camDx / camLen;
    const fwdZ = camDz / camLen;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const tanHalfH =
      Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * Math.max(1, this.camera.aspect) * 1.2;
    const maxDistSq = (this.graphicsQuality === 'low' ? 165 : 225) ** 2;

    for (const agent of session.traffic.agents) {
      const dx = agent.x - camX;
      const dz = agent.z - camZ;
      const d2 = dx * dx + dz * dz;
      if (d2 > maxDistSq) continue;
      if (d2 > 22 * 22) {
        const fwdDot = dx * fwdX + dz * fwdZ;
        if (fwdDot < -10) continue;
        const sideDot = Math.abs(dx * rightX + dz * rightZ);
        if (sideDot > fwdDot * tanHalfH + 14) continue;
      }

      const key = civilianKindToAssetKey(agent.kind);
      const pool = this.trafficPools.get(key);
      if (!pool) continue;
      const idx = counts.get(key) ?? 0;
      if (idx >= 16) continue;

      this.trafficDummy.position.set(agent.x, agent.y + 0.02, agent.z);
      this.trafficDummy.rotation.set(agent.pitchRad, agent.headingRad, 0);
      this.trafficDummy.scale.setScalar(1);
      this.trafficDummy.updateMatrix();
      pool.bodyMesh.setMatrixAt(idx, this.trafficDummy.matrix);
      pool.detailMesh.setMatrixAt(idx, this.trafficDummy.matrix);
      this.trafficColorTmp.set(agent.colorHex);
      pool.bodyMesh.setColorAt(idx, this.trafficColorTmp);
      counts.set(key, idx + 1);
    }

    for (const [key, pool] of this.trafficPools.entries()) {
      const n = counts.get(key) ?? 0;
      pool.bodyMesh.count = n;
      pool.detailMesh.count = n;
      if (n > 0) {
        pool.bodyMesh.instanceMatrix.needsUpdate = true;
        pool.detailMesh.instanceMatrix.needsUpdate = true;
        if (pool.bodyMesh.instanceColor) pool.bodyMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  /**
   * KE-GEO3: Updates GPU-instanced 3-aspect approach-oriented Harare traffic robots
   * (NS + EW heads per signalized junction, Top=Red, Mid=Amber, Bot=Green = 5 DC total).
   * Conflicting approaches never receive green simultaneously.
   */
  private syncTrafficSignalHeads(session: HarareDrivingSession): void {
    const px = session.physics.x;
    const pz = session.physics.z;
    const radius = this.graphicsQuality === 'low' ? 170 : 240;
    const junctions = getSignalizedJunctionsInRect(
      px - radius,
      px + radius,
      pz - radius,
      pz + radius
    );
    const simTime = session.traffic.getSimTimeSeconds();
    const hourBucket = session.traffic.getActiveProfile()?.hourBucket;

    const RED_ON = '#ff3b30';
    const RED_OFF = '#2a1212';
    const AMBER_ON = '#ffbe0b';
    const AMBER_OFF = '#29200e';
    const GREEN_ON = '#22c55e';
    const GREEN_OFF = '#0f2617';

    let count = 0;
    const placedClusters: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < junctions.length && count <= 94; i += 1) {
      const j = junctions[i];
      // Deduplicate paired dual-carriageway nodes within 22 m so one clean signal pair
      // controls the entire divided intersection without placing a pole in the median gap!
      if (placedClusters.some((c) => Math.hypot(c.x - j.x, c.z - j.z) < 22)) {
        continue;
      }
      const outgoing = HARARE_OPEN_WORLD.adjacency.get(j.nodeId) ?? [];
      let nearRoundabout = false;
      let maxHalfW = 5.2;
      for (let e = 0; e < outgoing.length; e += 1) {
        const seg = HARARE_OPEN_WORLD.segmentsById.get(outgoing[e].segmentId);
        if (!seg) continue;
        if (seg.isRoundabout) {
          nearRoundabout = true;
          break;
        }
        maxHalfW = Math.max(maxHalfW, seg.widthMeters * 0.5);
      }
      if (nearRoundabout) continue;
      placedClusters.push({ x: j.x, z: j.z });

      const baseY = sampleHarareElevationMeters(j.x, j.z);
      const kerbDist = maxHalfW + 1.85;

      // Two orthogonal approach-oriented signal heads per junction:
      //   0: NS approach (faces North-South traffic, placed at NW/SE kerb corner)
      //   1: EW approach (faces East-West traffic, placed at NE/SW kerb corner)
      const approaches: ReadonlyArray<{
        sx: number;
        sz: number;
        rotY: number;
        headingRad: number;
      }> = [
        { sx: j.x - kerbDist, sz: j.z - kerbDist, rotY: 0, headingRad: 0 },
        { sx: j.x + kerbDist, sz: j.z - kerbDist, rotY: Math.PI / 2, headingRad: Math.PI / 2 },
      ];

      for (let a = 0; a < approaches.length && count < 96; a += 1) {
        const ap = approaches[a];
        const state = evaluateJunctionSignal(j.nodeId, ap.headingRad, simTime, hourBucket);

        this.signalDummy.position.set(ap.sx, baseY, ap.sz);
        this.signalDummy.rotation.set(0, ap.rotY, 0);
        this.signalDummy.scale.setScalar(1);
        this.signalDummy.updateMatrix();
        this.signalPoleInstanced.setMatrixAt(count, this.signalDummy.matrix);

        this.signalDummy.position.set(ap.sx, baseY + 4.3, ap.sz);
        this.signalDummy.updateMatrix();
        this.signalHousingInstanced.setMatrixAt(count, this.signalDummy.matrix);

        // Top = Red (+4.64), Middle = Amber (+4.30), Bottom = Green (+3.96)
        this.signalDummy.position.set(ap.sx, baseY + 4.64, ap.sz);
        this.signalDummy.updateMatrix();
        this.signalRedInstanced.setMatrixAt(count, this.signalDummy.matrix);
        this.signalColorTmp.set(state.aspect === 'red' ? RED_ON : RED_OFF);
        this.signalRedInstanced.setColorAt(count, this.signalColorTmp);

        this.signalDummy.position.set(ap.sx, baseY + 4.3, ap.sz);
        this.signalDummy.updateMatrix();
        this.signalAmberInstanced.setMatrixAt(count, this.signalDummy.matrix);
        this.signalColorTmp.set(state.aspect === 'amber' ? AMBER_ON : AMBER_OFF);
        this.signalAmberInstanced.setColorAt(count, this.signalColorTmp);

        this.signalDummy.position.set(ap.sx, baseY + 3.96, ap.sz);
        this.signalDummy.updateMatrix();
        this.signalGreenInstanced.setMatrixAt(count, this.signalDummy.matrix);
        this.signalColorTmp.set(state.aspect === 'green' ? GREEN_ON : GREEN_OFF);
        this.signalGreenInstanced.setColorAt(count, this.signalColorTmp);

        count += 1;
      }
    }

    this.signalPoleInstanced.count = count;
    this.signalHousingInstanced.count = count;
    this.signalRedInstanced.count = count;
    this.signalAmberInstanced.count = count;
    this.signalGreenInstanced.count = count;
    if (count > 0) {
      this.signalPoleInstanced.instanceMatrix.needsUpdate = true;
      this.signalHousingInstanced.instanceMatrix.needsUpdate = true;
      this.signalRedInstanced.instanceMatrix.needsUpdate = true;
      this.signalAmberInstanced.instanceMatrix.needsUpdate = true;
      this.signalGreenInstanced.instanceMatrix.needsUpdate = true;
      if (this.signalRedInstanced.instanceColor) this.signalRedInstanced.instanceColor.needsUpdate = true;
      if (this.signalAmberInstanced.instanceColor) this.signalAmberInstanced.instanceColor.needsUpdate = true;
      if (this.signalGreenInstanced.instanceColor) this.signalGreenInstanced.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Dynamically mounts, rebuilds (when new OSM sectors stream in), and unloads
   * `420 m × 420 m` Greater Harare road + architecture chunks around the player!
   */
  private updateActiveChunks(px: number, pz: number): void {
    const centerCx = Math.floor(px / CHUNK_SIZE);
    const centerCz = Math.floor(pz / CHUNK_SIZE);
    // Guarantee road chunks always cover >= 420 m (exceeding the 280 m minimap radius and
    // its 396 m square corners) across Low, Balanced, and High presets WITHOUT altering
    // Low/Balanced building & prop visibility budgets in graphicsQuality.ts!
    const roadChunkRadius = Math.max(MIN_ROAD_CHUNK_RADIUS_METERS, this.chunkActiveRadius);
    const requiredCoords = getRequiredRoadChunkCoords(px, pz, CHUNK_SIZE, roadChunkRadius);
    const neededKeys = new Set<string>();
    const curVersion = HARARE_OPEN_WORLD.dataVersion;

    // On initial spawn/district jump (0 active chunks), hydrate immediate surround cleanly;
    // during continuous driving, cap to 1 chunk build/frame to eliminate 1% low frame spikes!
    const isColdHydrate = this.activeChunks.size === 0;
    const maxBuildsThisFrame = isColdHydrate ? 9 : 1;
    let buildsThisFrame = 0;
    let chunkSetChanged = false;

    for (const coord of requiredCoords) {
      const { cx, cz, key } = coord;
      neededKeys.add(key);

      const existing = this.activeChunks.get(key);
      if (!existing || existing.builtDataVersion !== curVersion) {
        const isPlayerCell = cx === centerCx && cz === centerCz;
        if (buildsThisFrame >= maxBuildsThisFrame && !isPlayerCell) continue;
        if (existing) {
          this.disposeChunk(existing);
          this.activeChunks.delete(key);
        }
        const built = this.buildWorldChunk(cx, cz, curVersion);
        this.activeChunks.set(key, built);
        this.chunkRoot.add(built.group);
        buildsThisFrame += 1;
        chunkSetChanged = true;
      }
    }

    for (const [key, chunk] of Array.from(this.activeChunks.entries())) {
      if (!neededKeys.has(key)) {
        this.disposeChunk(chunk);
        this.activeChunks.delete(key);
        chunkSetChanged = true;
      }
    }

    // Compute live camera 2D view direction for fast frustum culling of off-screen buildings/props
    const camDx = this.camCurrentLook.x - this.camCurrentPos.x;
    const camDz = this.camCurrentLook.z - this.camCurrentPos.z;
    const camLen = Math.hypot(camDx, camDz) || 1;
    const fwdX = camDx / camLen;
    const fwdZ = camDz / camLen;
    const camYaw = Math.atan2(fwdX, fwdZ);

    const movedSinceSync =
      !Number.isFinite(this.lastInstancerSyncX) ||
      Math.hypot(px - this.lastInstancerSyncX, pz - this.lastInstancerSyncZ) > 16;
    const yawDiff = Number.isFinite(this.lastInstancerSyncYaw)
      ? Math.abs(Math.atan2(Math.sin(camYaw - this.lastInstancerSyncYaw), Math.cos(camYaw - this.lastInstancerSyncYaw)))
      : Math.PI;
    const turnedSinceSync = yawDiff > 0.16; // ~9 degrees

    if (chunkSetChanged || this.instancerDirty || movedSinceSync || turnedSinceSync) {
      this.instancerDirty = false;
      this.lastInstancerSyncX = px;
      this.lastInstancerSyncZ = pz;
      this.lastInstancerSyncYaw = camYaw;
      const lists: (readonly InstancedPlacement[])[] = [];
      for (const ch of this.activeChunks.values()) {
        lists.push(ch.placements);
      }
      const halfVFovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
      const tanHalfHorizFov = Math.tan(halfVFovRad) * Math.max(1.0, this.camera.aspect) * 1.18;
      this.staticInstancer.syncPlacements(
        lists,
        px,
        pz,
        this.smallPropVisibleRadius,
        this.buildingVisibleRadius,
        {
          camX: this.camCurrentPos.x,
          camZ: this.camCurrentPos.z,
          fwdX,
          fwdZ,
          tanHalfHorizFov,
        }
      );
      this.syncKeLife1Decor(px, pz, fwdX, fwdZ, tanHalfHorizFov);
    }
  }

  private disposeChunk(chunk: RenderWorldChunk): void {
    this.chunkRoot.remove(chunk.group);
    for (const g of chunk.disposables) {
      g.dispose();
    }
  }

  /**
   * Builds a single `420 m × 420 m` Greater Harare chunk containing:
   *   1. Real streamed OSM roads (paved asphalt + Zimbabwean unpaved earth, kerbs, yellow lines,
   *      white dashes / one-way arrows, roundabouts, and 3D potholes) merged into <= 7 draw calls!
   *   2. District-authentic Blender 4.5 architecture (all 14 families + 12 props), strictly
   *      cleared from EVERY real OSM road centerline so zero buildings clip into streets!
   */
  private buildWorldChunk(cx: number, cz: number, version: number): RenderWorldChunk {
    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE;

    const group = new THREE.Group();
    group.name = `HarareChunk_${cx}_${cz}`;
    const disposables: THREE.BufferGeometry[] = [];
    const placements: InstancedPlacement[] = [];

    // Fetch all real OSM road segments intersecting this chunk (with 35 m clearance buffer for building setbacks)
    const segs = getHarareRoadSegmentsInRect(minX - 35, maxX + 35, minZ - 35, maxZ + 35);
    const chunkRoadSegs: OpenWorldRoadSegment[] = [];

    const asphaltGeos: THREE.BufferGeometry[] = [];
    const unpavedGeos: THREE.BufferGeometry[] = [];
    const sidewalkGeos: THREE.BufferGeometry[] = [];
    const yellowLineGeos: THREE.BufferGeometry[] = [];
    const whiteLineGeos: THREE.BufferGeometry[] = [];
    const islandGeos: THREE.BufferGeometry[] = [];
    const potholeGeos: THREE.BufferGeometry[] = [];
    const bridgeConcreteGeos: THREE.BufferGeometry[] = [];
    const bridgeUndersideGeos: THREE.BufferGeometry[] = [];
    const bridgeShadowGeos: THREE.BufferGeometry[] = [];

    for (const seg of segs) {
      // Clip every road polyline cleanly to [minX, maxX] × [minZ, maxZ] with half-open max-edge
      // ownership so long highways (up to 6.9 km / 1.2 km vertex spans) render seamlessly across
      // every chunk boundary with ZERO missing segments, ZERO self-Z-fighting, and tight chunk bounds!
      const clippedPieces = clipPolylineToRect(seg.points, minX, maxX, minZ, maxZ);
      if (clippedPieces.length === 0) continue;
      chunkRoadSegs.push(seg);

      const halfW = seg.widthMeters * 0.5;
      const isUnpaved =
        seg.surfaceType === 'unpaved' ||
        seg.surfaceType === 'dirt' ||
        seg.surfaceType === 'gravel' ||
        seg.surfaceType === 'earth';

      // Strictly monotonic road-class Y-tiering + KE-GEO4 continuous flyover/bridge/approach ramp profiles
      const elevProf = getSegmentElevationProfile(seg);
      const isProfiledElevated = elevProf.kind !== 'at_grade';
      const isElevatedDeck = elevProf.kind === 'flyover_interchange' || elevProf.kind === 'bridge';
      const baseSurfaceY = getRoadSurfaceElevation(seg.osmHighway, seg.roadClass, seg.surfaceType, seg.points);

      for (const piece of clippedPieces) {
        if (isProfiledElevated) {
          const deckGeo = createProfiledRibbonGeometry(
            piece.points,
            -halfW,
            halfW,
            baseSurfaceY,
            isUnpaved ? 0.14 : 0.12,
            piece.startArcMeters,
            seg
          );
          if (isUnpaved) unpavedGeos.push(deckGeo);
          else asphaltGeos.push(deckGeo);

          // Build visible 3D box-girder thickness, distinct underside soffit, concrete parapets/guardrails,
          // tapered approach retaining walls, and under-bridge ground shadow!
          appendBridgeStructureGeometries(
            piece.points,
            piece.startArcMeters,
            seg,
            elevProf,
            baseSurfaceY,
            bridgeConcreteGeos,
            bridgeUndersideGeos,
            bridgeShadowGeos
          );
        } else {
          if (isUnpaved) {
            unpavedGeos.push(
              createRibbonGeometry(piece.points, -halfW, halfW, baseSurfaceY, 0.14, piece.startArcMeters)
            );
          } else {
            asphaltGeos.push(
              createRibbonGeometry(piece.points, -halfW, halfW, baseSurfaceY, 0.12, piece.startArcMeters)
            );
          }
        }
      }

      // Grounded concrete piers & portal bents straddling lower lanes (owner-chunk gated to prevent duplicates!)
      if (isElevatedDeck) {
        const piers = computeBridgePierPlacements(seg, segs);
        for (const pier of piers) {
          if (pier.x < minX || pier.x >= maxX || pier.z < minZ || pier.z >= maxZ) continue;
          appendPierGeometries(pier, bridgeConcreteGeos);
        }
      }

      // KE-GEO3: Clean non-intruding ground-level sidewalks trimmed at junctions and verified
      // outside every intersecting or parallel carriageway (zero pavement bleeding across roads!)
      if (
        !isProfiledElevated &&
        !isUnpaved &&
        !seg.isRoundabout &&
        (seg.roadClass === 'cbd_avenue' || seg.roadClass === 'arterial' || seg.roadClass === 'highway')
      ) {
        const swWidth = seg.roadClass === 'cbd_avenue' ? 2.6 : 1.7;
        const swY = 0.088;
        const cleanSpans = buildCleanSidewalkSpans(seg, swWidth, segs, { minX, maxX, minZ, maxZ });
        for (const span of cleanSpans) {
          if (span.side === 'left') {
            sidewalkGeos.push(
              createRibbonGeometry(span.points, halfW + 0.04, halfW + swWidth, swY, 0.25, span.startArcMeters)
            );
          } else {
            sidewalkGeos.push(
              createRibbonGeometry(span.points, -halfW - swWidth, -halfW - 0.04, swY, 0.25, span.startArcMeters)
            );
          }
        }
      }

      // Compute exact polyline length from vertices so endpoint trims & dash cycles never drift
      let totalPolylineLen = 0;
      for (let i = 1; i < seg.points.length; i += 1) {
        totalPolylineLen += Math.hypot(
          seg.points[i].x - seg.points[i - 1].x,
          seg.points[i].z - seg.points[i - 1].z
        );
      }

      // Yellow edge lines trimmed cleanly back from junction endpoints on the FULL polyline BEFORE
      // chunk clipping so lines stop cleanly at intersections AND never falsely trim at chunk seams!
      if (!isUnpaved && seg.widthMeters >= 8.2 && totalPolylineLen >= 10) {
        const trimDist = Math.min(Math.max(3.6, halfW * 0.85), totalPolylineLen * 0.24);
        const trimmedPts = trimPolylineEndpoints(seg.points, trimDist);
        if (trimmedPts.length >= 2) {
          const yellowPieces = clipPolylineToRect(trimmedPts, minX, maxX, minZ, maxZ);
          const yellowY = baseSurfaceY + 0.018;
          for (const yp of yellowPieces) {
            if (isProfiledElevated) {
              yellowLineGeos.push(
                createProfiledRibbonGeometry(yp.points, -halfW + 0.24, -halfW + 0.42, yellowY, 1, yp.startArcMeters + trimDist, seg)
              );
              yellowLineGeos.push(
                createProfiledRibbonGeometry(yp.points, halfW - 0.42, halfW - 0.24, yellowY, 1, yp.startArcMeters + trimDist, seg)
              );
            } else {
              yellowLineGeos.push(createRibbonGeometry(yp.points, -halfW + 0.24, -halfW + 0.42, yellowY, 1));
              yellowLineGeos.push(createRibbonGeometry(yp.points, halfW - 0.42, halfW - 0.24, yellowY, 1));
            }
          }
        }
      }

      // Continuous world-arc-length white lane dashes trimmed away from junctions — zero per-vertex
      // phase restarts and seamless phase continuity across chunk boundaries!
      if (!isUnpaved && seg.widthMeters >= 7.0 && totalPolylineLen >= 12) {
        const whiteY = baseSurfaceY + 0.023;
        const dashCycle = seg.oneway ? 16.0 : 10.5;
        const dashLen = seg.oneway ? 4.0 : 4.6;
        const endClear = Math.min(Math.max(4.0, halfW * 0.9), totalPolylineLen * 0.24);
        const maxArc = totalPolylineLen - endClear;

        for (const piece of clippedPieces) {
          let edgeArc0 = piece.startArcMeters;
          for (let i = 0; i < piece.points.length - 1; i += 1) {
            const a = piece.points[i];
            const b = piece.points[i + 1];
            const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
            if (edgeLen < 0.2) continue;
            const edgeArc1 = edgeArc0 + edgeLen;

            const validArc0 = Math.max(edgeArc0, endClear);
            const validArc1 = Math.min(edgeArc1, maxArc);
            if (validArc1 > validArc0 + 0.8) {
              let k = Math.max(0, Math.floor((validArc0 - endClear) / dashCycle));
              while (endClear + k * dashCycle < validArc1) {
                const dashStart = endClear + k * dashCycle;
                const d0 = Math.max(validArc0, dashStart);
                const d1 = Math.min(validArc1, dashStart + dashLen);
                if (d1 - d0 >= 0.8) {
                  const t0 = (d0 - edgeArc0) / edgeLen;
                  const t1 = (d1 - edgeArc0) / edgeLen;
                  const p0 = { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 };
                  const p1 = { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 };
                  if (isProfiledElevated) {
                    whiteLineGeos.push(createProfiledRibbonGeometry([p0, p1], -0.09, 0.09, whiteY, 1, d0, seg));
                  } else {
                    whiteLineGeos.push(createRibbonGeometry([p0, p1], -0.09, 0.09, whiteY, 1));
                  }
                }
                k += 1;
              }
            }
            edgeArc0 = edgeArc1;
          }
        }
      }
    }

    // Sunken intersection & roundabout filler discs (top at y=+0.010, strictly below all roads
    // 0.012..0.039 so they seal miter corners underneath without EVER cutting through tarmac/markings!)
    const nodes = getHarareNodesInRect(minX, maxX, minZ, maxZ);
    let placedRobots = 0;
    for (const node of nodes) {
      const ny = sampleHarareElevationMeters(node.x, node.z);
      if (node.isRoundabout) {
        const outerR = (node.roundaboutRadius ?? 14) + 6.5;
        const disc = new THREE.CylinderGeometry(outerR, outerR, 0.020, 18);
        disc.translate(node.x, ny, node.z);
        asphaltGeos.push(disc);
        const innerR = Math.max(4.5, (node.roundaboutRadius ?? 14) - 4.8);
        const kerb = new THREE.CylinderGeometry(innerR, innerR + 0.4, 0.34, 18);
        kerb.translate(node.x, ny + 0.17, node.z);
        islandGeos.push(kerb);
        placements.push({ assetKey: 'propJacarandaTree', x: node.x, y: ny, z: node.z, rotY: 0, scale: 1.3 });
      } else if (node.hasTrafficRobot && placedRobots < 10) {
        const disc = new THREE.CylinderGeometry(7.2, 7.2, 0.020, 14);
        disc.translate(node.x, ny, node.z);
        asphaltGeos.push(disc);
        // Stop-bar markings merged into whiteLineGeos (zero extra draw calls)
        for (const [ox, oz, w, d] of [
          [0, -6.2, 5.2, 0.42],
          [0, 6.2, 5.2, 0.42],
          [-6.2, 0, 0.42, 5.2],
          [6.2, 0, 0.42, 5.2],
        ] as const) {
          const bar = new THREE.PlaneGeometry(w, d);
          bar.rotateX(-Math.PI / 2);
          bar.translate(node.x + ox, ny + 0.056, node.z + oz);
          whiteLineGeos.push(bar);
        }
        // KE-GEO3: Functional 3-aspect approach-oriented traffic signals are rendered live by
        // `syncTrafficSignalHeads` (replacing the dead unlit static `propTrafficLight` gantries).
        placedRobots += 1;
      } else {
        // Seal multi-arm non-signalized intersections with a flush sunken asphalt apron disc
        const adj = HARARE_OPEN_WORLD.adjacency.get(node.id);
        if (adj && adj.length >= 3) {
          let maxHalfW = 4.2;
          for (let e = 0; e < adj.length; e += 1) {
            const s = HARARE_OPEN_WORLD.segmentsById.get(adj[e].segmentId);
            if (s) maxHalfW = Math.max(maxHalfW, s.widthMeters * 0.5);
          }
          const disc = new THREE.CylinderGeometry(maxHalfW + 0.8, maxHalfW + 0.8, 0.018, 12);
          disc.translate(node.x, ny, node.z);
          asphaltGeos.push(disc);
        }
      }
    }

    // Real OSM pedestrian zebra crossings merged into whiteLineGeos (zero extra draw calls!)
    let placedCrossings = 0;
    for (const cr of HARARE_OPEN_WORLD.osmCrossings) {
      if (placedCrossings >= 14) break;
      if (cr.x < minX || cr.x >= maxX || cr.z < minZ || cr.z >= maxZ) continue;
      const cy = sampleHarareElevationMeters(cr.x, cr.z) + 0.058;
      for (let s = -2; s <= 2; s += 1) {
        const stripe = new THREE.PlaneGeometry(0.45, 2.8);
        stripe.rotateX(-Math.PI / 2);
        stripe.translate(cr.x + s * 0.9, cy, cr.z);
        whiteLineGeos.push(stripe);
      }
      placedCrossings += 1;
    }

    // Flush 3D Harare potholes matched to their parent road's exact Y tier (top at roadY + 0.006,
    // strictly flush and 12 mm BELOW yellow edge lines so potholes NEVER poke through road markings!)
    const potholes = getHararePotholesInRect(minX, maxX, minZ, maxZ);
    for (const p of potholes) {
      const parentSeg = HARARE_OPEN_WORLD.segmentsById.get(p.segmentId);
      const potholeBridgeLift = parentSeg
        ? sampleSegmentDeckLiftMeters(parentSeg, projectPointArcAlongSegment(parentSeg, p.x, p.z))
        : 0;
      const baseRoadY =
        (parentSeg
          ? getRoadSurfaceElevation(parentSeg.osmHighway, parentSeg.roadClass, parentSeg.surfaceType, parentSeg.points)
          : 0.026) +
        potholeBridgeLift +
        sampleHarareElevationMeters(p.x, p.z);
      const hole = new THREE.CylinderGeometry(p.radius * 0.72, p.radius, 0.008, 9);
      hole.translate(p.x, baseRoadY + 0.002, p.z);
      potholeGeos.push(hole);
    }

    const addMerged = (
      geos: THREE.BufferGeometry[],
      mat: THREE.Material,
      receiveShadow = true,
      renderOrder = 0
    ) => {
      if (geos.length === 0) return;
      const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g));
      for (const g of normalized) {
        if (!g.getAttribute('uv')) {
          const count = g.getAttribute('position').count;
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
        }
      }
      const merged = mergeGeometries(normalized, false);
      for (const g of normalized) g.dispose();
      if (!merged) return;
      merged.computeBoundingSphere();
      disposables.push(merged);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = receiveShadow;
      if (renderOrder > 0) mesh.renderOrder = renderOrder;
      group.add(mesh);
    };

    addMerged(asphaltGeos, this.asphaltMat, true, 0);
    addMerged(unpavedGeos, this.unpavedMat, true, 0);
    addMerged(sidewalkGeos, this.sidewalkMat, false, 0);
    addMerged(yellowLineGeos, this.yellowLineMat, false, 1);
    addMerged(whiteLineGeos, this.whiteLineMat, false, 2);
    addMerged(islandGeos, this.islandMat, false, 0);
    addMerged(potholeGeos, this.potholeMat, false, 1);
    addMerged(bridgeConcreteGeos, this.concreteDeckMat, true, 0);
    addMerged(bridgeUndersideGeos, this.bridgeUndersideMat, false, 0);
    addMerged(bridgeShadowGeos, this.bridgeShadowMat, false, 1);

    const lotPadGeos: THREE.BufferGeometry[] = [];
    const addUrbanLotPad = (lx: number, lz: number, w: number, d: number, rotY: number) => {
      const pad = new THREE.PlaneGeometry(w, d);
      pad.rotateX(-Math.PI / 2);
      pad.rotateY(rotY);
      pad.translate(lx, sampleHarareElevationMeters(lx, lz) - 0.028, lz);
      lotPadGeos.push(pad);
    };

    // Hero POI structures inside this chunk (Ranks, Fuel Stations, Workshops, Bus Stops, ZRP Checkpoints)
    const chunkPois = HARARE_OPEN_WORLD.pois.filter(
      (p) => p.x >= minX && p.x < maxX && p.z >= minZ && p.z < maxZ
    );
    for (const poi of chunkPois) {
      if (poi.kind === 'rank_bay') {
        addUrbanLotPad(poi.x, poi.z, 34, 28, poi.headingRad);
        placements.push({ assetKey: 'harareCentralRank', x: poi.x, z: poi.z, rotY: poi.headingRad, scale: 1.0 });
        this.queuePoiCommuters(placements, poi.x, poi.z, poi.headingRad, 6);
      } else if (poi.kind === 'fuel_station') {
        addUrbanLotPad(poi.x, poi.z, 22, 18, poi.headingRad);
        placements.push({ assetKey: 'bldgFuelStation', x: poi.x, z: poi.z, rotY: poi.headingRad, scale: 1.0 });
      } else if (poi.kind === 'workshop') {
        addUrbanLotPad(poi.x, poi.z, 22, 18, poi.headingRad);
        placements.push({ assetKey: 'structWorkshop', x: poi.x, z: poi.z, rotY: poi.headingRad, scale: 1.25 });
      } else if (poi.kind === 'bus_stop') {
        addUrbanLotPad(poi.x, poi.z, 10, 7, poi.headingRad);
        placements.push({ assetKey: 'propBusStopShelter', x: poi.x, z: poi.z, rotY: poi.headingRad, scale: 1.15 });
        this.queuePoiCommuters(placements, poi.x, poi.z, poi.headingRad, 4);
      } else if (poi.kind === 'zrp_checkpoint') {
        placements.push({ assetKey: 'propZrpCheckpoint', x: poi.x, z: poi.z, rotY: poi.headingRad, scale: 1.0, isSmallProp: true });
      }
    }

    // Populate District-Authentic Blender 4.5 Buildings (16 families!), Urban Lot Pads, Trees & Streetlamps
    // Cap per chunk (<= 64 buildings + <= 44 props) for denser Harare streets at smooth 60 FPS!
    let buildingsPlaced = 0;
    let propsPlaced = 0;
    const placedBuildingCoords: { x: number; z: number }[] = [];

    // KE-GEO1: Place Kombi Empire stylized Blender buildings onto real streamed OSM building footprints first
    // (preserving existing art direction while aligning urban massing to real Harare street blocks!).
    const osmFootprints = getHarareBuildingFootprintsInRect(minX, maxX, minZ, maxZ);
    const footprintCap = Math.floor(this.maxBuildingsPerChunk * 0.55);
    for (let fi = 0; fi < osmFootprints.length && buildingsPlaced < footprintCap; fi += 1) {
      const fp = osmFootprints[fi];
      if (isTooCloseToAnyRoadOrPoi(fp.x, fp.z, segs, chunkPois, placedBuildingCoords, 7.2)) continue;
      const fpDistrict = chunkRoadSegs[0]?.districtId ?? 'cbd';
      const fpRoadClass = chunkRoadSegs[0]?.roadClass ?? 'arterial';
      const fpAsset = pickDistrictBuildingAsset(fpDistrict, fpRoadClass, deterministicHash(fi * 97 + 13));
      const fpScale = Math.max(0.75, Math.min(1.22, Math.sqrt((fp.widthM * fp.depthM) / 220)));
      const fpY = sampleHarareElevationMeters(fp.x, fp.z);
      addUrbanLotPad(fp.x, fp.z, Math.min(20, fp.widthM + 2), Math.min(20, fp.depthM + 2), fp.rotRad);
      placements.push({ assetKey: fpAsset, x: fp.x, y: fpY, z: fp.z, rotY: fp.rotRad, scale: fpScale });
      placedBuildingCoords.push({ x: fp.x, z: fp.z });
      buildingsPlaced += 1;
    }

    // Prioritize arterials first, then residential streets so main corridors always look rich
    const sortedSegs = [...chunkRoadSegs].sort((a, b) => b.widthMeters - a.widthMeters);

    for (const seg of sortedSegs) {
      if (buildingsPlaced >= this.maxBuildingsPerChunk && propsPlaced >= this.maxPropsPerChunk) break;
      if (seg.lengthMeters < 16 || seg.isRoundabout) continue;

      const spacing =
        seg.districtId === 'cbd'
          ? 26
          : seg.districtId === 'mbare'
            ? 32
            : seg.roadClass === 'highway'
              ? 66
              : seg.roadClass === 'residential'
                ? 36
                : 40;
      const setback =
        seg.widthMeters * 0.5 +
        (seg.districtId === 'cbd'
          ? 13.8
          : seg.districtId === 'southerton'
            ? 17.0
            : seg.roadClass === 'residential'
              ? 12.6
              : 14.5);

      let seed = hashStr(seg.id);
      let accum = 16;
      for (let i = 0; i < seg.points.length - 1; i += 1) {
        const a = seg.points[i];
        const b = seg.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const tx = dx / len;
        const tz = dz / len;
        const heading = Math.atan2(tx, tz);

        while (accum < len - 12) {
          const px = a.x + tx * accum;
          const pz = a.z + tz * accum;

          for (const side of [-1, 1] as const) {
            seed += 17;
            const r = deterministicHash(seed);
            const bx = px + tz * side * setback;
            const bz = pz - tx * side * setback;

            if (bx < minX || bx >= maxX || bz < minZ || bz >= maxZ) continue;

            if (
              buildingsPlaced < this.maxBuildingsPerChunk &&
              !isTooCloseToAnyRoadOrPoi(bx, bz, segs, chunkPois, placedBuildingCoords, 9.8)
            ) {
              const assetKey = pickDistrictBuildingAsset(seg.districtId, seg.roadClass, r);
              const faceRoadRot = heading + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
              placements.push({ assetKey, x: bx, z: bz, rotY: faceRoadRot, scale: 1.0 });
              // Ground urban buildings on paved concrete/yard aprons instead of bare grass!
              if (
                seg.districtId === 'cbd' ||
                seg.districtId === 'mbare' ||
                seg.districtId === 'southerton' ||
                seg.districtId === 'westgate' ||
                assetKey === 'bldgHarareArcadedShops' ||
                assetKey === 'bldgShoppingCentre'
              ) {
                addUrbanLotPad(bx, bz, 20, 17, faceRoadRot);
              }
              placedBuildingCoords.push({ x: bx, z: bz });
              buildingsPlaced += 1;
            }

            // Trees, streetlamps, ZESA wooden utility poles & occasional roadworks barriers!
            if (propsPlaced < this.maxPropsPerChunk && r > 0.36) {
              const propDist = seg.widthMeters * 0.5 + 3.4;
              const propX = px + tz * side * propDist + tx * 6;
              const propZ = pz - tx * side * propDist + tz * 6;
              if (!isPointOnAnyRoad(propX, propZ, segs, 1.8)) {
                const faceRoadRot = heading + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
                let propKey: ModelAssetKey;
                let propScale = 1.0;
                let isSmallProp = true;
                if (r > 0.72) {
                  propKey =
                    seg.districtId === 'avondale' ||
                    seg.districtId === 'mount_pleasant' ||
                    seg.districtId === 'borrowdale' ||
                    seg.districtId === 'cbd'
                      ? 'propJacarandaTree'
                      : 'propAcaciaTree';
                  propScale = 1.05 + (r - 0.72) * 1.1;
                  isSmallProp = false; // Keep Harare jacarandas & acacias visible across full skyline!
                } else if (r > 0.54) {
                  propKey =
                    seg.roadClass === 'residential' || seg.districtId === 'highfield' || seg.districtId === 'mbare'
                      ? 'propUtilityPole'
                      : 'propStreetLamp';
                  propScale = propKey === 'propStreetLamp' ? 1.15 : 1.0;
                } else if (seg.surfaceWear > 0.55 && r < 0.46) {
                  propKey = 'propRoadworksBarrier';
                } else {
                  propKey = 'propStreetLamp';
                  propScale = 1.1;
                }
                placements.push({
                  assetKey: propKey,
                  x: propX,
                  z: propZ,
                  rotY: faceRoadRot,
                  scale: propScale,
                  isSmallProp,
                });
                propsPlaced += 1;
              }
            }
          }
          accum += spacing;
        }
        accum -= len;
      }
    }

    addMerged(lotPadGeos, this.lotPadMat, false);

    for (const p of placements) {
      if (p.y === undefined) {
        p.y = sampleHarareElevationMeters(p.x, p.z);
      }
    }

    return { key: `${cx},${cz}`, cx, cz, builtDataVersion: version, group, disposables, placements };
  }

  /**
   * Queues a lively small group of Harare commuters around ranks & suburban bus stops
   * into the GPU-instanced commuter pool (ZERO material cloning leaks!).
   */
  private queuePoiCommuters(
    placements: InstancedPlacement[],
    px: number,
    pz: number,
    headingRad: number,
    count: number
  ): void {
    // Dynamic KE-LIFE1 rank NPCs own these anchors. Never double-render the same GLB crowd.
    if (this.keLife1NpcPresentationEnabled) return;
    const tints = ['#F2C98A', '#A8E6CF', '#F5A69B', '#B5D4F1', '#FCE38A', '#D8B4FE'];
    const cosH = Math.cos(headingRad);
    const sinH = Math.sin(headingRad);
    for (let i = 0; i < count; i += 1) {
      const localX = (i - (count - 1) * 0.5) * 1.35 + (deterministicHash(i * 31 + Math.round(px)) - 0.5) * 0.5;
      const localZ = -2.4 - deterministicHash(i * 19 + Math.round(pz)) * 1.4;
      const wx = px + localX * cosH + localZ * sinH;
      const wz = pz - localX * sinH + localZ * cosH;
      placements.push({
        assetKey: 'charCommuterRigged',
        x: wx,
        z: wz,
        rotY: headingRad + (deterministicHash(i * 11) - 0.5) * 1.2,
        scale: 1.0,
        isSmallProp: true,
        tintHex: tints[i % tints.length],
      });
    }
  }

  private createRainSystem(): THREE.Points {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (deterministicHash(i * 3 + 1) - 0.5) * 90;
      positions[i * 3 + 1] = deterministicHash(i * 3 + 2) * 28;
      positions[i * 3 + 2] = (deterministicHash(i * 3 + 3) - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#CBDCEB',
      size: 0.22,
      transparent: true,
      opacity: 0.65,
    });
    return new THREE.Points(geo, mat);
  }

  public releaseStreamedChunks(): void {
    for (const chunk of this.activeChunks.values()) {
      this.disposeChunk(chunk);
    }
    this.activeChunks.clear();
    this.staticInstancer.clearAllInstances();
    this.keLife1NpcAgents = [];
    this.keLife1NpcPresentationEnabled = false;
    this.keLife1NpcScene?.update([], 0, 0);
    this.instancerDirty = true;
    this.lastInstancerSyncX = Number.NaN;
    this.lastInstancerSyncZ = Number.NaN;
    if (this.navRibbonMesh) {
      this.scene.remove(this.navRibbonMesh);
      this.navRibbonMesh.geometry.dispose();
      this.navRibbonMesh = null;
      this.lastNavRibbonSignature = '';
    }
  }

  private updateGroundElevation(centerX: number, centerZ: number): void {
    const pos = this.groundMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 1) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      pos.setY(i, sampleHarareElevationMeters(wx, wz));
    }
    pos.needsUpdate = true;
    this.groundMesh.geometry.computeVertexNormals();
  }

  public setGeoInspectorEnabled(enabled: boolean): void {
    this.geoInspectorEnabled = enabled;
    this.geoInspectorRoot.visible = enabled;
    if (!enabled) {
      this.clearGeoInspectorOverlay();
    } else {
      this.lastGeoInspectCellKey = '';
    }
  }

  public isGeoInspectorEnabled(): boolean {
    return this.geoInspectorEnabled;
  }

  public getGeoInspectorSnapshot(session: HarareDrivingSession): {
    gps: { lat: number; lon: number };
    world: { x: number; z: number; y: number; aslMeters: number };
    districtId: string;
    segment: {
      id: string;
      osmWayId: number | null;
      name: string;
      ref: string | null;
      osmHighway: string;
      lanes: number | null;
      oneway: boolean;
      isBridge: boolean;
      layer: number;
      lengthMeters: number;
      speedLimitKmh: number;
    };
    activeNav: {
      reachable: boolean;
      distanceMeters: number;
      segmentCount: number;
      roadNames: string[];
    };
    turnRestrictionCount: number;
    lane: ReturnType<HarareDrivingSession['getPlayerLaneClassification']>;
    aheadSignal: ReturnType<HarareDrivingSession['getAheadJunctionSignal']>;
    traffic: ReturnType<HarareDrivingSession['traffic']['getDiagnostics']>;
    elevated: {
      kind: SegmentElevationProfile['kind'];
      provenance: SegmentElevationProfile['provenance'];
      deckLiftMeters: number;
      clearHeadroomMeters: number;
    };
  } {
    const { x, z } = session.physics;
    const sample = sampleHarareRoadSurface(x, z, false);
    const seg = sample.segment;
    const elevProf = getSegmentElevationProfile(seg);
    const arcM = projectPointArcAlongSegment(seg, x, z);
    const deckLiftMeters = sampleSegmentDeckLiftMeters(seg, arcM);
    return {
      gps: harareMetersToGps(x, z),
      world: {
        x: Number(x.toFixed(1)),
        z: Number(z.toFixed(1)),
        y: Number((sampleHarareElevationMeters(x, z) + deckLiftMeters).toFixed(2)),
        aslMeters: sampleHarareAslMeters(x, z),
      },
      districtId: seg.districtId,
      segment: {
        id: seg.id,
        osmWayId: seg.osmWayId ?? null,
        name: seg.name,
        ref: seg.ref ?? null,
        osmHighway: seg.osmHighway,
        lanes: seg.lanes ?? null,
        oneway: seg.oneway,
        isBridge: Boolean(seg.isBridge),
        layer: seg.layer ?? 0,
        lengthMeters: seg.lengthMeters,
        speedLimitKmh: seg.speedLimitKmh,
      },
      activeNav: {
        reachable: session.navRoute.reachable,
        distanceMeters: session.navRoute.distanceMeters,
        segmentCount: session.navRoute.segmentIds.length,
        roadNames: session.navRoute.roadNames.slice(0, 8),
      },
      turnRestrictionCount: HARARE_OPEN_WORLD.turnRestrictions.length,
      lane: session.getPlayerLaneClassification(),
      aheadSignal: session.getAheadJunctionSignal(),
      traffic: session.traffic.getDiagnostics(),
      elevated: {
        kind: elevProf.kind,
        provenance: elevProf.provenance,
        deckLiftMeters: Number(deckLiftMeters.toFixed(2)),
        clearHeadroomMeters: elevProf.clearHeadroomMeters,
      },
    };
  }

  private clearGeoInspectorOverlay(): void {
    while (this.geoInspectorRoot.children.length > 0) {
      const child = this.geoInspectorRoot.children.pop()!;
      this.geoInspectorRoot.remove(child);
      if (child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    }
    this.lastGeoInspectCellKey = '';
  }

  private refreshGeoInspectorOverlay(
    px: number,
    pz: number,
    session?: HarareDrivingSession
  ): void {
    const bucketTime = session ? Math.floor(session.traffic.getSimTimeSeconds() * 2) : 0;
    const cellKey = `${Math.round(px / 80)}_${Math.round(pz / 80)}_${HARARE_OPEN_WORLD.dataVersion}_${bucketTime}`;
    if (cellKey === this.lastGeoInspectCellKey) return;
    this.clearGeoInspectorOverlay();
    this.lastGeoInspectCellKey = cellKey;

    const segs = getHarareRoadSegmentsInRect(px - 260, px + 260, pz - 260, pz + 260);
    const centerVerts: number[] = [];
    const laneVerts: number[] = [];

    for (const seg of segs) {
      const layout = getRoadLaneLayout(seg);
      let accum = 0;
      for (let i = 0; i < seg.points.length - 1; i += 1) {
        const a = seg.points[i];
        const b = seg.points[i + 1];
        const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
        const liftA = sampleSegmentDeckLiftMeters(seg, accum) + 0.35;
        const liftB = sampleSegmentDeckLiftMeters(seg, accum + edgeLen) + 0.35;
        const ya = sampleHarareElevationMeters(a.x, a.z) + liftA;
        const yb = sampleHarareElevationMeters(b.x, b.z) + liftB;
        centerVerts.push(a.x, ya, a.z, b.x, yb, b.z);
        accum += edgeLen;

        // Draw LHT forward lane centerline guide in green for nearby roads
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = edgeLen;
        if (len > 1 && layout.forwardLaneList.length > 0) {
          const tx = dx / len;
          const tz = dz / len;
          const off = layout.forwardLaneList[0].lateralOffsetMeters;
          laneVerts.push(
            a.x + tz * off,
            ya + 0.08,
            a.z - tx * off,
            b.x + tz * off,
            yb + 0.08,
            b.z - tx * off
          );
        }
      }
    }

    if (centerVerts.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(centerVerts, 3));
      const mat = new THREE.LineBasicMaterial({ color: '#00E5FF', transparent: true, opacity: 0.78 });
      this.geoInspectorRoot.add(new THREE.LineSegments(geo, mat));
    }
    if (laneVerts.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(laneVerts, 3));
      const mat = new THREE.LineBasicMaterial({ color: '#4ADE80', transparent: true, opacity: 0.72 });
      this.geoInspectorRoot.add(new THREE.LineSegments(geo, mat));
    }

    // Draw live traffic vehicle heading/speed vectors in magenta
    if (session) {
      const vehVerts: number[] = [];
      for (const car of session.traffic.agents) {
        if (Math.hypot(car.x - px, car.z - pz) > 260) continue;
        const vecLen = Math.max(3.5, car.speedMs * 1.1);
        const y0 = car.y + 1.6;
        vehVerts.push(
          car.x,
          y0,
          car.z,
          car.x + Math.sin(car.headingRad) * vecLen,
          y0,
          car.z + Math.cos(car.headingRad) * vecLen
        );
      }
      if (vehVerts.length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(vehVerts, 3));
        const mat = new THREE.LineBasicMaterial({ color: '#F472B6', transparent: true, opacity: 0.92 });
        this.geoInspectorRoot.add(new THREE.LineSegments(geo, mat));
      }
    }
  }

  public dispose(): void {
    this.clearGeoInspectorOverlay();
    this.signalPoleInstanced.geometry.dispose();
    (this.signalPoleInstanced.material as THREE.Material).dispose();
    this.signalHousingInstanced.geometry.dispose();
    (this.signalHousingInstanced.material as THREE.Material).dispose();
    this.signalRedInstanced.geometry.dispose();
    (this.signalRedInstanced.material as THREE.Material).dispose();
    this.signalAmberInstanced.geometry.dispose();
    this.signalGreenInstanced.geometry.dispose();
    this.navChevronTex.dispose();
    this.concreteDeckMat.dispose();
    this.bridgeUndersideMat.dispose();
    this.bridgeShadowMat.dispose();
    this.releaseStreamedChunks();
    this.staticInstancer.dispose();
    if (this.keLife1Decor) {
      this.scene.remove(this.keLife1Decor.root);
      this.keLife1Decor.dispose();
      this.keLife1Decor = null;
    }
    if (this.keLife1NpcScene) {
      this.scene.remove(this.keLife1NpcScene.root);
      this.keLife1NpcScene.dispose();
      this.keLife1NpcScene = null;
    }
    for (const lm of this.landmarkEntries) {
      this.scene.remove(lm.group);
      disposeBatchedStaticGroup(lm.group);
    }
    this.landmarkEntries.length = 0;
    if (this.poiBeaconInstanced) {
      this.poiBeacons.remove(this.poiBeaconInstanced);
      this.poiBeaconInstanced.geometry.dispose();
      (this.poiBeaconInstanced.material as THREE.Material).dispose();
      this.poiBeaconInstanced.dispose();
      this.poiBeaconInstanced = null;
    }
    if (this.heroKombi) {
      this.heroKombi.dispose();
      this.heroKombi = null;
    }
    this.heroContactShadow.geometry.dispose();
    const csMat = this.heroContactShadow.material as THREE.MeshBasicMaterial;
    csMat.map?.dispose();
    csMat.dispose();
    this.heroHeadlightBeams.geometry.dispose();
    const hbMat = this.heroHeadlightBeams.material as THREE.MeshBasicMaterial;
    hbMat.map?.dispose();
    hbMat.dispose();
    this.groundMesh.geometry.dispose();
    (this.groundMesh.material as THREE.Material).dispose();
    this.groundTex.dispose();
    this.skyDomeMesh.geometry.dispose();
    (this.skyDomeMesh.material as THREE.Material).dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
  }
}

function createVehicleContactShadowMesh(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 64, 8, 32, 64, 58);
    grad.addColorStop(0, 'rgba(12, 16, 22, 0.56)');
    grad.addColorStop(0.55, 'rgba(12, 16, 22, 0.36)');
    grad.addColorStop(1, 'rgba(12, 16, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.PlaneGeometry(2.55, 5.55);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.068, 0);
  mesh.renderOrder = 2;
  return mesh;
}

function createHeadlightBeamMesh(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // Soft twin warm headlight road cones projecting forward along +Z
    for (const cx of [44, 84]) {
      const grad = ctx.createRadialGradient(cx, 118, 4, cx, 70, 74);
      grad.addColorStop(0, 'rgba(255, 245, 214, 0.52)');
      grad.addColorStop(0.45, 'rgba(255, 238, 194, 0.24)');
      grad.addColorStop(1, 'rgba(255, 232, 178, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - 10, 126);
      ctx.lineTo(cx - 42, 4);
      ctx.lineTo(cx + 42, 4);
      ctx.lineTo(cx + 10, 126);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.PlaneGeometry(11.5, 34);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.085, 19.5);
  mesh.renderOrder = 3;
  return mesh;
}

function isPointOnAnyRoad(
  x: number,
  z: number,
  segs: readonly OpenWorldRoadSegment[],
  extraMargin: number
): boolean {
  for (const seg of segs) {
    if (
      x < seg.minX - seg.widthMeters - extraMargin ||
      x > seg.maxX + seg.widthMeters + extraMargin ||
      z < seg.minZ - seg.widthMeters - extraMargin ||
      z > seg.maxZ + seg.widthMeters + extraMargin
    ) {
      continue;
    }
    const minDist = seg.widthMeters * 0.5 + extraMargin;
    const minDistSq = minDist * minDist;
    const pts = seg.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
      const dx = x - (a.x + abx * t);
      const dz = z - (a.z + abz * t);
      if (dx * dx + dz * dz < minDistSq) return true;
    }
  }
  return false;
}

function isTooCloseToAnyRoadOrPoi(
  x: number,
  z: number,
  segs: readonly OpenWorldRoadSegment[],
  pois: readonly { x: number; z: number }[],
  placedBuildings: readonly { x: number; z: number }[],
  roadClearance: number
): boolean {
  for (const p of pois) {
    if (Math.hypot(x - p.x, z - p.z) < 26) return true;
  }
  for (const b of placedBuildings) {
    if (Math.hypot(x - b.x, z - b.z) < 19) return true;
  }
  return isPointOnAnyRoad(x, z, segs, roadClearance);
}

/**
 * Selects from ALL 14 Blender 4.5 architectural families based on real Greater Harare district
 * character AND OSM road class (e.g. CBD towers on avenues, Mbare market halls, Southerton
 * warehouses, Borrowdale villas & shopping centres, Highfield/Glen View houses, flats, schools,
 * churches & corner tuckshops!).
 */
function pickDistrictBuildingAsset(
  districtId: MetropolitanDistrictId,
  roadClass: OpenWorldRoadSegment['roadClass'],
  r: number
): ModelAssetKey {
  switch (districtId) {
    case 'cbd':
      if (r < 0.24) return 'bldgHarareArcadedShops';
      if (r < 0.48) return 'bldgCbdTower';
      if (r < 0.68) return 'bldgZambeziHouse';
      if (r < 0.84) return 'bldgHarareFlats';
      if (r < 0.93) return 'bldgChinhoyiHardware';
      return 'bldgSunriseBakery';
    case 'southerton':
      if (r < 0.52) return 'bldgSouthertonWarehouse';
      if (r < 0.72) return 'bldgChinhoyiHardware';
      if (r < 0.86) return 'structWorkshop';
      if (r < 0.94) return 'bldgHarareArcadedShops';
      return 'bldgCornerTuckshop';
    case 'mbare':
      if (r < 0.26) return 'bldgHarareArcadedShops';
      if (r < 0.46) return 'bldgMbareMarketHall';
      if (r < 0.68) return 'bldgHarareFlats';
      if (r < 0.84) return 'bldgHighveldCompound';
      if (r < 0.94) return 'bldgHighDensityHouse';
      return 'bldgCornerTuckshop';
    case 'avondale':
    case 'mount_pleasant':
    case 'borrowdale':
    case 'westgate':
      if (roadClass === 'residential') {
        if (r < 0.48) return 'bldgSuburbanVilla';
        if (r < 0.82) return 'bldgHighveldCompound';
        if (r < 0.92) return 'bldgHarareChurch';
        return 'bldgHarareSchool';
      }
      if (r < 0.28) return 'bldgSuburbanVilla';
      if (r < 0.52) return 'bldgHighveldCompound';
      if (r < 0.72) return 'bldgShoppingCentre';
      if (r < 0.86) return 'bldgHarareArcadedShops';
      if (r < 0.94) return 'bldgHarareFlats';
      return 'bldgSunriseBakery';
    default:
      // Highfield, Glen View, Budiriro, Warren Park, Kuwadzana, Dzivarasekwa, Mabvuku, Tafara, Chitungwiza
      if (roadClass === 'residential') {
        if (r < 0.46) return 'bldgHighveldCompound';
        if (r < 0.74) return 'bldgHighDensityHouse';
        if (r < 0.86) return 'bldgCornerTuckshop';
        if (r < 0.93) return 'bldgHarareSchool';
        return 'bldgHarareChurch';
      }
      if (r < 0.30) return 'bldgHighveldCompound';
      if (r < 0.50) return 'bldgHarareArcadedShops';
      if (r < 0.68) return 'bldgHighDensityHouse';
      if (r < 0.80) return 'bldgCornerTuckshop';
      if (r < 0.90) return 'bldgShoppingCentre';
      return 'bldgHarareFlats';
  }
}

/**
 * Generates a rich tiling Mashonaland Highveld ground CanvasTexture (sun-cured grass,
 * warm red-ochre earth patches, and fine gravel scrub) replacing the old flat green plane.
 */
function createHighveldTerrainTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#758250';
    ctx.fillRect(0, 0, size, size);

    // Subtle organic sun-cured dry grass & Mashonaland red-earth patches
    for (let i = 0; i < 420; i += 1) {
      const rx = deterministicHash(i * 7 + 1) * size;
      const ry = deterministicHash(i * 7 + 2) * size;
      const rad = 10 + deterministicHash(i * 7 + 3) * 34;
      const pick = deterministicHash(i * 7 + 4);
      ctx.fillStyle =
        pick < 0.32
          ? 'rgba(146, 102, 66, 0.24)' // warm Mashonaland red earth
          : pick < 0.68
            ? 'rgba(138, 144, 86, 0.28)' // dry highveld savannah grass
            : 'rgba(92, 110, 62, 0.26)'; // deeper msasa verge green
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine soil/tuft speckle grain for crisp street-level texture fidelity
    for (let i = 0; i < 2400; i += 1) {
      const gx = deterministicHash(i * 13 + 5) * size;
      const gy = deterministicHash(i * 13 + 6) * size;
      const w = 1 + deterministicHash(i * 13 + 7) * 3;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(72, 84, 48, 0.32)'
          : i % 3 === 1
            ? 'rgba(164, 126, 84, 0.25)'
            : 'rgba(190, 174, 126, 0.18)';
      ctx.fillRect(gx, gy, w, w);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(85, 85);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a lightweight vertex-colored atmospheric Highveld Sky Dome with smooth
 * zenith -> mid-sky -> horizon haze gradient (1 single draw call, zero fog washout!).
 */
function createHighveldSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(760, 24, 16);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

function updateSkyDomeVertexColors(
  geo: THREE.BufferGeometry,
  topCol: THREE.Color,
  midCol: THREE.Color,
  horizCol: THREE.Color
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = geo.attributes.color as THREE.BufferAttribute;
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const ny = THREE.MathUtils.clamp(pos.getY(i) / 760, 0, 1);
    if (ny < 0.28) {
      tmp.copy(horizCol).lerp(midCol, ny / 0.28);
    } else {
      tmp.copy(midCol).lerp(topCol, (ny - 0.28) / 0.72);
    }
    col.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  col.needsUpdate = true;
}

/**
 * Generates a continuous flat road/pavement/GPS ribbon geometry lofted cleanly along a polyline.
 */
function createRibbonGeometry(
  pts: readonly { x: number; z: number }[],
  offsetLeft: number,
  offsetRight: number,
  y: number,
  uvScale: number,
  initialVDist = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let vDist = initialVDist;
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    if (i > 0) vDist += Math.hypot(p.x - prev.x, p.z - prev.z);

    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    tx /= len;
    tz /= len;
    const lx = tz;
    const lz = -tx;

    const elev = sampleHarareElevationMeters(p.x, p.z);
    positions.push(p.x + lx * offsetLeft, elev + y, p.z + lz * offsetLeft);
    positions.push(p.x + lx * offsetRight, elev + y, p.z + lz * offsetRight);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, vDist * uvScale, 1, vDist * uvScale);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Projects a world `(x, z)` point onto `seg.points` and returns arc distance from `fromNodeId`. */
function projectPointArcAlongSegment(seg: OpenWorldRoadSegment, x: number, z: number): number {
  const pts = seg.points;
  let accum = 0;
  let bestArc = 0;
  let bestErrSq = Infinity;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const ax = pts[i].x;
    const az = pts[i].z;
    const dx = pts[i + 1].x - ax;
    const dz = pts[i + 1].z - az;
    const lsq = dx * dx + dz * dz;
    const l = Math.sqrt(lsq);
    const t = lsq > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lsq)) : 0;
    const ex = x - (ax + dx * t);
    const ez = z - (az + dz * t);
    const errSq = ex * ex + ez * ez;
    if (errSq < bestErrSq) {
      bestErrSq = errSq;
      bestArc = accum + l * t;
    }
    accum += l;
  }
  return bestArc;
}

/** Subdivides a clipped polyline piece every `<= 6 m` with exact arc distances for smooth C1 ramps. */
function subdividePieceWithArc(
  pts: readonly { x: number; z: number }[],
  startArcMeters: number,
  maxStepM = 6.0
): Array<{ x: number; z: number; arc: number }> {
  const out: Array<{ x: number; z: number; arc: number }> = [];
  let accum = startArcMeters;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / maxStepM));
    for (let s = 0; s < steps; s += 1) {
      const f = s / steps;
      out.push({ x: a.x + dx * f, z: a.z + dz * f, arc: accum + len * f });
    }
    accum += len;
  }
  const last = pts[pts.length - 1];
  out.push({ x: last.x, z: last.z, arc: accum });
  return out;
}

/**
 * KE-GEO4: Lofts a road/marking ribbon along a segment's smooth C1 elevated/ramp vertical profile.
 */
function createProfiledRibbonGeometry(
  pts: readonly { x: number; z: number }[],
  offsetLeft: number,
  offsetRight: number,
  baseSurfaceY: number,
  uvScale: number,
  startArcMeters: number,
  seg: OpenWorldRoadSegment
): THREE.BufferGeometry {
  const dense = subdividePieceWithArc(pts, startArcMeters, 5.5);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < dense.length; i += 1) {
    const p = dense[i];
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(dense.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    tx /= len;
    tz /= len;
    const lx = tz;
    const lz = -tx;

    const lift = sampleSegmentDeckLiftMeters(seg, p.arc);
    const y = sampleHarareElevationMeters(p.x, p.z) + baseSurfaceY + lift;
    positions.push(p.x + lx * offsetLeft, y, p.z + lz * offsetLeft);
    positions.push(p.x + lx * offsetRight, y, p.z + lz * offsetRight);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, p.arc * uvScale, 1, p.arc * uvScale);

    if (i < dense.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Lofts a vertical wall/fascia strip between `(topY, bottomY)` at lateral offset `latOffset`. */
function buildVerticalStripGeometry(
  dense: ReadonlyArray<{ x: number; z: number; topY: number; botY: number; lx: number; lz: number }>,
  latOffset: number,
  outwardSign: 1 | -1
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < dense.length; i += 1) {
    const p = dense[i];
    const wx = p.x + p.lx * latOffset;
    const wz = p.z + p.lz * latOffset;
    const nx = p.lx * outwardSign;
    const nz = p.lz * outwardSign;
    positions.push(wx, p.topY, wz);
    positions.push(wx, p.botY, wz);
    normals.push(nx, 0, nz, nx, 0, nz);
    uvs.push(i * 0.25, 1, i * 0.25, 0);
    if (i < dense.length - 1) {
      const b = i * 2;
      // Verified outward-facing CCW winding: (v2 - v0) x (v1 - v0) aligns with (+nx, 0, +nz)
      if (outwardSign > 0) {
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      } else {
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * KE-GEO4: Appends structural 3D bridge box-girder fascia sides, distinct underside soffit,
 * solid concrete parapets/guardrails (+1.05 m), tapered approach retaining walls, and
 * under-bridge ground shadow strips for elevated flyovers, bridges, and approach ramps.
 */
function appendBridgeStructureGeometries(
  pts: readonly { x: number; z: number }[],
  startArcMeters: number,
  seg: OpenWorldRoadSegment,
  prof: SegmentElevationProfile,
  baseSurfaceY: number,
  concreteGeos: THREE.BufferGeometry[],
  undersideGeos: THREE.BufferGeometry[],
  shadowGeos: THREE.BufferGeometry[]
): void {
  const denseRaw = subdividePieceWithArc(pts, startArcMeters, 5.5);
  if (denseRaw.length < 2) return;

  const halfW = seg.widthMeters * 0.5;
  const parapetOuter = halfW + 0.44;
  const isBridgeOrFlyover = prof.kind === 'flyover_interchange' || prof.kind === 'bridge';

  const samples = denseRaw.map((p, i) => {
    const prev = denseRaw[Math.max(0, i - 1)];
    const next = denseRaw[Math.min(denseRaw.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    tx /= len;
    tz /= len;
    const terrainY = sampleHarareElevationMeters(p.x, p.z);
    const lift = sampleSegmentDeckLiftMeters(seg, p.arc);
    const deckY = terrainY + baseSurfaceY + lift;
    const soffitY = isBridgeOrFlyover
      ? deckY - prof.deckThicknessMeters
      : terrainY - 0.55; // Approach ramp retaining wall embeds cleanly into ground!
    return {
      x: p.x,
      z: p.z,
      arc: p.arc,
      lx: tz,
      lz: -tx,
      terrainY,
      lift,
      deckY,
      soffitY,
      parapetTopY: deckY + Math.min(1.02, Math.max(0, lift * 1.15)),
    };
  });

  // Partition into contiguous elevated sub-spans (`lift > 0.08 m`) so flat ground sections of
  // long approach_ramp segments NEVER get roadside concrete parapet/retaining walls!
  type SampleItem = (typeof samples)[number];
  const elevatedSubSpans: SampleItem[][] = [];
  if (isBridgeOrFlyover) {
    elevatedSubSpans.push(samples);
  } else {
    let cur: SampleItem[] = [];
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const nextElev = i + 1 < samples.length && samples[i + 1].lift > 0.08;
      const prevElev = i > 0 && samples[i - 1].lift > 0.08;
      if (s.lift > 0.08 || nextElev || prevElev) {
        cur.push(s);
      } else if (cur.length >= 2) {
        elevatedSubSpans.push(cur);
        cur = [];
      } else {
        cur = [];
      }
    }
    if (cur.length >= 2) elevatedSubSpans.push(cur);
  }

  for (const span of elevatedSubSpans) {
    // 1. Structural side fascia walls (box-girder depth on bridges; retaining walls on elevated ramps)
    const fascia = span.map((s) => ({ x: s.x, z: s.z, topY: s.parapetTopY, botY: s.soffitY, lx: s.lx, lz: s.lz }));
    concreteGeos.push(buildVerticalStripGeometry(fascia, parapetOuter, 1));
    concreteGeos.push(buildVerticalStripGeometry(fascia, -parapetOuter, -1));

    // 2. Inner parapet walls + top cap slabs along both sides
    const innerParapet = span.map((s) => ({ x: s.x, z: s.z, topY: s.parapetTopY, botY: s.deckY - 0.05, lx: s.lx, lz: s.lz }));
    concreteGeos.push(buildVerticalStripGeometry(innerParapet, halfW + 0.02, -1));
    concreteGeos.push(buildVerticalStripGeometry(innerParapet, -halfW - 0.02, 1));

    for (const [oL, oR] of [[halfW + 0.02, parapetOuter], [-parapetOuter, -halfW - 0.02]] as const) {
      const capPos: number[] = [];
      const capNorm: number[] = [];
      const capUv: number[] = [];
      const capIdx: number[] = [];
      for (let i = 0; i < span.length; i += 1) {
        const s = span[i];
        capPos.push(s.x + s.lx * oL, s.parapetTopY, s.z + s.lz * oL);
        capPos.push(s.x + s.lx * oR, s.parapetTopY, s.z + s.lz * oR);
        capNorm.push(0, 1, 0, 0, 1, 0);
        capUv.push(0, s.arc * 0.25, 1, s.arc * 0.25);
        if (i < span.length - 1) {
          const b = i * 2;
          capIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(capNorm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(capUv, 2));
      g.setIndex(capIdx);
      concreteGeos.push(g);
    }
  }

  // 3. Distinct darker concrete underside soffit + under-bridge ambient shadow strip on elevated spans
  if (isBridgeOrFlyover) {
    const uPos: number[] = [];
    const uNorm: number[] = [];
    const uUv: number[] = [];
    const uIdx: number[] = [];
    const sPos: number[] = [];
    const sNorm: number[] = [];
    const sUv: number[] = [];
    const sIdx: number[] = [];

    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      uPos.push(s.x - s.lx * parapetOuter, s.soffitY, s.z - s.lz * parapetOuter);
      uPos.push(s.x + s.lx * parapetOuter, s.soffitY, s.z + s.lz * parapetOuter);
      uNorm.push(0, -1, 0, 0, -1, 0);
      uUv.push(0, s.arc * 0.2, 1, s.arc * 0.2);

      const shadowY = s.terrainY + 0.045;
      sPos.push(s.x - s.lx * (halfW + 1.0), shadowY, s.z - s.lz * (halfW + 1.0));
      sPos.push(s.x + s.lx * (halfW + 1.0), shadowY, s.z + s.lz * (halfW + 1.0));
      sNorm.push(0, 1, 0, 0, 1, 0);
      sUv.push(0, s.arc * 0.1, 1, s.arc * 0.1);

      if (i < samples.length - 1) {
        const b = i * 2;
        uIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        sIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const uGeo = new THREE.BufferGeometry();
    uGeo.setAttribute('position', new THREE.Float32BufferAttribute(uPos, 3));
    uGeo.setAttribute('normal', new THREE.Float32BufferAttribute(uNorm, 3));
    uGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uUv, 2));
    uGeo.setIndex(uIdx);
    undersideGeos.push(uGeo);

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
    sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    sGeo.setIndex(sIdx);
    shadowGeos.push(sGeo);
  }
}

/**
 * KE-GEO4: Appends grounded concrete bridge piers + crosshead pier caps (either central
 * hammerhead pier or twin portal columns straddling lower road carriageways).
 */
function appendPierGeometries(
  pier: ReturnType<typeof computeBridgePierPlacements>[number],
  concreteGeos: THREE.BufferGeometry[]
): void {
  const height = Math.max(1.2, pier.topY - pier.baseY);
  const midY = pier.baseY + height * 0.5;
  const fx = Math.sin(pier.headingRad);
  const fz = Math.cos(pier.headingRad);
  const lx = fz;
  const lz = -fx;

  if (pier.isPortalBent) {
    // Twin concrete columns straddling the lower carriageway + horizontal crosshead beam
    for (const sign of [-1, 1] as const) {
      const col = new THREE.CylinderGeometry(0.55, 0.68, height, 8);
      col.translate(
        pier.x + lx * pier.portalHalfSpanMeters * sign,
        midY,
        pier.z + lz * pier.portalHalfSpanMeters * sign
      );
      concreteGeos.push(col);
    }
    const beamWidth = pier.portalHalfSpanMeters * 2 + 1.5;
    const cap = new THREE.BoxGeometry(beamWidth, 0.72, 1.35);
    cap.rotateY(pier.headingRad);
    cap.translate(pier.x, pier.topY - 0.36, pier.z);
    concreteGeos.push(cap);
  } else {
    // Single robust hammerhead pier column + widened concrete pier cap
    const col = new THREE.CylinderGeometry(0.68, 0.85, height, 8);
    col.translate(pier.x, midY, pier.z);
    concreteGeos.push(col);

    const cap = new THREE.BoxGeometry(Math.max(4.4, pier.widthMeters * 0.78), 0.68, 1.45);
    cap.rotateY(pier.headingRad);
    cap.translate(pier.x, pier.topY - 0.34, pier.z);
    concreteGeos.push(cap);
  }
}

/**
 * KE-GEO3: Procedural Canvas 2D forward-pointing amber chevron texture for the
 * lane-centered navigation direction ribbon (zero SVG, crisp directional affordance).
 */
function createNavChevronTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Subtle amber guide rails on the outer margins so lane path reads continuously
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.fillRect(14, 0, w - 28, h);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
  ctx.fillRect(14, 0, 7, h);
  ctx.fillRect(w - 21, 0, 7, h);

  // Two crisp forward-pointing chevrons (^ pointing toward canvas top -> +V forward!)
  for (const tipY of [34, 162]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, tipY);
    ctx.lineTo(w - 26, tipY + 52);
    ctx.lineTo(w - 26, tipY + 84);
    ctx.lineTo(w * 0.5, tipY + 34);
    ctx.lineTo(26, tipY + 84);
    ctx.lineTo(26, tipY + 52);
    ctx.closePath();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.96)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.85)';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * KE-GEO3: Lofts a ribbon directly along pre-elevated 3D lane points (including
 * bridge decks & smooth Bézier intersection fillets) without flat-plane drift.
 */
function createElevatedRibbonGeometry(
  pts: readonly LaneCenteredNavPoint[],
  offsetLeft: number,
  offsetRight: number,
  yLift: number,
  uvScale: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let vDist = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    if (i > 0) vDist += Math.hypot(p.x - prev.x, p.z - prev.z);

    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    tx /= len;
    tz /= len;
    const lx = tz;
    const lz = -tx;

    positions.push(p.x + lx * offsetLeft, p.y + yLift, p.z + lz * offsetLeft);
    positions.push(p.x + lx * offsetRight, p.y + yLift, p.z + lz * offsetRight);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, vDist * uvScale, 1, vDist * uvScale);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

