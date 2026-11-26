import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HarareDrivingSession } from '../../../driving/drivingSession';
import type { CivilianVehicleKind } from '../../../driving/openWorldTraffic';
import type { SimulationSnapshot } from '../../../simulation/engine';
import {
  HARARE_OPEN_WORLD,
  type OpenWorldRoadSegment,
} from '../../../world/harareOpenWorldMap';
import type { MetropolitanDistrictId } from '../../../world/metropolitanHarare';
import {
  CIVILIAN_ASSET_KEYS,
  createCivilianInstancedPool,
  type CivilianAssetKey,
} from '../animation/ambientTraffic3d';
import type { ModelAssetKey } from '../assets/assetRegistry';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import {
  assembleModularKombi3D,
  type AssembledKombi3D,
} from '../vehicles/modularKombiAssembler';

/**
 * Kombi Empire — Open-World Greater Harare 3D Driving Presentation Engine (ADR-013)
 * ----------------------------------------------------------------------------------
 * Renders the full geographically authentic ~6 km × 5 km Greater Harare road network
 * with curved PBR asphalt roads, kerbs, pavements, yellow shoulder lines, white dashed
 * lane dividers, roundabout islands, 3D potholes, spatial chunk-streamed Blender 4.5
 * district buildings, fuel stations, workshops, ZRP checkpoints, traffic robots,
 * 32 sculpted Blender civilian vehicles, dynamic Harare day/night sky & rain, and
 * 4 driving cameras (Chase, Far Chase, Hood, Cockpit) around the player's real HiAce.
 */

export type DrivingCameraMode = 'chase' | 'far_chase' | 'hood' | 'cockpit';

const CAMERA_MODES: readonly DrivingCameraMode[] = ['chase', 'far_chase', 'hood', 'cockpit'];
const CHUNK_SIZE = 280;
const CHUNK_ACTIVE_RADIUS = 620;

