import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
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
}

const BAG_PALETTE = ['#B84A32', '#2D6A4F', '#1D2C44', '#8B5A2B', '#C98A2B'];
const HAIR_PALETTE = ['#151210', '#1E1815', '#2A211C'];
const MAX_ACTIVE_WALKERS = 8;

/**
 * Manages rigged, skeletal-animated 3D pedestrians & queuing rank passengers
 * cloned from `char_commuter_rigged.glb`.
 *
 * Draw-call optimization (KE-D1): glTF splits Blender's multi-material skinned character
 * into 6 sibling SkinnedMesh primitives sharing the same Armature skeleton. Merging all
 * 6 sibling primitives into ONE vertex-colored SkinnedMesh cuts draw calls from 6 -> 1
 * per animated skeletal character!
 */
export class PedestrianSystem3D {
  private readonly group = new THREE.Group();
  private readonly walkers = new Map<string, AnimatedPedestrianInstance>();
  private readonly queueCharacters: AnimatedPedestrianInstance[] = [];
  private readonly baseGltf: GLTF;
  private readonly sharedCharMaterial: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, characterGltf: GLTF) {
    this.baseGltf = characterGltf;
    this.sharedCharMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.group.name = 'HararePedestrians3D';
    scene.add(this.group);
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

    // 2. Spawn 6 animated queuing commuters waiting inside Central Rank Bays 1, 2, 3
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

    // Collect all sibling SkinnedMeshes (glTF splits multi-material Blender meshes into separate SkinnedMeshes!)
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

        // Remove redundant sibling SkinnedMeshes so this character renders in EXACTLY 1 draw call!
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
    pedestrians: readonly PedestrianAgent[],
    dtSeconds: number,
    simSpeed: number,
    paused: boolean
  ): void {
    const animDt = paused ? 0 : dtSeconds * Math.min(2.2, Math.max(0.85, simSpeed * 0.75));

    for (const ped of pedestrians) {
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

    for (const q of this.queueCharacters) {
      q.mixer.update(paused ? 0 : dtSeconds);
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
    this.sharedCharMaterial.dispose();
    this.walkers.clear();
    this.queueCharacters.length = 0;
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
