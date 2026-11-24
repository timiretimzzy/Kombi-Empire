import * as THREE from 'three';
import type { FleetVehicle } from '../../../vehicles/types';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import {
  assembleModularKombi3D,
  type AssembledKombi3D,
  type ModularKombiVisualOptions,
} from './modularKombiAssembler';

export type InspectorCameraPreset = 'front34' | 'side' | 'rear34' | 'elevated' | 'cabin';

interface OrbitAngles {
  yaw: number; // radians around Y (0 = looking straight at +Z nose)
  pitch: number; // radians above horizontal
  distance: number;
  targetY: number;
}

const CAMERA_PRESETS: Record<InspectorCameraPreset, OrbitAngles> = {
  front34: { yaw: 0.68, pitch: 0.24, distance: 8.2, targetY: 1.18 },
  side: { yaw: Math.PI / 2, pitch: 0.14, distance: 8.6, targetY: 1.18 },
  rear34: { yaw: Math.PI - 0.68, pitch: 0.28, distance: 8.4, targetY: 1.2 },
  elevated: { yaw: 0.72, pitch: 0.66, distance: 9.2, targetY: 1.1 },
  cabin: { yaw: 0.45, pitch: 0.24, distance: 5.8, targetY: 1.38 },
};

/**
 * Interactive 3D Vehicle Inspection & Customization Showroom Studio.
 * Uses the exact same `assembleModularKombi3D` factory as the Harare city scene so every
 * wheel, roof rack, bumper guard, headlight, window tint, interior & paint change previews identically.
 */
export class VehicleInspectorStudio3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly assets: LoadedAssetBundle;

  private currentKombi: AssembledKombi3D | null = null;
  private currentOrbit: OrbitAngles = { ...CAMERA_PRESETS.front34 };
  private targetOrbit: OrbitAngles = { ...CAMERA_PRESETS.front34 };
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

    const width = Math.max(320, canvas.clientWidth || 640);
    const height = Math.max(240, canvas.clientHeight || 420);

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
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#202A3A');
    this.scene.fog = new THREE.Fog('#202A3A', 16, 36);

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.2, 60);

    this.buildShowroomEnvironment();
    this.applyCameraTransform();

    this.onPointerDownBound = (e) => {
      this.isDragging = true;
      this.autoRotate = false;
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
        0.06,
        1.15
      );
    };
    this.onPointerUpBound = () => {
      this.isDragging = false;
    };
    this.onWheelBound = (e) => {
      e.preventDefault();
      this.targetOrbit.distance = THREE.MathUtils.clamp(
        this.targetOrbit.distance + e.deltaY * 0.004,
        3.8,
        10.5
      );
    };

    canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    canvas.addEventListener('wheel', this.onWheelBound, { passive: false });

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private buildShowroomEnvironment(): void {
    // Warm sunlit garage studio lighting
    const hemi = new THREE.HemisphereLight('#F2F6FF', '#4B443C', 1.1);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3DC', 2.35);
    keyLight.position.set(7, 11, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#BCD6F5', 0.95);
    fillLight.position.set(-8, 6, -4);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#FFD199', 0.8);
    rimLight.position.set(-3, 5, -9);
    this.scene.add(rimLight);

    // Showroom studio floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: '#283344', roughness: 0.78, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Elevated Turntable Plinth with subtle Harare ochre trim ring
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.65, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: '#394659', roughness: 0.56, metalness: 0.18 })
    );
    plinth.position.y = -0.07;
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.04, 12, 64),
      new THREE.MeshStandardMaterial({
        color: '#D98A2B',
        roughness: 0.3,
        metalness: 0.65,
        emissive: '#8A5210',
        emissiveIntensity: 0.35,
      })
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.0;
    this.scene.add(trimRing);
  }

  public setVehicle(
    vehicle: FleetVehicle,
    previewOptions?: ModularKombiVisualOptions
  ): void {
    if (this.disposed) return;

    if (this.currentKombi) {
      this.scene.remove(this.currentKombi.root);
      this.currentKombi.dispose();
      this.currentKombi = null;
    }

    const assembled = assembleModularKombi3D(this.assets, vehicle, previewOptions);
    assembled.root.position.set(0, 0.0, 0);
    this.scene.add(assembled.root);
    this.currentKombi = assembled;

    this.renderOnce();
  }

  public setPreset(preset: InspectorCameraPreset, immediate = false): void {
    const p = CAMERA_PRESETS[preset];
    this.targetOrbit = { ...p };
    if (immediate) {
      this.currentOrbit = { ...p };
      this.applyCameraTransform();
      this.renderOnce();
    }
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    const w = Math.max(280, Math.floor(width));
    const h = Math.max(220, Math.floor(height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  }

  private applyCameraTransform(): void {
    const { yaw, pitch, distance, targetY } = this.currentOrbit;
    const horiz = Math.cos(pitch) * distance;
    const cx = Math.sin(yaw) * horiz;
    const cz = Math.cos(yaw) * horiz;
    const cy = targetY + Math.sin(pitch) * distance;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, targetY, 0);
  }

  public renderOnce(): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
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
    this.currentOrbit.distance +=
      (this.targetOrbit.distance - this.currentOrbit.distance) * lerp;
    this.currentOrbit.targetY +=
      (this.targetOrbit.targetY - this.currentOrbit.targetY) * lerp;

    this.applyCameraTransform();
    this.renderer.render(this.scene, this.camera);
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

    if (this.currentKombi) {
      this.scene.remove(this.currentKombi.root);
      this.currentKombi.dispose();
      this.currentKombi = null;
    }
    this.renderer.dispose();
  }
}
