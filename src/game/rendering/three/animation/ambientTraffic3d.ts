import * as THREE from 'three';
import type { SimulationSnapshot } from '../../../simulation/engine';
import { gridToWorld3D } from '../coords';

interface TrafficLoopPoint {
  x: number;
  y: number;
}

interface AmbientCarAgent {
  loopIndex: number;
  progress: number; // 0..1 around loop
  speedLoopsPerSec: number;
  lengthScale: number;
  heightScale: number;
}

/**
 * Closed left-hand-drive Harare arterial traffic loops (verified on paved road centerlines
 * with Zimbabwean left-hand offset, completely clear of CBD Rank loading bays).
 */
const HARARE_TRAFFIC_LOOPS: readonly (readonly TrafficLoopPoint[])[] = [
  // Loop 0: Outer Harare Ring (Samora Machel North -> Seke Highway East -> Simon Mazorodze South -> Bulawayo West)
  [
    { x: 3.16, y: 3.16 },
    { x: 14.16, y: 3.16 },
    { x: 14.16, y: 14.16 },
    { x: 3.16, y: 14.16 },
  ],
  // Loop 1: Counter-flowing Outer Ring (Left-hand opposite lane)
  [
    { x: 3.84, y: 3.84 },
    { x: 3.84, y: 13.84 },
    { x: 13.84, y: 13.84 },
    { x: 13.84, y: 3.84 },
  ],
  // Loop 2: Far Perimeter Arterial (Avondale North -> Chitungwiza East -> Glen View South -> Warren Park West)
  [
    { x: 1.16, y: 3.16 },
    { x: 1.16, y: 16.16 },
    { x: 16.16, y: 16.16 },
    { x: 16.16, y: 3.16 },
  ],
];

const HARARE_CIVILIAN_COLORS = [
  '#E2E8F0', // Silver sedan (most common Harare import)
  '#CBD5E1', // Pearl white hatchback
  '#475569', // Charcoal bakkie
  '#B91C1C', // Crimson Honda Fit / Mazda
  '#1D4ED8', // Cobalt blue sedan
  '#D97706', // Gold/champagne pickup
  '#15803D', // Forest green utility
  '#F8FAFC', // White delivery van
  '#64748B', // Slate grey sedan
  '#92400E', // Bronze SUV
  '#0F766E', // Teal compact
  '#334155', // Navy executive
  '#E5E7EB', // Light silver
  '#7C2D12', // Terracotta pickup
];

/**
 * KE-D14 2-Draw-Call GPU-Instanced Ambient Harare Civilian Traffic System.
 * Renders 14 lively civilian sedans, hatchbacks & bakkies circulating in Zimbabwean
 * left-hand traffic across Harare's arterial streets for just 2 WebGL draw calls total.
 * Purely visual — zero simulation state mutation.
 */
export class AmbientTraffic3D {
  public readonly group = new THREE.Group();
  private readonly bodyInstanced: THREE.InstancedMesh;
  private readonly cabinInstanced: THREE.InstancedMesh;
  private readonly agents: AmbientCarAgent[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.group.name = 'HarareAmbientTraffic3D';

    const count = HARARE_CIVILIAN_COLORS.length;
    const bodyGeo = new THREE.BoxGeometry(1.42, 0.56, 3.05);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.42,
      metalness: 0.25,
    });
    this.bodyInstanced = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    this.bodyInstanced.castShadow = false;
    this.bodyInstanced.receiveShadow = true;

    const cabinGeo = new THREE.BoxGeometry(1.24, 0.46, 1.55);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.22,
      metalness: 0.45,
    });
    this.cabinInstanced = new THREE.InstancedMesh(cabinGeo, cabinMat, count);
    this.cabinInstanced.castShadow = false;
    this.cabinInstanced.receiveShadow = false;

    const color = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const loopIndex = i % HARARE_TRAFFIC_LOOPS.length;
      const slotsInLoop = Math.ceil(count / HARARE_TRAFFIC_LOOPS.length);
      const slotIdx = Math.floor(i / HARARE_TRAFFIC_LOOPS.length);
      this.agents.push({
        loopIndex,
        progress: (slotIdx / slotsInLoop + loopIndex * 0.13) % 1,
        speedLoopsPerSec: 0.014 + (i % 4) * 0.0025,
        lengthScale: i % 3 === 0 ? 1.12 : i % 3 === 1 ? 0.88 : 1.0,
        heightScale: i % 4 === 0 ? 1.18 : 1.0,
      });
      color.set(HARARE_CIVILIAN_COLORS[i]);
      this.bodyInstanced.setColorAt(i, color);
    }
    if (this.bodyInstanced.instanceColor) {
      this.bodyInstanced.instanceColor.needsUpdate = true;
    }

    this.group.add(this.bodyInstanced, this.cabinInstanced);
    scene.add(this.group);
    this.syncMatrices();
  }

  public update(snapshot: SimulationSnapshot, dtSeconds: number): void {
    if (snapshot.clock.paused || dtSeconds <= 0) return;

    // Traffic flows slightly faster during off-peak and visibly slows during peak Harare congestion
    const speedFactor =
      Math.min(2.6, snapshot.clock.speed) *
      (snapshot.congestion.citySeverity === 'severe'
        ? 0.55
        : snapshot.congestion.citySeverity === 'heavy'
          ? 0.72
          : 1.0);

    for (const car of this.agents) {
      car.progress = (car.progress + car.speedLoopsPerSec * speedFactor * dtSeconds) % 1;
    }
    this.syncMatrices();
  }

  private syncMatrices(): void {
    for (let i = 0; i < this.agents.length; i += 1) {
      const car = this.agents[i];
      const loop = HARARE_TRAFFIC_LOOPS[car.loopIndex];
      const sampled = sampleClosedLoop(loop, car.progress);
      const worldPos = gridToWorld3D(sampled.x, sampled.y, 0.42);
      const yaw = Math.PI / 2 - sampled.angleRad;

      this.dummy.position.set(worldPos.x, worldPos.y, worldPos.z);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(1, car.heightScale, car.lengthScale);
      this.dummy.updateMatrix();
      this.bodyInstanced.setMatrixAt(i, this.dummy.matrix);

      // Cabin sits neatly atop lower vehicle body
      this.dummy.position.set(worldPos.x, worldPos.y + 0.44 * car.heightScale, worldPos.z);
      this.dummy.scale.set(1, car.heightScale, car.lengthScale);
      this.dummy.updateMatrix();
      this.cabinInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.bodyInstanced.instanceMatrix.needsUpdate = true;
    this.cabinInstanced.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.bodyInstanced.geometry.dispose();
    (this.bodyInstanced.material as THREE.Material).dispose();
    this.cabinInstanced.geometry.dispose();
    (this.cabinInstanced.material as THREE.Material).dispose();
  }
}

function sampleClosedLoop(
  pts: readonly TrafficLoopPoint[],
  t01: number
): { x: number; y: number; angleRad: number } {
  const n = pts.length;
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    totalLen += len;
  }
  let target = (((t01 % 1) + 1) % 1) * totalLen;
  for (let i = 0; i < n; i += 1) {
    const len = segLens[i];
    if (target <= len || i === n - 1) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const frac = len > 1e-6 ? target / len : 0;
      return {
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        angleRad: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    target -= len;
  }
  return { x: pts[0].x, y: pts[0].y, angleRad: 0 };
}
