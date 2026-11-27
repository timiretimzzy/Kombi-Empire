import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { SimulationSnapshot } from '../../../simulation/engine';
import type { HarareMapData } from '../../../simulation/harareMap';
import type { FleetVehicle } from '../../../vehicles/types';
import { AmbientTraffic3D } from '../animation/ambientTraffic3d';
import { PedestrianSystem3D } from '../animation/pedestrianSystem3d';
import { IsoOrthoCameraController } from '../camera/isoOrthoCamera';
import { gridToWorld3D } from '../coords';
import {
  ConstructionRenderer3D,
  type BuildPreviewState3D,
} from '../environment/constructionRenderer3d';
import { buildHarareGround3D } from '../environment/groundBuilder';
import { buildHarareSliceEnvironment } from '../environment/harareSliceBuilder';
import { HarareLightingRig } from '../lighting/harareLighting';
import { ThreeAssetLoader, type LoadedAssetBundle } from '../loaders/assetLoader';
import {
  RaycastSelector3D,
  type SelectionState3D,
} from '../selection/raycastSelector';
import { RouteOverlay3D } from '../selection/routeOverlay3d';
import {
  getGraphicsQualityConfig,
  loadGraphicsQualityPreset,
  type GraphicsQualityPreset,
} from '../../graphicsQuality';
import {
  assembleModularKombi3D,
  computeKombiConfigSignature,
  type AssembledKombi3D,
} from '../vehicles/modularKombiAssembler';

interface CityKombiInstance {
  id: string;
  assembled: AssembledKombi3D;
  currentYaw: number;
  wheelSpinAngle: number;
}

/**
 * Top-level Three.js WebGL 3D Presentation Engine for Kombi Empire (KE-D1).
 * Strictly decoupled from simulation logic: consumes immutable SimulationSnapshot
 * each frame and dynamically syncs modular vehicles, Central Rank levels (L1-L3),
 * constructed world structures, 3D placement ghosts, and 1-DC animated commuters.
 */