interface ChunkPropSpec {
  assetKey: ModelAssetKey;
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

interface WorldChunk {
  key: string;
  cx: number;
  cz: number;
  specs: ChunkPropSpec[];
  group: THREE.Group | null;
}

function deterministicHash(seed: number): number {
  let x = (seed * 374761393 + 668265263) >>> 0;
  x = ((x ^ (x >>> 13)) * 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 0xffffffff;
}

function civilianKindToAssetKey(
  kind: CivilianVehicleKind
): 'civHondaFit' | 'civCorollaSedan' | 'civHiluxBakkie' | 'civIsuzuTruck' {
  switch (kind) {
    case 'civ_honda_fit':
      return 'civHondaFit';
    case 'civ_corolla_sedan':
      return 'civCorollaSedan';
    case 'civ_hilux_bakkie':
      return 'civHiluxBakkie';
    case 'civ_isuzu_truck':
      return 'civIsuzuTruck';
  }
}

export class HarareDrivingScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public cameraMode: DrivingCameraMode = 'chase';

  private readonly assets: LoadedAssetBundle;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly groundMesh: THREE.Mesh;
  private readonly chunks = new Map<string, WorldChunk>();
  private readonly mountedChunkKeys = new Set<string>();
  private readonly chunkRoot = new THREE.Group();

  // Hero player kombi (assembled directly from the real company FleetVehicle!)
  private heroKombi: AssembledKombi3D | null = null;
  private heroVehicleId: string | null = null;
  private readonly heroPivot = new THREE.Group();
  private readonly headlightL: THREE.SpotLight;
  private readonly headlightR: THREE.SpotLight;
  private readonly headlightTargetL = new THREE.Object3D();
  private readonly headlightTargetR = new THREE.Object3D();

  // 8-DC GPU-Instanced Sculpted Blender 4.5 civilian traffic pool (all 32 open-world cars!)
  private readonly trafficRoot = new THREE.Group();
  private readonly trafficPools = new Map<
    CivilianAssetKey,
    { bodyMesh: THREE.InstancedMesh; detailMesh: THREE.InstancedMesh }
  >();
  private readonly trafficDummy = new THREE.Object3D();
  private readonly trafficColorTmp = new THREE.Color();

  // POI glowing ground beacon rings (for rank bays, bus stops, fuel & workshop pads)
  private readonly poiBeacons = new THREE.Group();
  private readonly navBeam: THREE.Mesh;

  // Rain weather streaks
  private readonly rainPoints: THREE.Points;

  // Smooth spring-damped camera state
  private readonly camCurrentPos = new THREE.Vector3();
  private readonly camCurrentLook = new THREE.Vector3();
  private camInitialized = false;
  private indicatorBlinkTimer = 0;

  constructor(
    assets: LoadedAssetBundle,
    envTexture: THREE.Texture | null,
    aspect: number
  ) {
    this.assets = assets;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8FB7DC');
    this.scene.fog = new THREE.Fog('#B9D2E6', 190, 620);
    if (envTexture) {
      this.scene.environment = envTexture;
      this.scene.environmentIntensity = 0.58;
    }

    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.25, 720);

    // Highveld Harare sun + sky hemisphere lighting
    this.hemiLight = new THREE.HemisphereLight('#DCEBFF', '#6F6852', 0.92);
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

    // Large Greater Harare highveld savannah ground + crisp CBD concrete urban base slab
    const groundGeo = new THREE.PlaneGeometry(9600, 9600);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#6F8651', // Sunlit Harare highveld grass/savannah
      roughness: 0.94,
      metalness: 0.0,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = -0.08;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    const cbdTex = assets.textures.rankPlaza.clone();
    cbdTex.needsUpdate = true;
    cbdTex.wrapS = THREE.RepeatWrapping;
    cbdTex.wrapT = THREE.RepeatWrapping;
    cbdTex.repeat.set(64, 54);
    const cbdUrbanPad = new THREE.Mesh(
      new THREE.PlaneGeometry(660, 560),
      new THREE.MeshStandardMaterial({
        color: '#9F9B90',
        map: cbdTex,
        roughness: 0.92,
      })
    );
    cbdUrbanPad.rotation.x = -Math.PI / 2;
    cbdUrbanPad.position.set(15, -0.03, 55);
    cbdUrbanPad.receiveShadow = true;
    this.scene.add(cbdUrbanPad);

    // 1. Build merged high-craft Harare Road Network (asphalt, kerbs, pavements, lane markings, roundabouts, potholes)
    this.buildOpenWorldRoads();

    // 2. Build spatial chunk index of Blender 4.5 Harare architecture, vegetation & POIs
    this.populateWorldChunkSpecs();
    this.scene.add(this.chunkRoot);
    this.scene.add(this.poiBeacons);
    for (const key of CIVILIAN_ASSET_KEYS) {
      const pool = createCivilianInstancedPool(assets, key, 20);
      pool.bodyMesh.count = 0;
      pool.detailMesh.count = 0;
      this.trafficPools.set(key, pool);
      this.trafficRoot.add(pool.bodyMesh, pool.detailMesh);
    }
    this.scene.add(this.trafficRoot);

    // 3. Subtle floating amber GPS destination waypoint beacon (helps navigate Greater Harare!)
    const beamGeo = new THREE.CylinderGeometry(0.65, 2.2, 26, 14, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#E9A13B',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.navBeam = new THREE.Mesh(beamGeo, beamMat);
    this.scene.add(this.navBeam);

    // 4. Hero vehicle pivot + night headlights
    this.scene.add(this.heroPivot);
    this.headlightL = new THREE.SpotLight('#FFF4D2', 0, 75, Math.PI / 4.8, 0.45, 1.3);
    this.headlightR = new THREE.SpotLight('#FFF4D2', 0, 75, Math.PI / 4.8, 0.45, 1.3);
    this.headlightL.position.set(-0.62, 0.85, 2.5);
    this.headlightR.position.set(0.62, 0.85, 2.5);
    this.headlightTargetL.position.set(-0.9, 0.1, 24);
    this.headlightTargetR.position.set(0.9, 0.1, 24);
    this.headlightL.target = this.headlightTargetL;
    this.headlightR.target = this.headlightTargetR;
    this.heroPivot.add(
      this.headlightL,
      this.headlightR,
      this.headlightTargetL,
      this.headlightTargetR
    );

    // 5. Lightweight rain particle field around camera
    this.rainPoints = this.createRainSystem();
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  public setAspect(width: number, height: number): void {
    this.camera.aspect = Math.max(0.5, width / Math.max(1, height));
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
    this.updateActiveChunks(session.physics.x, session.physics.z);
  }

  public update(
    session: HarareDrivingSession,
    snapshot: SimulationSnapshot,
    dtSeconds: number
  ): void {
    const phys = session.physics;
    const vehicle = session.getVehicle();
    if (!this.heroKombi || this.heroVehicleId !== vehicle.id) {
      this.bindSession(session);
    }

    // 1. Sync player's real Toyota HiAce transform + live 4-wheel suspension pitch/roll/bounce
    this.heroPivot.position.set(phys.x, Math.max(0, phys.chassisBounceY), phys.z);
    this.heroPivot.rotation.set(0, phys.headingRad, 0);
    if (this.heroKombi) {
      this.heroKombi.root.rotation.set(phys.chassisPitchRad, 0, phys.chassisRollRad);
      this.heroKombi.setWheelSpin(phys.wheelSpinRad);
      // Hide exterior roof slightly only when inside cockpit if needed; cockpit camera sits cleanly behind windshield!
      this.indicatorBlinkTimer += dtSeconds;
      const blinkOn = Math.floor(this.indicatorBlinkTimer * 3.2) % 2 === 0;
      const isNight = snapshot.clock.minuteOfDay < 360 || snapshot.clock.minuteOfDay > 1090;
      const lightsActive = phys.headlightsOn || isNight;
      this.headlightL.intensity = lightsActive ? 28 : 0;
      this.headlightR.intensity = lightsActive ? 28 : 0;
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

    // 2. Keep sun shadow frustum centered crisply around the player's kombi
    this.sunLight.target.position.set(phys.x, 0, phys.z);
    this.updateSkyAndWeather(snapshot, phys.x, phys.z, dtSeconds);

    // 3. Stream nearby Greater Harare architecture chunks (260m spatial grid)
    this.updateActiveChunks(phys.x, phys.z);

    // 4. Sync 32 sculpted Blender civilian traffic vehicles
    this.syncCivilianTraffic(session);

    // 5. Position live GPS waypoint beam on current route/contract target
    const navTarget = session.getNavigationTarget();
    this.navBeam.position.set(navTarget.x, 13, navTarget.z);
    this.navBeam.rotation.y += dtSeconds * 0.9;

    // 6. Update selected Driving Camera
    this.updateCamera(phys, dtSeconds);
  }

  private updateCamera(
    phys: HarareDrivingSession['physics'],
    dtSeconds: number
  ): void {
    const fx = Math.sin(phys.headingRad);
    const fz = Math.cos(phys.headingRad);
    // Right-hand vector (Zimbabwean RHD driver sits on RIGHT side of cab!)
    const rx = -fz;
    const rz = fx;

    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (this.cameraMode === 'chase') {
      const dist = 8.4 + Math.min(2.2, phys.speedMs * 0.09);
      targetPos.set(phys.x - fx * dist, 3.35 + phys.chassisBounceY * 0.35, phys.z - fz * dist);
      targetLook.set(phys.x + fx * 11, 1.45, phys.z + fz * 11);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56 + Math.min(10, phys.speedKmh * 0.09), Math.min(1, dtSeconds * 5));
    } else if (this.cameraMode === 'far_chase') {
      targetPos.set(phys.x - fx * 13.5, 6.2, phys.z - fz * 13.5);
      targetLook.set(phys.x + fx * 14, 1.2, phys.z + fz * 14);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, Math.min(1, dtSeconds * 5));
    } else if (this.cameraMode === 'hood') {
      targetPos.set(phys.x + fx * 1.45, 1.78 + phys.chassisBounceY, phys.z + fz * 1.45);
      targetLook.set(phys.x + fx * 26, 1.35, phys.z + fz * 26);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 64, Math.min(1, dtSeconds * 6));
    } else {
      // Cockpit (Zimbabwean Right-Hand Drive cab seat with wide windshield sightline)
      targetPos.set(
        phys.x + fx * 1.18 + rx * 0.42,
        1.56 + phys.chassisBounceY * 0.85,
        phys.z + fz * 1.18 + rz * 0.42
      );
      targetLook.set(
        phys.x + fx * 30 + rx * 0.32,
        1.40 + phys.chassisPitchRad * 8,
        phys.z + fz * 30 + rz * 0.32
      );
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 66, Math.min(1, dtSeconds * 6));
    }
    this.camera.updateProjectionMatrix();

