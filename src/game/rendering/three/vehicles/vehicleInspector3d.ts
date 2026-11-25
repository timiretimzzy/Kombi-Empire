import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { FleetVehicle } from '../../../vehicles/types';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import {
  assembleModularKombi3D,
  type AssembledKombi3D,
  type ModularKombiVisualOptions,
} from './modularKombiAssembler';

export type InspectorCameraPreset =
  | 'front34'
  | 'frontOrtho'
  | 'side'
  | 'rear34'
  | 'rearOrtho'
  | 'elevated'
  | 'cabin';

interface CameraPresetSpec {
  yaw: number; // radians around Y (0 = looking straight at +Z nose)
  pitch: number; // radians above horizontal
  distance: number;
  targetX?: number;
  targetY: number;
  targetZ?: number;
  ortho?: boolean;
  orthoHeight?: number;
}

const CAMERA_PRESETS: Record<InspectorCameraPreset, CameraPresetSpec> = {
  frontOrtho: { yaw: 0.0, pitch: 0.02, distance: 9.0, targetY: 1.15, ortho: true, orthoHeight: 3.35 },
  front34: { yaw: 0.68, pitch: 0.21, distance: 8.1, targetY: 1.14 },
  side: { yaw: Math.PI / 2, pitch: 0.02, distance: 10.0, targetY: 1.18, ortho: true, orthoHeight: 4.45 },
  rear34: { yaw: Math.PI - 0.68, pitch: 0.23, distance: 8.2, targetY: 1.14 },
  rearOrtho: { yaw: Math.PI, pitch: 0.02, distance: 9.0, targetY: 1.15, ortho: true, orthoHeight: 3.35 },
  elevated: { yaw: 0.72, pitch: 0.62, distance: 9.0, targetY: 1.1 },
  // Interior close-up looking directly through windshield/side cab glass at dashboard, RHD steering wheel & passenger rows
  cabin: { yaw: 0.34, pitch: 0.16, distance: 4.15, targetX: 0.12, targetY: 1.46, targetZ: 0.85 },
};

/**
 * Interactive 3D Vehicle Inspection & Automotive Showroom Studio (KE-D1-VR).
 * Features PMREM RoomEnvironment studio reflections (for realistic clearcoat paint, chrome & glass),
 * smooth Perspective + crisp Orthographic camera views (Front/Side/Rear Ortho + 3/4 + Cabin),
 * and a multi-vehicle side-by-side comparison showcase mode.
 */