export class HarareThreeScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly cameraController: IsoOrthoCameraController;

  private readonly canvas: HTMLCanvasElement;
  private readonly assetLoader = new ThreeAssetLoader();
  private readonly lighting: HarareLightingRig;
  private readonly selector: RaycastSelector3D;
  private readonly routeOverlay: RouteOverlay3D;
  private readonly envRT: THREE.WebGLRenderTarget;

  private assets: LoadedAssetBundle | null = null;
  private pedestrians3d: PedestrianSystem3D | null = null;
  private ambientTraffic3d: AmbientTraffic3D | null = null;
  private construction3d: ConstructionRenderer3D | null = null;
  private readonly kombis = new Map<string, CityKombiInstance>();
  private pickables: THREE.Object3D[] = [];
  private isReady = false;
  private shadowUpdateAccum = 0;
  private lastFrameRanShadowPass = false;
  private lastSteadyDrawCalls = 0;
  private lastShadowPassDrawCalls = 0;
  private graphicsQuality: GraphicsQualityPreset = loadGraphicsQualityPreset();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gfx = getGraphicsQualityConfig(this.graphicsQuality);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfx.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = gfx.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = gfx.shadowsEnabled;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#273D5C');

    // Subtle PMREM environment reflections so automotive clearcoat paint, chrome grilles & glass gleam in Harare sun
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.52;
    roomEnv.dispose();
    pmrem.dispose();

    this.cameraController = new IsoOrthoCameraController(
      window.innerWidth,
      window.innerHeight
    );
    this.lighting = new HarareLightingRig(this.scene);
    this.selector = new RaycastSelector3D(this.scene);
    this.routeOverlay = new RouteOverlay3D(this.scene);
  }

  public setRouteOverlayEnabled(enabled: boolean): void {
    this.routeOverlay.setEnabled(enabled);
  }

  public isRouteOverlayEnabled(): boolean {
    return this.routeOverlay.isEnabled();
  }

  public getReadyState(): boolean {
    return this.isReady;
  }

  public getAssets(): LoadedAssetBundle | null {
    return this.assets;
  }

  public getEnvTexture(): THREE.Texture {
    return this.envRT.texture;
  }

  public async initialize(
    map: HarareMapData,
    initialSnapshot: SimulationSnapshot
  ): Promise<void> {
    this.assets = await this.assetLoader.loadAllGateAAssets();

    // 1. Build instanced 3D Harare ground, roads, kerbs, zebra crossings & speed humps
    buildHarareGround3D(this.scene, map, this.assets);

    // 2. Build batched Harare commercial architecture, stalls, refined jacarandas, lamps & signs
    buildHarareSliceEnvironment(this.scene, this.assets, this.lighting);

    // 3. Dynamic Central Rank (L1/L2/L3), placed structures & 3D construction placement ghost
    this.construction3d = new ConstructionRenderer3D(this.scene, this.assets);
    this.construction3d.sync(
      initialSnapshot.rank.level,
      initialSnapshot.placedStructures
    );

    // 4. Instantiate modular 3D HiAce Kombi fleet (distinct bodies + wheels + roof + bumper + PBR)
    for (const vehicle of initialSnapshot.fleet) {
      this.spawnKombiInstance(vehicle);
    }
    this.rebuildPickables();

    // 5. Instantiate 1-draw-call skeletal-animated 3D pedestrians & rank commuter queues
    this.pedestrians3d = new PedestrianSystem3D(
      this.scene,
      this.assets.models.charCommuterRigged
    );
    this.pedestrians3d.initFromSnapshot(
      initialSnapshot.pedestrians,
      initialSnapshot.rank
    );

    // 6. Instantiate Living Harare Blender-sculpted civilian traffic (ADR-013, zero boxes)
    this.ambientTraffic3d = new AmbientTraffic3D(this.scene, this.assets);

    this.isReady = true;
  }

  private spawnKombiInstance(vehicle: FleetVehicle): void {
    if (!this.assets) return;
    const assembled = assembleModularKombi3D(this.assets, vehicle, {
      selectableId: vehicle.id,
    });

    const pos = gridToWorld3D(vehicle.position.x, vehicle.position.y, 0.02);
    assembled.root.position.copy(pos);
    const initialYaw = headingAngleToThreeYaw(vehicle.headingAngleRad);
    assembled.root.rotation.y = initialYaw;

    this.scene.add(assembled.root);
    this.kombis.set(vehicle.id, {
      id: vehicle.id,
      assembled,
      currentYaw: initialYaw,
      wheelSpinAngle: 0,
    });
  }

  private syncFleetInstances(fleet: readonly FleetVehicle[]): boolean {
    let changed = false;
    const activeIds = new Set<string>();

    for (const vehicle of fleet) {
      activeIds.add(vehicle.id);
      const existing = this.kombis.get(vehicle.id);
      const desiredSig = computeKombiConfigSignature(vehicle);

      if (!existing) {
        this.spawnKombiInstance(vehicle);
        changed = true;
      } else if (existing.assembled.configSignature !== desiredSig) {
        // Live-rebuild vehicle mesh when player installs wheels, roof rack, bumper, paint, tint, etc.!
        const prevYaw = existing.currentYaw;
        const prevSpin = existing.wheelSpinAngle;
        this.scene.remove(existing.assembled.root);
        existing.assembled.dispose();
        this.kombis.delete(vehicle.id);

        this.spawnKombiInstance(vehicle);
        const rebuilt = this.kombis.get(vehicle.id);
        if (rebuilt) {
          rebuilt.currentYaw = prevYaw;
          rebuilt.wheelSpinAngle = prevSpin;
          rebuilt.assembled.root.rotation.y = prevYaw;
          rebuilt.assembled.setWheelSpin(prevSpin);
        }
        changed = true;
      }
    }

    // Remove sold vehicles
    for (const [id, inst] of this.kombis.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(inst.assembled.root);
        inst.assembled.dispose();
        this.kombis.delete(id);
        changed = true;
      }
    }

    return changed;
  }

  private rebuildPickables(): void {
    this.pickables = [];
    for (const k of this.kombis.values()) {
      this.pickables.push(k.assembled.root);
    }
  }

  public getGraphicsQuality(): GraphicsQualityPreset {
    return this.graphicsQuality;
  }

  public applyGraphicsQuality(preset: GraphicsQualityPreset): void {
    this.graphicsQuality = preset;
    const gfx = getGraphicsQualityConfig(preset);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfx.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = gfx.shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = gfx.shadowsEnabled;
  }

  public resize(width: number, height: number): void {
    const gfx = getGraphicsQualityConfig(this.graphicsQuality);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfx.maxPixelRatio));
    this.renderer.setSize(width, height, false);
    this.cameraController.setViewport(width, height);
  }

  public pickAt(clientX: number, clientY: number): SelectionState3D {
    if (!this.isReady) return { kind: null, id: null };
    const rect = this.canvas.getBoundingClientRect();
    return this.selector.pick(
      clientX,
      clientY,
      rect,
      this.cameraController.camera,
      this.pickables,
      (ray) => this.construction3d?.pickRay(ray) ?? null
    );
  }

  public pickGroundTileAt(
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null {
    if (!this.isReady) return null;
    const rect = this.canvas.getBoundingClientRect();
    return this.selector.pickGroundTile(
      clientX,
      clientY,
      rect,
      this.cameraController.camera
    );
  }

  public updateBuildPreview(preview: BuildPreviewState3D | null): void {
    this.construction3d?.updateGhost(preview);
  }

  public getKombiWorldPosition(vehicleId: string): THREE.Vector3 | null {
    return this.kombis.get(vehicleId)?.assembled.root.position.clone() ?? null;
  }

  public getStructureWorldPosition(structureId: string): THREE.Vector3 | null {
    return this.construction3d?.getStructureWorldPosition(structureId) ?? null;
  }

  public renderFrame(
    snapshot: SimulationSnapshot,
    selection: SelectionState3D,
    dtSeconds: number,
    elapsedSeconds: number
  ): void {
    if (!this.isReady) return;

    // 1. Update Harare dynamic time-of-day lighting
    this.lighting.updateFromTime(
      this.scene,
      snapshot.clock.minuteOfDay,
      snapshot.daylightFactor
    );

    // 2. Sync dynamic fleet (new purchases, sales, live 3D customization upgrades) & world construction/rank level
    const fleetChanged = this.syncFleetInstances(snapshot.fleet);
    const worldChanged =
      this.construction3d?.sync(snapshot.rank.level, snapshot.placedStructures) ?? false;
    if (fleetChanged || worldChanged) {
      this.rebuildPickables();
      this.renderer.shadowMap.needsUpdate = true;
    }

    // 3. Sync 3D HiAce Kombi positions, headings, spinning 3D wheels & KE-D10 off-screen visibility culling
    const nightBoost = snapshot.daylightFactor < 0.78 ? 2.4 : 0.65;
    const MAX_VISIBLE_LOCAL_3D_KOMBIS = 5;
    let visibleLocal3dCount = 0;

    for (const vehicle of snapshot.fleet) {
      const inst = this.kombis.get(vehicle.id);
      if (!inst) continue;

      const isOffscreen = vehicle.metropolitan?.simTier === 'offscreen_corridor';
      const isSelected = selection.kind === 'vehicle' && selection.id === vehicle.id;
      const shouldRender3d =
        !isOffscreen && (isSelected || visibleLocal3dCount < MAX_VISIBLE_LOCAL_3D_KOMBIS);

      inst.assembled.root.visible = shouldRender3d;
      if (!shouldRender3d) continue;
      visibleLocal3dCount += 1;

      const moving = vehicle.status === 'in_transit' && !snapshot.clock.paused;
      const bounceY = moving
        ? Math.abs(Math.sin(elapsedSeconds * 11 + vehicle.odometerKm)) * 0.028
        : 0;
      const worldPos = gridToWorld3D(vehicle.position.x, vehicle.position.y, 0.02 + bounceY);
      inst.assembled.root.position.copy(worldPos);

      const targetYaw = headingAngleToThreeYaw(vehicle.headingAngleRad);
      inst.currentYaw = lerpAngle(inst.currentYaw, targetYaw, 0.22);
      inst.assembled.root.rotation.y = inst.currentYaw;

      if (moving) {
        inst.wheelSpinAngle += dtSeconds * 8.5 * Math.min(2.5, snapshot.clock.speed);
        inst.assembled.setWheelSpin(inst.wheelSpinAngle);
      }

      for (const m of inst.assembled.headlightMats) {
        m.emissiveIntensity = nightBoost;
      }
      for (const m of inst.assembled.taillightMats) {
        m.emissiveIntensity = vehicle.status === 'boarding' ? 2.1 : 0.75;
      }
    }

    // 4. Update skeletal-animated 3D pedestrians & KE-D14 2-DC ambient Harare civilian traffic
    this.pedestrians3d?.update(snapshot, dtSeconds);
    this.ambientTraffic3d?.update(snapshot, dtSeconds);

    // 5. Update 3D selection ring & toggleable KE-D2 bidirectional route corridor overlay
    const selectedVehicle =
      selection.kind === 'vehicle' && selection.id
        ? snapshot.fleet.find((v) => v.id === selection.id)
        : undefined;
    const selectedVehiclePos = selectedVehicle
      ? this.kombis.get(selectedVehicle.id)?.assembled.root.position ?? null
      : null;
    const selectedRoute =
      selection.kind === 'route' && selection.id
        ? snapshot.routes.find((r) => r.id === selection.id) ?? null
        : selectedVehicle
          ? snapshot.routes.find((r) => r.id === selectedVehicle.assignedRouteId) ?? null
          : null;
    const selectedStructurePos =
      selection.kind === 'structure' && selection.id
        ? this.construction3d?.getStructureWorldPosition(selection.id) ?? null
        : null;
    const selectedStructureScale =
      selection.kind === 'structure' && selection.id
        ? this.construction3d?.getStructureFootprintRadius(selection.id) ?? 1.2
        : 1.2;

    this.selector.updateVisuals(
      selection,
      selectedVehiclePos,
      gridToWorld3D(snapshot.rank.centerTile.x, snapshot.rank.centerTile.y, 0.25),
      selectedStructurePos,
      selectedStructureScale,
      null,
      selectedVehicle?.customization.stripeColor ?? '#E9A13B',
      elapsedSeconds
    );
    this.routeOverlay.update(selectedRoute, snapshot.roadGraph, elapsedSeconds);

    // 6. Throttled shadow-map refresh (~2.5 Hz while driving; on-demand when paused/changed)
    this.shadowUpdateAccum += dtSeconds;
    if (this.shadowUpdateAccum >= 0.42 && !snapshot.clock.paused) {
      this.shadowUpdateAccum = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }

    const shadowPassWillRun =
      this.renderer.shadowMap.enabled && this.renderer.shadowMap.needsUpdate;
    this.cameraController.update(dtSeconds);
    this.renderer.render(this.scene, this.cameraController.camera);

    this.lastFrameRanShadowPass = shadowPassWillRun;
    const frameCalls = this.renderer.info.render.calls;
    if (shadowPassWillRun) {
      this.lastShadowPassDrawCalls = frameCalls;
    } else {
      this.lastSteadyDrawCalls = frameCalls;
    }
  }

  public getFrameCallStats(): {
    steadyDrawCalls: number;
    shadowPassDrawCalls: number;
    lastFrameRanShadowPass: boolean;
  } {
    return {
      steadyDrawCalls: this.lastSteadyDrawCalls || this.renderer.info.render.calls,
      shadowPassDrawCalls: this.lastShadowPassDrawCalls,
      lastFrameRanShadowPass: this.lastFrameRanShadowPass,
    };
  }

  public getRenderDiagnostics(): {
    drawCalls: number;
    steadyDrawCalls: number;
    shadowPassDrawCalls: number;
    lastFrameRanShadowPass: boolean;
    triangles: number;
    geometries: number;
    textures: number;
    totalVisibleMeshes: number;
    totalShadowCasters: number;
    groups: { name: string; visibleMeshes: number; shadowCasters: number }[];
  } {
    const groups: { name: string; visibleMeshes: number; shadowCasters: number }[] = [];
    let totalVisibleMeshes = 0;
    let totalShadowCasters = 0;

    for (const top of this.scene.children) {
      let visibleMeshes = 0;
      let shadowCasters = 0;
      const walk = (obj: THREE.Object3D, parentVisible: boolean) => {
        const vis = parentVisible && obj.visible;
        if (!vis) return;
        if (obj instanceof THREE.Mesh) {
          visibleMeshes += 1;
          if (obj.castShadow) shadowCasters += 1;
        }
        for (const c of obj.children) walk(c, vis);
      };
      walk(top, true);
      if (visibleMeshes > 0) {
        groups.push({
          name: top.name || top.type,
          visibleMeshes,
          shadowCasters,
        });
        totalVisibleMeshes += visibleMeshes;
        totalShadowCasters += shadowCasters;
      }
    }

    return {
      drawCalls: this.renderer.info.render.calls,
      steadyDrawCalls: this.lastSteadyDrawCalls || this.renderer.info.render.calls,
      shadowPassDrawCalls: this.lastShadowPassDrawCalls,
      lastFrameRanShadowPass: this.lastFrameRanShadowPass,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      totalVisibleMeshes,
      totalShadowCasters,
      groups,
    };
  }

  public dispose(): void {
    this.pedestrians3d?.dispose();
    this.construction3d?.dispose();
    this.selector.dispose();
    this.routeOverlay.dispose();
    for (const k of this.kombis.values()) {
      k.assembled.dispose();
    }
    this.kombis.clear();
    this.assetLoader.dispose();
    this.envRT.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
  }
}

function headingAngleToThreeYaw(headingAngleRad: number): number {
  const dx = Math.cos(headingAngleRad);
  const dz = Math.sin(headingAngleRad);
  return Math.atan2(dx, dz);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