    if (!this.camInitialized || this.cameraMode === 'hood' || this.cameraMode === 'cockpit') {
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
    let fogHex = '#BDD4E8';
    let sunIntensity = 2.25;
    let hemiIntensity = 0.92;
    let sunElev = 135;

    if (mins < 345 || mins >= 1140) {
      // Harare night sky with glowing streetlamps & headlights
      skyHex = '#101A2C';
      fogHex = '#152238';
      sunIntensity = 0.38;
      hemiIntensity = 0.44;
      sunElev = 65;
    } else if (mins < 435) {
      // Golden morning sunrise
      skyHex = '#DFB68D';
      fogHex = '#E8C8A5';
      sunIntensity = 1.85;
      hemiIntensity = 0.80;
      sunElev = 72;
    } else if (mins >= 1035) {
      // Terracotta Zimbabwean sunset
      skyHex = '#D48A63';
      fogHex = '#DCA282';
      sunIntensity = 1.65;
      hemiIntensity = 0.72;
      sunElev = 58;
    }

    if (isRaining) {
      skyHex = '#5B6B7C';
      fogHex = '#6C7A8A';
      sunIntensity *= 0.62;
    }

    (this.scene.background as THREE.Color).set(skyHex);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(fogHex);
      this.scene.fog.far = isRaining ? 420 : 620;
    }
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.intensity = hemiIntensity;
    this.sunLight.position.set(px + 95, sunElev, pz - 70);