export class VehicleInspectorStudio3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly perspCamera: THREE.PerspectiveCamera;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly assets: LoadedAssetBundle;
  private readonly envRT: THREE.WebGLRenderTarget;

  private activeCamera: THREE.Camera;
  private useOrtho = false;
  private orthoHeight = 3.4;
  private aspect = 1.5;

  private currentKombis: AssembledKombi3D[] = [];
  private plinthGroup = new THREE.Group();
  private currentOrbit = { yaw: 0.68, pitch: 0.21, distance: 7.9, targetX: 0, targetY: 1.12, targetZ: 0 };
  private targetOrbit = { yaw: 0.68, pitch: 0.21, distance: 7.9, targetX: 0, targetY: 1.12, targetZ: 0 };
  private autoRotate = false;
  private rafId: number | null = null;
  private isDragging = false;
  private dragX = 0;
  private dragY = 0;
  private lastTimestamp = 0;
  private disposed = false;

  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: () => void;
  private readonly onWheelBound: (e: WheelEvent) => void;

  constructor(canvas: HTMLCanvasElement, assets: LoadedAssetBundle) {
    this.canvas = canvas;
    this.assets = assets;

    const width = Math.max(320, canvas.clientWidth || 720);
    const height = Math.max(240, canvas.clientHeight || 460);
    this.aspect = width / height;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#2A3444');
    this.scene.fog = new THREE.Fog('#2A3444', 22, 52);

    // Authentic automotive studio reflections via Three.js RoomEnvironment PMREM!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.perspCamera = new THREE.PerspectiveCamera(32, this.aspect, 0.2, 80);
    this.orthoCamera = new THREE.OrthographicCamera(
      (-this.orthoHeight * this.aspect) / 2,
      (this.orthoHeight * this.aspect) / 2,
      this.orthoHeight / 2,
      -this.orthoHeight / 2,
      0.1,
      80
    );
    this.activeCamera = this.perspCamera;

    this.buildShowroomEnvironment();
    this.applyCameraTransform();

    this.onPointerDownBound = (e) => {
      this.isDragging = true;
      this.autoRotate = false;
      this.useOrtho = false;
      this.activeCamera = this.perspCamera;
      this.dragX = e.clientX;
      this.dragY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };
    this.onPointerMoveBound = (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.dragX;
      const dy = e.clientY - this.dragY;
      this.dragX = e.clientX;
      this.dragY = e.clientY;
      this.targetOrbit.yaw -= dx * 0.0085;
      this.targetOrbit.pitch = THREE.MathUtils.clamp(
        this.targetOrbit.pitch + dy * 0.006,
        0.04,
        1.15
      );
    };
    this.onPointerUpBound = () => {
      this.isDragging = false;
    };
    this.onWheelBound = (e) => {
      e.preventDefault();
      if (this.useOrtho) {
        this.orthoHeight = THREE.MathUtils.clamp(
          this.orthoHeight + e.deltaY * 0.002,
          2.0,
          12.0
        );
        this.updateOrthoFrustum();
      } else {
        this.targetOrbit.distance = THREE.MathUtils.clamp(
          this.targetOrbit.distance + e.deltaY * 0.004,
          3.4,
          14.0
        );
      }
    };

    canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    canvas.addEventListener('wheel', this.onWheelBound, { passive: false });

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private buildShowroomEnvironment(): void {
    const hemi = new THREE.HemisphereLight('#F6FAFF', '#58524A', 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF6E8', 2.15);
    keyLight.position.set(7.5, 11.5, 9.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -8.5;
    keyLight.shadow.camera.right = 8.5;
    keyLight.shadow.camera.top = 8.5;
    keyLight.shadow.camera.bottom = -8.5;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#CBE0FA', 0.85);
    fillLight.position.set(-8.5, 6.5, -4.0);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#FFE0B8', 0.78);
    rimLight.position.set(-2.5, 5.5, -10.0);
    this.scene.add(rimLight);

    // Clean studio cyclorama floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 56),
      new THREE.MeshStandardMaterial({ color: '#3B4554', roughness: 0.72, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Single-vehicle showroom turntable plinth (hidden during 3-van lineup comparison)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.48, 3.66, 0.10, 56),
      new THREE.MeshStandardMaterial({ color: '#475364', roughness: 0.52, metalness: 0.16 })
    );
    plinth.position.y = -0.05;
    plinth.receiveShadow = true;
    this.plinthGroup.add(plinth);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.50, 0.036, 12, 64),
      new THREE.MeshStandardMaterial({
        color: '#D98A2B',
        roughness: 0.24,
        metalness: 0.75,
        emissive: '#8A5210',
        emissiveIntensity: 0.30,
      })
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.0;
    this.plinthGroup.add(trimRing);

    this.scene.add(this.plinthGroup);
  }

  private clearMountedKombis(): void {
    for (const k of this.currentKombis) {
      this.scene.remove(k.root);
      k.dispose();
    }
    this.currentKombis = [];
  }

  public setVehicle(
    vehicle: FleetVehicle,
    previewOptions?: ModularKombiVisualOptions
  ): void {
    if (this.disposed) return;
    this.clearMountedKombis();
    this.plinthGroup.visible = true;

    const assembled = assembleModularKombi3D(this.assets, vehicle, previewOptions);
    assembled.root.position.set(0, 0.0, 0);
    this.scene.add(assembled.root);
    this.currentKombis.push(assembled);

    this.renderOnce();
  }

  /**
   * Mounts all 3 HiAce generations side-by-side at identical scale & studio lighting
   * for visual comparison review shots (`front34`, `frontOrtho`, or `side`).
   */
  public setComparisonLineup(
    vehicles: readonly FleetVehicle[],
    layout: 'abreast' | 'tandem' = 'abreast'
  ): void {
    if (this.disposed) return;
    this.clearMountedKombis();
    this.plinthGroup.visible = false;

    const count = vehicles.length;
    const spacing = layout === 'abreast' ? 3.05 : 6.15;
    const start = -((count - 1) * spacing) / 2;

    vehicles.forEach((v, idx) => {
      const assembled = assembleModularKombi3D(this.assets, v);
      if (layout === 'abreast') {
        assembled.root.position.set(start + idx * spacing, 0, 0);
      } else {
        assembled.root.position.set(0, 0, start + idx * spacing);
      }
      this.scene.add(assembled.root);
      this.currentKombis.push(assembled);
    });

    if (layout === 'abreast') {
      this.useOrtho = false;
      this.activeCamera = this.perspCamera;
      this.targetOrbit = { yaw: 0.48, pitch: 0.22, distance: 13.4, targetX: 0, targetY: 1.1, targetZ: 0 };
      this.currentOrbit = { ...this.targetOrbit };
    } else {
      this.useOrtho = true;
      this.orthoHeight = 13.8;
      this.updateOrthoFrustum();
      this.activeCamera = this.orthoCamera;
      this.targetOrbit = { yaw: Math.PI / 2, pitch: 0.01, distance: 18.0, targetX: 0, targetY: 1.18, targetZ: 0 };
      this.currentOrbit = { ...this.targetOrbit };
    }
    this.applyCameraTransform();
    this.renderOnce();
  }

  public setPreset(preset: InspectorCameraPreset, immediate = false): void {
    const p = CAMERA_PRESETS[preset];
    this.useOrtho = Boolean(p.ortho);
    if (this.useOrtho) {
      this.orthoHeight = p.orthoHeight ?? 3.4;
      this.updateOrthoFrustum();
      this.activeCamera = this.orthoCamera;
    } else {
      this.activeCamera = this.perspCamera;
    }

    this.targetOrbit = {
      yaw: p.yaw,
      pitch: p.pitch,
      distance: p.distance,
      targetX: p.targetX ?? 0,
      targetY: p.targetY,
      targetZ: p.targetZ ?? 0,
    };
    if (immediate) {
      this.currentOrbit = { ...this.targetOrbit };
      this.applyCameraTransform();
      this.renderOnce();
    }
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    if (enabled) {
      this.useOrtho = false;
      this.activeCamera = this.perspCamera;
    }
  }

  private updateOrthoFrustum(): void {
    const halfH = this.orthoHeight / 2;
    const halfW = halfH * this.aspect;
    this.orthoCamera.left = -halfW;
    this.orthoCamera.right = halfW;
    this.orthoCamera.top = halfH;
    this.orthoCamera.bottom = -halfH;
    this.orthoCamera.updateProjectionMatrix();
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    const w = Math.max(280, Math.floor(width));
    const h = Math.max(220, Math.floor(height));
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.perspCamera.aspect = this.aspect;
    this.perspCamera.updateProjectionMatrix();
    this.updateOrthoFrustum();
    this.renderOnce();
  }

  private applyCameraTransform(): void {
    const { yaw, pitch, distance, targetX, targetY, targetZ } = this.currentOrbit;
    const horiz = Math.cos(pitch) * distance;
    const cx = targetX + Math.sin(yaw) * horiz;
    const cz = targetZ + Math.cos(yaw) * horiz;
    const cy = targetY + Math.sin(pitch) * distance;

    this.perspCamera.position.set(cx, cy, cz);
    this.perspCamera.lookAt(targetX, targetY, targetZ);

    this.orthoCamera.position.set(cx, cy, cz);
    this.orthoCamera.lookAt(targetX, targetY, targetZ);
  }

  public renderOnce(): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.activeCamera);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (this.autoRotate && !this.isDragging) {
      this.targetOrbit.yaw += dt * 0.42;
    }

    const lerp = Math.min(1, dt * 8.5);
    this.currentOrbit.yaw += (this.targetOrbit.yaw - this.currentOrbit.yaw) * lerp;
    this.currentOrbit.pitch += (this.targetOrbit.pitch - this.currentOrbit.pitch) * lerp;
    this.currentOrbit.distance += (this.targetOrbit.distance - this.currentOrbit.distance) * lerp;
    this.currentOrbit.targetX += (this.targetOrbit.targetX - this.currentOrbit.targetX) * lerp;
    this.currentOrbit.targetY += (this.targetOrbit.targetY - this.currentOrbit.targetY) * lerp;
    this.currentOrbit.targetZ += (this.targetOrbit.targetZ - this.currentOrbit.targetZ) * lerp;

    this.applyCameraTransform();
    this.renderer.render(this.scene, this.activeCamera);
    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.canvas.removeEventListener('wheel', this.onWheelBound);

    this.clearMountedKombis();
    this.envRT.dispose();
    this.renderer.dispose();
  }
}
