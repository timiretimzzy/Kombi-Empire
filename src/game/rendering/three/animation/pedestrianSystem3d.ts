import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { SimulationSnapshot } from '../../../simulation/engine';
import {
  countManifestAlighting,
  countManifestBoarding,
} from '../../../simulation/passengerSystem';
import type { CommuterRankState, PedestrianAgent } from '../../../simulation/types';
import { gridToWorld3D } from '../coords';

interface AnimatedPedestrianInstance {
  id: string;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walkAction: THREE.AnimationAction | null;
  idleAction: THREE.AnimationAction | null;
  currentClip: 'walk' | 'idle';
  lastX: number;
  lastZ: number;
  bayNumber?: number;
  slotIndex?: number;
  baseWorldPos?: THREE.Vector3;
}

const BAG_PALETTE = ['#B84A32', '#2D6A4F', '#1D2C44', '#8B5A2B', '#C98A2B'];
const HAIR_PALETTE = ['#151210', '#1E1815', '#2A211C'];
const QUEUE_SHIRT_PALETTE = [
  new THREE.Color('#E9A13B'),
  new THREE.Color('#579B4B'),
  new THREE.Color('#FAF5EA'),
  new THREE.Color('#A95637'),
  new THREE.Color('#3E84A8'),
  new THREE.Color('#8B5CF6'),
  new THREE.Color('#D98A2B'),
  new THREE.Color('#2D6A4F'),
];
const MAX_ACTIVE_WALKERS = 8;
const MAX_INSTANCED_QUEUE_COMMUTERS = 72;

/**
 * Manages rigged, skeletal-animated 3D Harare commuters AND a single 1-draw-call InstancedMesh
 * crowd visualizing live authoritative KE-D3 rank queues, suburban terminal return queues,
 * active boarding lines stepping toward kombi doors, and alighting passengers disembarking.
 *
 * Draw-call footprint:
 *  - 8 skeletal walkers + 6 live skeletal rank-bay leads = 14 DC (existing budget)
 *  - 1 InstancedMesh for up to 72 live queue/boarding/alighting commuters across all 5 corridors = +1 DC
 */
export class PedestrianSystem3D {
  private readonly group = new THREE.Group();
  private readonly walkers = new Map<string, AnimatedPedestrianInstance>();
  private readonly queueCharacters: AnimatedPedestrianInstance[] = [];
  private readonly baseGltf: GLTF;
  private readonly sharedCharMaterial: THREE.MeshStandardMaterial;

  // 1-draw-call live queue & boarding/alighting commuter crowd
  private readonly crowdMesh: THREE.InstancedMesh;
  private readonly crowdGeo: THREE.BufferGeometry;
  private readonly crowdMat: THREE.MeshStandardMaterial;
  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private animPhase = 0;