    // Rain particle drop animation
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
    const counts = new Map<CivilianAssetKey, number>();
    for (const key of CIVILIAN_ASSET_KEYS) counts.set(key, 0);

    for (const agent of session.traffic.agents) {
      const key = civilianKindToAssetKey(agent.kind);
      const pool = this.trafficPools.get(key);
      if (!pool) continue;
      const idx = counts.get(key) ?? 0;
      if (idx >= 20) continue;

      this.trafficDummy.position.set(agent.x, 0.02, agent.z);
      this.trafficDummy.rotation.set(0, agent.headingRad, 0);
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
      pool.bodyMesh.instanceMatrix.needsUpdate = true;
      pool.detailMesh.instanceMatrix.needsUpdate = true;
      if (pool.bodyMesh.instanceColor) pool.bodyMesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Builds the ENTIRE Greater Harare Road Network into just 6 merged GPU meshes
   * (Asphalt, Concrete Sidewalks/Kerbs, Yellow Shoulder Lines, White Dashed Centerlines,
   * Roundabout Planter Islands, and 3D Harare Potholes) — ultra-high visual fidelity
   * for ONLY ~6 WebGL draw calls across 6,000 meters of city!
   */
  private buildOpenWorldRoads(): void {
    const asphaltGeos: THREE.BufferGeometry[] = [];
    const sidewalkGeos: THREE.BufferGeometry[] = [];
    const yellowLineGeos: THREE.BufferGeometry[] = [];
    const whiteDashGeos: THREE.BufferGeometry[] = [];
    const islandGeos: THREE.BufferGeometry[] = [];
    const potholeGeos: THREE.BufferGeometry[] = [];

    for (const seg of HARARE_OPEN_WORLD.segments) {
      const halfW = seg.widthMeters * 0.5;
      asphaltGeos.push(createRibbonGeometry(seg.points, -halfW, halfW, 0.02, 0.12));

      // Raised pedestrian pavements & concrete kerbs along CBD & arterial corridors
      const swWidth = seg.roadClass === 'cbd_avenue' ? 3.2 : seg.roadClass === 'arterial' ? 2.1 : 1.3;
      sidewalkGeos.push(createRibbonGeometry(seg.points, -halfW - swWidth, -halfW - 0.05, 0.12, 0.25));
      sidewalkGeos.push(createRibbonGeometry(seg.points, halfW + 0.05, halfW + swWidth, 0.12, 0.25));

      // Crisp Zimbabwean yellow shoulder lines on both carriageway edges
      yellowLineGeos.push(createRibbonGeometry(seg.points, -halfW + 0.26, -halfW + 0.44, 0.045, 1));
      yellowLineGeos.push(createRibbonGeometry(seg.points, halfW - 0.44, halfW - 0.26, 0.045, 1));

      // White dashed centerline separating left-hand & oncoming lanes
      for (let i = 0; i < seg.points.length - 1; i += 1) {
        const a = seg.points[i];
        const b = seg.points[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const dashCycle = 9.0;
        const count = Math.max(1, Math.floor(segLen / dashCycle));
        for (let k = 0; k < count; k += 1) {
          const t0 = (k * dashCycle + 1.0) / segLen;
          const t1 = Math.min(1, (k * dashCycle + 5.0) / segLen);
          if (t0 >= 0.95) continue;
          const p0 = { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 };
          const p1 = { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 };
          whiteDashGeos.push(createRibbonGeometry([p0, p1], -0.09, 0.09, 0.048, 1));
        }
      }
    }

    // Intersection asphalt discs & Zimbabwean roundabouts
    for (const node of HARARE_OPEN_WORLD.nodes) {
      const r = node.isRoundabout ? (node.roundaboutRadius ?? 14) + 7.5 : 8.2;
      const disc = new THREE.CylinderGeometry(r, r, 0.06, 20);
      disc.translate(node.x, 0.0, node.z);
      asphaltGeos.push(disc);

      if (node.isRoundabout) {
        const innerR = (node.roundaboutRadius ?? 14) - 4.5;
        const kerb = new THREE.CylinderGeometry(innerR, innerR + 0.45, 0.36, 20);
        kerb.translate(node.x, 0.18, node.z);
        islandGeos.push(kerb);
      }
    }

    // 3D Harare Pothole patches along worn roads
    for (const p of HARARE_OPEN_WORLD.potholes) {
      const hole = new THREE.CylinderGeometry(p.radius * 0.72, p.radius, 0.04, 10);
      hole.translate(p.x, 0.038, p.z);
      potholeGeos.push(hole);
    }

    const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material, receiveShadow = true) => {
      if (geos.length === 0) return;
      const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g));
      // Strip inconsistent attributes if any
      for (const g of normalized) {
        if (!g.getAttribute('uv')) {
          const count = g.getAttribute('position').count;
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
        }
      }
      const merged = mergeGeometries(normalized, false);
      for (const g of normalized) g.dispose();
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = receiveShadow;
      this.scene.add(mesh);
    };

