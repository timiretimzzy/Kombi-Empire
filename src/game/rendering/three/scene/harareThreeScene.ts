import * as THREE from 'three';
import type { SimulationSnapshot } from '../../../simulation/engine';
import type { HarareMapData } from '../../../simulation/harareMap';
import type { FleetVehicle } from '../../../vehicles/types';
import { PedestrianSystem3D } from '../animation/pedestrianSystem3d';
import { IsoOrthoCameraController } from '../camera/isoOrthoCamera';
import { gridToWorld3D } from '../coords';
import { buildHarareGround3D } from '../environment/groundBuilder';
import { buildHarareSliceEnvironment } from '../environment/harareSliceBuilder';
import { HarareLightingRig } from '../lighting/harareLighting';
import { ThreeAssetLoader, type LoadedAssetBundle } from '../loaders/assetLoader';
import {
  RaycastSelector3D,
  type SelectionState3D,
} from '../selection/raycastSelector';

interface KombiMeshInstance {
  id: string;
  root: THREE.Object3D;
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  wheels: THREE.Object3D[];
  currentYaw: number;
}

/**
 * Top-level Three.js WebGL 3D Presentation Engine for Kombi Empire (KE-D0-VR).
 * Strictly decoupled from simulation logic: consumes immutable SimulationSnapshot
 * each frame and never mutates business state.
 */