  constructor(scene: THREE.Scene, characterGltf: GLTF) {
    this.baseGltf = characterGltf;
    this.sharedCharMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.group.name = 'HararePedestrians3D';
    scene.add(this.group);

    // Build stylized low-poly commuter figure geometry for 1-DC InstancedMesh crowd
    this.crowdGeo = buildInstancedCommuterGeometry();
    this.crowdMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.02,
    });
    this.crowdMesh = new THREE.InstancedMesh(
      this.crowdGeo,
      this.crowdMat,
      MAX_INSTANCED_QUEUE_COMMUTERS
    );
    this.crowdMesh.name = 'LiveCommuterQueuesInstanced';
    this.crowdMesh.castShadow = false;
    this.crowdMesh.receiveShadow = true;
    this.crowdMesh.frustumCulled = false;
    this.crowdMesh.count = 0;
    this.group.add(this.crowdMesh);
  }

  public initFromSnapshot(
    pedestrians: readonly PedestrianAgent[],
    rank: CommuterRankState
  ): void {
    // 1. Spawn lively animated walking commuters, shoppers & vendors synced to SimulationEngine
    const walkerCount = Math.min(pedestrians.length, MAX_ACTIVE_WALKERS);
    for (let i = 0; i < walkerCount; i += 1) {
      const ped = pedestrians[i];
      const inst = this.createCharacterInstance(
        ped.id,
        ped.skinTone,
        ped.shirtColor,
        ped.pantsColor,
        BAG_PALETTE[i % BAG_PALETTE.length],
        HAIR_PALETTE[i % HAIR_PALETTE.length],
        ped.role === 'vendor',
        'walk'
      );
      const pos = gridToWorld3D(ped.x, ped.y, 0.16);
      inst.root.position.copy(pos);
      inst.lastX = pos.x;
      inst.lastZ = pos.z;
      this.group.add(inst.root);
      this.walkers.set(ped.id, inst);
    }

    // 2. Spawn 6 live skeletal lead commuters at Central Rank Bays 1, 2, 3 (visibility & boarding motion driven by simulation queues!)
    const bayShirtColors = ['#D98A2B', '#2D6A4F', '#F4ECDA', '#B84A32', '#3B6EA5', '#E0A43B'];
    const bayPantsColors = ['#1D2C44', '#3B3632', '#27394D', '#4A433B'];
    const baySkins = ['#5A3825', '#6E452C', '#4B2E1E', '#7D5136'];

    let qIdx = 0;
    for (const bay of rank.bays) {
      for (let slot = 0; slot < 2; slot += 1) {
        const inst = this.createCharacterInstance(
          `rank-queue-${bay.bayNumber}-${slot}`,
          baySkins[qIdx % baySkins.length],
          bayShirtColors[qIdx % bayShirtColors.length],
          bayPantsColors[qIdx % bayPantsColors.length],
          BAG_PALETTE[(qIdx + 2) % BAG_PALETTE.length],
          HAIR_PALETTE[qIdx % HAIR_PALETTE.length],
          slot === 1,
          'idle',
          false
        );
        const gx = bay.tile.x - 0.18 + slot * 0.34;
        const gy = 7.05 - (slot % 2) * 0.14;
        const worldPos = gridToWorld3D(gx, gy, 0.22);
        inst.root.position.copy(worldPos);
        inst.root.rotation.y = (slot - 0.5) * 0.2;
        inst.mixer.update(qIdx * 0.31);
        inst.bayNumber = bay.bayNumber;
        inst.slotIndex = slot;
        inst.baseWorldPos = worldPos.clone();
        this.group.add(inst.root);
        this.queueCharacters.push(inst);
        qIdx += 1;
      }
    }
  }

  private createCharacterInstance(
    id: string,
    skinHex: string,
    shirtHex: string,
    pantsHex: string,
    bagHex: string,
    hairHex: string,
    hideBackpack: boolean,
    initialClip: 'walk' | 'idle',
    castShadow = true
  ): AnimatedPedestrianInstance {
    const clone = SkeletonUtils.clone(this.baseGltf.scene);
    clone.name = `Char_${id}`;

    const paletteLookup = (matName: string): THREE.Color => {
      if (matName.startsWith('Char_Skin')) return new THREE.Color(skinHex);
      if (matName.startsWith('Char_Shirt')) return new THREE.Color(shirtHex);
      if (matName.startsWith('Char_Pants')) return new THREE.Color(pantsHex);
      if (matName.startsWith('Char_Bag')) {
        return new THREE.Color(hideBackpack ? shirtHex : bagHex);
      }
      if (matName.startsWith('Char_Hair')) return new THREE.Color(hairHex);
      return new THREE.Color('#22262E');
    };

    const skinnedMeshes: THREE.SkinnedMesh[] = [];
    clone.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh && child.geometry) {
        skinnedMeshes.push(child);
      }
    });

    if (skinnedMeshes.length > 0) {
      const primary = skinnedMeshes[0];
      const parts: THREE.BufferGeometry[] = [];

      for (const sm of skinnedMeshes) {
        const srcMats = Array.isArray(sm.material) ? sm.material : [sm.material];
        const col = paletteLookup(srcMats[0]?.name ?? '');
        const nonIdx = sm.geometry.index ? sm.geometry.toNonIndexed() : sm.geometry.clone();
        const pos = nonIdx.getAttribute('position');
        const norm = nonIdx.getAttribute('normal');
        const skinIdx = nonIdx.getAttribute('skinIndex');
        const skinWt = nonIdx.getAttribute('skinWeight');

        const colors = new Float32Array(pos.count * 3);
        for (let v = 0; v < pos.count; v += 1) {
          colors[v * 3] = col.r;
          colors[v * 3 + 1] = col.g;
          colors[v * 3 + 2] = col.b;
        }

        const clean = new THREE.BufferGeometry();
        clean.setAttribute('position', pos);
        if (norm) clean.setAttribute('normal', norm);
        else clean.computeVertexNormals();
        if (skinIdx) clean.setAttribute('skinIndex', skinIdx);
        if (skinWt) clean.setAttribute('skinWeight', skinWt);
        clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        nonIdx.dispose();
        parts.push(clean);
      }

      const merged = mergeGeometries(parts, false);
      parts.forEach((p) => p.dispose());

      if (merged) {
        primary.geometry = merged;
        primary.material = this.sharedCharMaterial;
        primary.castShadow = castShadow;
        primary.receiveShadow = true;

        for (let i = 1; i < skinnedMeshes.length; i += 1) {
          skinnedMeshes[i].parent?.remove(skinnedMeshes[i]);
        }
      }
    }

    const mixer = new THREE.AnimationMixer(clone);
    const clips = this.baseGltf.animations;
    const walkClip = clips.find((c) => c.name.toLowerCase().includes('walk')) ?? clips[0] ?? null;
    const idleClip = clips.find((c) => c.name.toLowerCase().includes('idle')) ?? clips[1] ?? null;

    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;

    if (initialClip === 'walk' && walkAction) {
      walkAction.play();
    } else if (idleAction) {
      idleAction.play();
    } else if (walkAction) {
      walkAction.play();
    }

    return {
      id,
      root: clone,
      mixer,
      walkAction,
      idleAction,
      currentClip: initialClip,
      lastX: 0,
      lastZ: 0,
    };
  }

  public update(
    snapshot: SimulationSnapshot,
    dtSeconds: number
  ): void {
    const paused = snapshot.clock.paused;
    const simSpeed = snapshot.clock.speed;
    const animDt = paused ? 0 : dtSeconds * Math.min(2.2, Math.max(0.85, simSpeed * 0.75));
    if (!paused) {
      this.animPhase += dtSeconds * (2.6 + simSpeed * 0.6);
    }

    // 1. Sync ambient walking pedestrians
    for (const ped of snapshot.pedestrians) {
      const inst = this.walkers.get(ped.id);
      if (!inst) continue;

      const isOnRankPlatform = ped.x >= 5.2 && ped.x <= 11.6 && ped.y >= 6.4 && ped.y <= 7.5;
      const elev = isOnRankPlatform ? 0.22 : 0.16;
      const targetPos = gridToWorld3D(ped.x, ped.y, elev);

      const dx = targetPos.x - inst.lastX;
      const dz = targetPos.z - inst.lastZ;
      const dist = Math.hypot(dx, dz);

      inst.root.position.copy(targetPos);

      if (dist > 0.002 && !paused) {
        const targetYaw = Math.atan2(dx, dz);
        inst.root.rotation.y = lerpAngle(inst.root.rotation.y, targetYaw, 0.22);
        this.switchClip(inst, 'walk');
      } else {
        this.switchClip(inst, 'idle');
      }

      inst.lastX = targetPos.x;
      inst.lastZ = targetPos.z;
      inst.mixer.update(animDt);
    }

    // 2. Sync the 6 rigged skeletal lead commuters at CBD Rank Bays directly to real queue & boarding states!
    for (const q of this.queueCharacters) {
      const bay = snapshot.rank.bays.find((b) => b.bayNumber === q.bayNumber);
      const waiting = bay?.waitingPassengers ?? 0;
      const boardingVehicle = bay?.occupiedByVehicleId
        ? snapshot.fleet.find(
            (v) => v.id === bay.occupiedByVehicleId && v.status === 'boarding'
          )
        : undefined;
      const activeBoardingCount = boardingVehicle
        ? countManifestBoarding(boardingVehicle.manifest)
        : 0;

      const shouldBeVisible = waiting > (q.slotIndex ?? 0) || activeBoardingCount > 0;
      q.root.visible = shouldBeVisible;
      if (!shouldBeVisible) continue;

      if (q.baseWorldPos) {
        if (activeBoardingCount > 0 && q.slotIndex === 0) {
          // Front lead commuter actively steps toward the kombi's boarding apron!
          const stepT = (this.animPhase * 0.55) % 1;
          q.root.position.set(
            q.baseWorldPos.x,
            q.baseWorldPos.y,
            q.baseWorldPos.z + stepT * 2.1
          );
          q.root.rotation.y = 0;
          this.switchClip(q, 'walk');
        } else {
          q.root.position.copy(q.baseWorldPos);
          q.root.rotation.y = ((q.slotIndex ?? 0) - 0.5) * 0.25;
          this.switchClip(q, 'idle');
        }
      }
      q.mixer.update(paused ? 0 : dtSeconds);
    }

    // 3. Populate 1-DC InstancedMesh crowd directly from authoritative KE-D3 queues + boarding/alighting manifests!
    this.syncInstancedCommuterCrowds(snapshot);
  }

  private syncInstancedCommuterCrowds(snapshot: SimulationSnapshot): void {
    let idx = 0;

    const pushCommuter = (
      worldPos: THREE.Vector3,
      yaw: number,
      bobOffset: number,
      color: THREE.Color
    ) => {
      if (idx >= MAX_INSTANCED_QUEUE_COMMUTERS) return;
      this.dummyObj.position.set(worldPos.x, worldPos.y + bobOffset, worldPos.z);
      this.dummyObj.rotation.set(0, yaw, 0);
      this.dummyObj.scale.set(1, 1, 1);
      this.dummyObj.updateMatrix();
      this.crowdMesh.setMatrixAt(idx, this.dummyObj.matrix);
      this.crowdMesh.setColorAt(idx, color);
      idx += 1;
    };

    // 3A. CBD Rank Bay Outbound Queues (neat 3-column queues cleanly inside the Central Rank concrete apron y=6.55..7.15!)
    for (const bay of snapshot.rank.bays) {
      // Subtract the 2 skeletal lead commuters already shown at the front of each bay
      const extraWaiting = Math.max(0, Math.min(12, Math.floor(bay.waitingPassengers) - 2));
      for (let i = 0; i < extraWaiting; i += 1) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const gx = bay.tile.x - 0.36 + col * 0.34;
        const gy = 7.08 - row * 0.17;
        const worldPos = gridToWorld3D(gx, gy, 0.22);
        const subtleSway = Math.sin(this.animPhase * 0.7 + i * 1.1 + bay.bayNumber) * 0.022;
        pushCommuter(
          worldPos,
          0.1 * (col - 1),
          Math.max(0, subtleSway),
          QUEUE_SHIRT_PALETTE[(bay.bayNumber * 3 + i) % QUEUE_SHIRT_PALETTE.length]
        );
      }
    }

    // 3B. Suburban Terminal Return Queues (visible commuters gathered at Mbare, Glen View, Chitungwiza, Warren Park, Avondale!)
    for (const q of snapshot.queueSummaries) {
      if (q.direction !== 'return' || q.waitingPassengers <= 0) continue;
      const node = snapshot.roadGraph.nodeById.get(q.originNodeId);
      const route = snapshot.routes.find((r) => r.id === q.routeId);
      if (!node || !route) continue;

      const visibleCount = Math.min(8, Math.max(1, Math.ceil(q.waitingPassengers * 0.6)));
      const routeTint = this.tmpColor.set(route.corridorColor);

      for (let i = 0; i < visibleCount; i += 1) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const gx = node.x - 0.55 + col * 0.34;
        const gy = node.y + 0.52 + row * 0.28;
        const worldPos = gridToWorld3D(gx, gy, 0.16);
        const bob = Math.abs(Math.sin(this.animPhase * 0.65 + i * 0.9)) * 0.02;
        const shirtCol =
          i % 2 === 0
            ? routeTint
            : QUEUE_SHIRT_PALETTE[(i + 2) % QUEUE_SHIRT_PALETTE.length];
        pushCommuter(worldPos, Math.PI, bob, shirtCol);
      }
    }

    // 3C. Active Boarding & Alighting Commuters Stepping In/Out of Kombi Doors!
    for (const v of snapshot.fleet) {
      const boardingCount = countManifestBoarding(v.manifest);
      const alightingCount = countManifestAlighting(v.manifest);

      if (v.status === 'boarding' && boardingCount > 0) {
        const movers = Math.min(3, boardingCount);
        for (let m = 0; m < movers; m += 1) {
          const t = (this.animPhase * 0.5 + m * 0.33) % 1;
          // Move from sidewalk/shelter side toward the kombi's passenger door
          const gx = v.position.x + (1 - t) * 0.55;
          const gy = v.position.y - (1 - t) * 0.52;
          const worldPos = gridToWorld3D(gx, gy, 0.14);
          const stepBob = Math.abs(Math.sin(this.animPhase * 2.2 + m * 2.1)) * 0.08;
          pushCommuter(
            worldPos,
            Math.atan2(-0.55, 0.52),
            stepBob,
            QUEUE_SHIRT_PALETTE[(m + 1) % QUEUE_SHIRT_PALETTE.length]
          );
        }
      } else if (v.status === 'alighting' && alightingCount > 0) {
        const movers = Math.min(3, alightingCount);
        for (let m = 0; m < movers; m += 1) {
          const t = (this.animPhase * 0.55 + m * 0.33) % 1;
          // Step outward from the kombi's door toward the terminal platform
          const gx = v.position.x + t * 0.65;
          const gy = v.position.y + t * 0.55;
          const worldPos = gridToWorld3D(gx, gy, 0.14);
          const stepBob = Math.abs(Math.sin(this.animPhase * 2.2 + m * 1.9)) * 0.08;
          pushCommuter(
            worldPos,
            Math.atan2(0.65, 0.55),
            stepBob,
            QUEUE_SHIRT_PALETTE[(m + 4) % QUEUE_SHIRT_PALETTE.length]
          );
        }
      }
    }

    this.crowdMesh.count = idx;
    this.crowdMesh.instanceMatrix.needsUpdate = true;
    if (this.crowdMesh.instanceColor) {
      this.crowdMesh.instanceColor.needsUpdate = true;
    }
  }

  private switchClip(inst: AnimatedPedestrianInstance, next: 'walk' | 'idle'): void {
    if (inst.currentClip === next) return;
    inst.currentClip = next;
    if (next === 'walk' && inst.walkAction) {
      inst.idleAction?.fadeOut(0.18);
      inst.walkAction.reset().fadeIn(0.18).play();
    } else if (next === 'idle' && inst.idleAction) {
      inst.walkAction?.fadeOut(0.18);
      inst.idleAction.reset().fadeIn(0.18).play();
    }
  }

  public dispose(): void {
    const all = [...this.walkers.values(), ...this.queueCharacters];
    for (const inst of all) {
      inst.mixer.stopAllAction();
      inst.root.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
    }
    this.crowdMesh.dispose();
    this.crowdGeo.dispose();
    this.crowdMat.dispose();
    this.sharedCharMaterial.dispose();
    this.walkers.clear();
    this.queueCharacters.length = 0;
  }
}

/**
 * Builds a clean, low-poly stylized commuter figure (legs + torso + head) with vertex colors
 * so `InstancedMesh.setColorAt()` tints each commuter's shirt cleanly while keeping dark trousers
 * and natural skin tones in a SINGLE draw call.
 */
function buildInstancedCommuterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    colorHex: string
  ) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const pos = g.getAttribute('position');
    const col = new THREE.Color(colorHex);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', pos);
    clean.setAttribute('normal', g.getAttribute('normal'));
    clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.dispose();
    parts.push(clean);
  };

  // Legs (dark denim/slate trousers)
  addBox(0.16, 0.68, 0.16, -0.09, 0.34, 0, '#2B3542');
  addBox(0.16, 0.68, 0.16, 0.09, 0.34, 0, '#2B3542');
  // Torso (white base -> tinted vibrantly by per-instance shirt color!)
  addBox(0.40, 0.58, 0.24, 0, 0.96, 0, '#FFFFFF');
  // Head (warm natural skin tone)
  addBox(0.24, 0.26, 0.24, 0, 1.38, 0, '#6E452C');

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.BoxGeometry(0.35, 1.5, 0.35);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