    const asphaltTex = this.assets.textures.asphalt.clone();
    asphaltTex.needsUpdate = true;
    asphaltTex.wrapS = THREE.RepeatWrapping;
    asphaltTex.wrapT = THREE.RepeatWrapping;
    addMerged(
      asphaltGeos,
      new THREE.MeshStandardMaterial({
        color: '#464B52',
        map: asphaltTex,
        roughness: 0.88,
        metalness: 0.04,
      })
    );

    const paverTex = this.assets.textures.sidewalk.clone();
    paverTex.needsUpdate = true;
    paverTex.wrapS = THREE.RepeatWrapping;
    paverTex.wrapT = THREE.RepeatWrapping;
    addMerged(
      sidewalkGeos,
      new THREE.MeshStandardMaterial({
        color: '#B6AEA0',
        map: paverTex,
        roughness: 0.90,
      })
    );

    addMerged(
      yellowLineGeos,
      new THREE.MeshStandardMaterial({ color: '#E8A832', roughness: 0.55 }),
      false
    );
    addMerged(
      whiteDashGeos,
      new THREE.MeshStandardMaterial({ color: '#EAE7DE', roughness: 0.52 }),
      false
    );
    addMerged(
      islandGeos,
      new THREE.MeshStandardMaterial({ color: '#5D7D48', roughness: 0.88 }),
      true
    );
    addMerged(
      potholeGeos,
      new THREE.MeshStandardMaterial({ color: '#24272B', roughness: 0.98 }),
      false
    );