export class HarareThreeScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly cameraController: IsoOrthoCameraController;

  private readonly canvas: HTMLCanvasElement;
  private readonly assetLoader = new ThreeAssetLoader();
  private readonly lighting: HarareLightingRig;
  private readonly selector: RaycastSelector3D;

  private assets: LoadedAssetBundle | null = null;
  private pedestrians3d: PedestrianSystem3D | null = null;
  private rankHitRoot: THREE.Object3D | null = null;
  private readonly kombis = new Map<string, KombiMeshInstance>();
  private pickables: THREE.Object3D[] = [];
  private isReady = false;
  private shadowUpdateAccum = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#273D5C');

    this.cameraController = new IsoOrthoCameraController(
      window.innerWidth,
      window.innerHeight
    );
    this.lighting = new HarareLightingRig(this.scene);
    this.selector = new RaycastSelector3D(this.scene);
  }

  public getReadyState(): boolean {
    return this.isReady;
  }

  public async initialize(
    map: HarareMapData,
    initialSnapshot: SimulationSnapshot
  ): Promise<void> {
    this.assets = await this.assetLoader.loadAllGateAAssets();

    // 1. Build textured 3D Harare ground, roads, kerbs, zebra crossings & speed humps
    buildHarareGround3D(this.scene, map, this.assets);

    // 2. Build Harare Central Rank, 3 hero commercial buildings, stalls, trees, lamps & signs
    const envRefs = buildHarareSliceEnvironment(
      this.scene,
      this.assets,
      this.lighting
    );
    this.rankHitRoot = envRefs.rankHitRoot;

    // 3. Instantiate material-driven 3D HiAce Kombi fleet from kombi_hiace.glb
    for (const vehicle of initialSnapshot.fleet) {
      this.spawnKombiInstance(vehicle);
    }
    this.rebuildPickables();

    // 4. Instantiate skeletal-animated 3D pedestrians & rank commuter queues
    this.pedestrians3d = new PedestrianSystem3D(
      this.scene,
      this.assets.models.charCommuterRigged
    );
    this.pedestrians3d.initFromSnapshot(
      initialSnapshot.pedestrians,
      initialSnapshot.rank
    );

    this.isReady = true;
  }

  private spawnKombiInstance(vehicle: FleetVehicle): void {
    if (!this.assets) return;
    const root = this.assets.models.kombiHiace.scene.clone(true);
    root.name = `Kombi_${vehicle.id}`;

    const headlightMats: THREE.MeshStandardMaterial[] = [];
    const taillightMats: THREE.MeshStandardMaterial[] = [];
    const wheels: THREE.Object3D[] = [];

    // Material-driven vehicle customization: recolor named material slots per kombi!
    root.traverse((child) => {
      child.userData.selectableKind = 'vehicle';
      child.userData.selectableId = vehicle.id;

      if (child.name.startsWith('Wheel_') && child.name.endsWith('_tire')) {
        wheels.push(child);
      }

      if (child instanceof THREE.Mesh) {
        const handleMat = (src: THREE.Material): THREE.Material => {
          if (!(src instanceof THREE.MeshStandardMaterial)) return src;
          if (
            src.name.startsWith('Kombi_PrimaryPaint') ||
            src.name.startsWith('Kombi_StripePaint') ||
            src.name.startsWith('Kombi_AccentTrim') ||
            src.name.startsWith('Kombi_Headlight') ||
            src.name.startsWith('Kombi_Taillight')
          ) {
            const clonedMat = src.clone();
            if (clonedMat.name.startsWith('Kombi_PrimaryPaint')) {
              clonedMat.color.set(vehicle.customization.primaryColor);
            } else if (clonedMat.name.startsWith('Kombi_StripePaint')) {
              clonedMat.color.set(vehicle.customization.stripeColor);
            } else if (clonedMat.name.startsWith('Kombi_AccentTrim')) {
              clonedMat.color.set(vehicle.customization.accentColor);
            } else if (clonedMat.name.startsWith('Kombi_Headlight')) {
              headlightMats.push(clonedMat);
            } else if (clonedMat.name.startsWith('Kombi_Taillight')) {
              taillightMats.push(clonedMat);
            }
            return clonedMat;
          }
          return src;
        };

        child.material = Array.isArray(child.material)
          ? child.material.map(handleMat)
          : handleMat(child.material);
      }
    });

    const pos = gridToWorld3D(vehicle.position.x, vehicle.position.y, 0.02);
    root.position.copy(pos);
    const initialYaw = headingAngleToThreeYaw(vehicle.headingAngleRad);
    root.rotation.y = initialYaw;

    this.scene.add(root);
    this.kombis.set(vehicle.id, {
      id: vehicle.id,
      root,
      headlightMats,
      taillightMats,
      wheels,
      currentYaw: initialYaw,
    });
  }

  private rebuildPickables(): void {
    this.pickables = [];
    for (const k of this.kombis.values()) {
      this.pickables.push(k.root);
    }
    if (this.rankHitRoot) {
      this.pickables.push(this.rankHitRoot);
    }
  }

  public resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
      this.pickables
    );
  }

  public getKombiWorldPosition(vehicleId: string): THREE.Vector3 | null {
    return this.kombis.get(vehicleId)?.root.position.clone() ?? null;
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

    // 2. Sync 3D HiAce Kombi positions, headings, suspension & evening headlights
    const headlightGlow = snapshot.daylightFactor < 0.78 ? 2.4 : 0.45;
    for (const vehicle of snapshot.fleet) {
      const inst = this.kombis.get(vehicle.id);
      if (!inst) continue;

      const bounceY =
        vehicle.status === 'in_transit' && !snapshot.clock.paused
          ? Math.abs(Math.sin(elapsedSeconds * 11 + vehicle.odometerKm)) * 0.03
          : 0;
      const worldPos = gridToWorld3D(vehicle.position.x, vehicle.position.y, 0.02 + bounceY);
      inst.root.position.copy(worldPos);

      const targetYaw = headingAngleToThreeYaw(vehicle.headingAngleRad);
      inst.currentYaw = lerpAngle(inst.currentYaw, targetYaw, 0.22);
      inst.root.rotation.y = inst.currentYaw;

      for (const m of inst.headlightMats) {
        m.emissiveIntensity = headlightGlow;
      }
      for (const m of inst.taillightMats) {
        m.emissiveIntensity = vehicle.status === 'boarding' ? 2.1 : 0.75;
      }
    }

    // 3. Update skeletal-animated 3D pedestrians & rank commuters
    this.pedestrians3d?.update(
      snapshot.pedestrians,
      dtSeconds,
      snapshot.clock.speed,
      snapshot.clock.paused
    );

    // 4. Update 3D selection ring & animated route corridor ribbon
    const selectedVehicle =
      selection.kind === 'vehicle' && selection.id
        ? snapshot.fleet.find((v) => v.id === selection.id)
        : undefined;
    const selectedVehiclePos = selectedVehicle
      ? this.kombis.get(selectedVehicle.id)?.root.position ?? null
      : null;
    const selectedRoute = selectedVehicle
      ? snapshot.routes.find((r) => r.id === selectedVehicle.assignedRouteId)
      : null;

    this.selector.updateVisuals(
      selection,
      selectedVehiclePos,
      gridToWorld3D(snapshot.rank.centerTile.x, snapshot.rank.centerTile.y, 0.25),
      selectedRoute?.waypoints ?? null,
      selectedVehicle?.customization.stripeColor ?? '#D98A2B',
      elapsedSeconds
    );

    // 5. Update Orthographic Isometric Camera & Render Frame
    // Throttle shadow-map re-rasterization to ~15 Hz while moving (and immediately on time jumps)
    this.shadowUpdateAccum += dtSeconds;
    if (this.shadowUpdateAccum >= 0.066 || snapshot.clock.paused) {
      this.shadowUpdateAccum = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.cameraController.update(dtSeconds);
    this.renderer.render(this.scene, this.cameraController.camera);
  }

  public dispose(): void {
    this.pedestrians3d?.dispose();
    this.selector.dispose();
    this.assetLoader.dispose();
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

/**
 * Converts simulation headingAngleRad = atan2(dy, dx) in grid space (+x -> +worldX, +y -> +worldZ)
 * to Three.js Y-rotation for a model whose forward nose faces +Z.
 */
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