    // Subtle ground highlight rings at every active Harare Rank, Stop, Fuel & Workshop POI
    for (const poi of HARARE_OPEN_WORLD.pois) {
      if (poi.kind === 'zrp_checkpoint') continue;
      const ringColor =
        poi.kind === 'fuel_station'
          ? '#22C55E'
          : poi.kind === 'workshop'
            ? '#3B82F6'
            : '#E9A13B';
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.6, 5.5, 24),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(poi.x, 0.08, poi.z);
      this.poiBeacons.add(ring);
    }
  }

  /**
   * Populates every 280m × 280m spatial chunk with district-authentic Blender 4.5
   * architecture, jacaranda/acacia avenues, traffic robots, fuel stations, workshops,
   * commuter shelters, and ZRP checkpoints — ZERO primitive box buildings!
   */
  private populateWorldChunkSpecs(): void {
    const addProp = (assetKey: ModelAssetKey, x: number, z: number, rotY: number, scale = 1.0) => {
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const key = `${cx},${cz}`;
      let chunk = this.chunks.get(key);
      if (!chunk) {
        chunk = { key, cx, cz, specs: [], group: null };
        this.chunks.set(key, chunk);
      }
      chunk.specs.push({ assetKey, x, z, rotY, scale });
    };

    // 1. Place explicit Blender POI hero structures (Ranks, Fuel Stations, Workshops, Bus Stops, ZRP Checkpoints)
    for (const poi of HARARE_OPEN_WORLD.pois) {
      if (poi.kind === 'rank_bay') {
        addProp('harareCentralRank', poi.x, poi.z, poi.headingRad, 1.0);
      } else if (poi.kind === 'fuel_station') {
        addProp('bldgFuelStation', poi.x, poi.z, poi.headingRad, 1.0);
      } else if (poi.kind === 'workshop') {
        addProp('structWorkshop', poi.x, poi.z, poi.headingRad, 1.25);
      } else if (poi.kind === 'bus_stop') {
        addProp('propBusStopShelter', poi.x, poi.z, poi.headingRad, 1.15);
      } else if (poi.kind === 'zrp_checkpoint') {
        addProp('propZrpCheckpoint', poi.x, poi.z, poi.headingRad, 1.0);
      }
    }

    // 2. Place Zimbabwean black-and-white striped Traffic Signal Robots at signalized intersections
    for (const node of HARARE_OPEN_WORLD.nodes) {
      if (node.hasTrafficRobot) {
        addProp('propTrafficLight', node.x - 8.2, node.z - 8.2, 0, 1.0);
        addProp('propTrafficLight', node.x + 8.2, node.z + 8.2, Math.PI, 1.0);
      }
      if (node.isRoundabout) {
        addProp('propJacarandaTree', node.x, node.z, 0, 1.35);
      }
    }

    // 3. Populate roadside buildings, streetlamps & Zimbabwean trees along every Harare road segment
    let seed = 101;
    for (const seg of HARARE_OPEN_WORLD.segments) {
      const buildingSpacing =
        seg.districtId === 'cbd'
          ? 34
          : seg.roadClass === 'highway'
            ? 85
            : 46;
      const distFromRoad =
        seg.widthMeters * 0.5 +
        (seg.districtId === 'cbd' ? 14.5 : seg.districtId === 'southerton' ? 17.5 : 15.5);

      let accum = 24;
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

        while (accum < len - 18) {
          const px = a.x + tx * accum;
          const pz = a.z + tz * accum;

          for (const side of [-1, 1] as const) {
            seed += 1;
            const r = deterministicHash(seed);
            const bx = px + tz * side * distFromRoad;
            const bz = pz - tx * side * distFromRoad;

            // Keep clear of intersections & POIs so buildings NEVER clip into roads or fuel stations
            if (this.isTooCloseToRoadOrPoi(bx, bz, seg)) continue;

            const assetKey = pickDistrictBuildingAsset(seg.districtId, r);
            const faceRoadRot = heading + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
            addProp(assetKey, bx, bz, faceRoadRot, 1.0);

            // Avenue Jacaranda / Acacia trees & streetlights between buildings
            if (r > 0.35) {
              const treeDist = seg.widthMeters * 0.5 + 4.4;
              const treeKey: ModelAssetKey =
                seg.districtId === 'avondale' ||
                seg.districtId === 'mount_pleasant' ||
                seg.districtId === 'borrowdale' ||
                seg.districtId === 'cbd'
                  ? 'propJacarandaTree'
                  : 'propAcaciaTree';
              addProp(
                treeKey,
                px + tz * side * treeDist + tx * 9,
                pz - tx * side * treeDist + tz * 9,
                r * Math.PI * 2,
                1.05 + r * 0.35
              );
            }
            if (seg.roadClass !== 'highway' || r > 0.6) {
              const lampDist = seg.widthMeters * 0.5 + 2.4;
              addProp(
                'propStreetLamp',
                px + tz * side * lampDist - tx * 6,
                pz - tx * side * lampDist - tz * 6,
                faceRoadRot,
                1.15
              );
            }
          }
          accum += buildingSpacing;
        }
        accum -= len;
      }
    }
  }

  private isTooCloseToRoadOrPoi(
    x: number,
    z: number,
    ignoreSeg: OpenWorldRoadSegment
  ): boolean {
    for (const node of HARARE_OPEN_WORLD.nodes) {
      const minD = node.isRoundabout ? 34 : 22;
      if (Math.hypot(x - node.x, z - node.z) < minD) return true;
    }
    for (const poi of HARARE_OPEN_WORLD.pois) {
      if (Math.hypot(x - poi.x, z - poi.z) < 26) return true;
    }
    for (const seg of HARARE_OPEN_WORLD.segments) {
      if (seg.id === ignoreSeg.id) continue;
      for (let i = 0; i < seg.points.length; i += 2) {
        const pt = seg.points[i];
        if (Math.hypot(x - pt.x, z - pt.z) < seg.widthMeters * 0.5 + 10) return true;
      }
    }
    return false;
  }

  private updateActiveChunks(px: number, pz: number): void {
    const centerCx = Math.floor(px / CHUNK_SIZE);
    const centerCz = Math.floor(pz / CHUNK_SIZE);
    const cellRadius = Math.ceil(CHUNK_ACTIVE_RADIUS / CHUNK_SIZE);
    const neededKeys = new Set<string>();

    for (let dx = -cellRadius; dx <= cellRadius; dx += 1) {
      for (let dz = -cellRadius; dz <= cellRadius; dz += 1) {
        const key = `${centerCx + dx},${centerCz + dz}`;
        const chunk = this.chunks.get(key);
        if (!chunk) continue;
        const chunkCenterX = (chunk.cx + 0.5) * CHUNK_SIZE;
        const chunkCenterZ = (chunk.cz + 0.5) * CHUNK_SIZE;
        if (Math.hypot(chunkCenterX - px, chunkCenterZ - pz) <= CHUNK_ACTIVE_RADIUS + CHUNK_SIZE * 0.6) {
          neededKeys.add(key);
          if (!this.mountedChunkKeys.has(key)) {
            this.mountChunk(chunk);
          }
        }
      }
    }

    for (const mountedKey of Array.from(this.mountedChunkKeys)) {
      if (!neededKeys.has(mountedKey)) {
        const chunk = this.chunks.get(mountedKey);
        if (chunk?.group) {
          this.chunkRoot.remove(chunk.group);
          chunk.group = null;
        }
        this.mountedChunkKeys.delete(mountedKey);
      }
    }
  }

  private mountChunk(chunk: WorldChunk): void {
    const group = new THREE.Group();
    group.name = `HarareChunk_${chunk.key}`;
    for (const spec of chunk.specs) {
      const gltf = this.assets.models[spec.assetKey];
      if (!gltf) continue;
      const obj = gltf.scene.clone(true);
      obj.position.set(spec.x, 0, spec.z);
      obj.rotation.set(0, spec.rotY, 0);
      if (spec.scale !== 1) obj.scale.setScalar(spec.scale);
      // Disable heavy shadow casting on distant chunk clutter for steady 60 FPS
      obj.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.castShadow = false;
          c.receiveShadow = true;
        }
      });
      group.add(obj);
    }
    chunk.group = group;
    this.chunkRoot.add(group);
    this.mountedChunkKeys.add(chunk.key);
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

  public dispose(): void {
    if (this.heroKombi) {
      this.heroKombi.dispose();
      this.heroKombi = null;
    }
    this.groundMesh.geometry.dispose();
    (this.groundMesh.material as THREE.Material).dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
  }
}

function pickDistrictBuildingAsset(
  districtId: MetropolitanDistrictId,
  r: number
): ModelAssetKey {
  switch (districtId) {
    case 'cbd':
      if (r < 0.36) return 'bldgCbdTower';
      if (r < 0.68) return 'bldgZambeziHouse';
      if (r < 0.86) return 'bldgChinhoyiHardware';
      return 'bldgSunriseBakery';
    case 'southerton':
      if (r < 0.65) return 'bldgSouthertonWarehouse';
      if (r < 0.88) return 'bldgChinhoyiHardware';
      return 'structWorkshop';
    case 'avondale':
    case 'mount_pleasant':
    case 'borrowdale':
    case 'westgate':
      if (r < 0.64) return 'bldgSuburbanVilla';
      if (r < 0.86) return 'bldgSunriseBakery';
      return 'bldgZambeziHouse';
    case 'mbare':
      if (r < 0.55) return 'bldgHighDensityHouse';
      if (r < 0.78) return 'bldgChinhoyiHardware';
      if (r < 0.90) return 'bldgSunriseBakery';
      return 'propMarketStall';
    default:
      // Highfield, Glen View, Budiriro, Warren Park, Kuwadzana, Dzivarasekwa, Mabvuku, Tafara, Chitungwiza
      if (r < 0.74) return 'bldgHighDensityHouse';
      if (r < 0.90) return 'bldgSunriseBakery';
      return 'bldgChinhoyiHardware';
  }
}

/**
 * Generates a continuous flat road/pavement ribbon geometry lofted cleanly along a polyline.
 */
function createRibbonGeometry(
  pts: readonly { x: number; z: number }[],
  offsetLeft: number,
  offsetRight: number,
  y: number,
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
    // Left normal in Three.js (+X East, +Z South) is (tz, -tx)
    const lx = tz;
    const lz = -tx;

    positions.push(p.x + lx * offsetLeft, y, p.z + lz * offsetLeft);
    positions.push(p.x + lx * offsetRight, y, p.z + lz * offsetRight);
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
