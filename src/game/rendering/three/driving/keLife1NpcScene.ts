import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { RankNpcAgent } from '../../../driving/rankNpcSimulation';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { sampleHarareElevationMeters } from '../../../world/harareElevation';

/**
 * KE-LIFE1 Lane F — instanced presentation for rank street-life NPCs.
 * -------------------------------------------------------------------
 * Presentation only: the authoritative roles, density and placement come from
 * `rankNpcSimulation.ts`. This renderer bakes the EXISTING first-party licensed
 * `char_commuter_rigged.glb` into one vertex-coloured idle geometry and one
 * baked "Walk" pose. Both are drawn as GPU InstancedMesh pools (<= 2 draw calls
 * for the whole NPC population) with explicit distance/frustum-style culling and
 * a full `dispose()`. No primitive placeholder people are ever created.
 *
 * This module is deliberately NOT wired into `harareDrivingScene.ts`; the
 * orchestrator performs that integration seam after independent verification.
 */

export interface KeLife1NpcSceneOptions {
  /** Hard per-pose instance capacity. */
  maxInstances?: number;
  /** Distance culling radius in metres. */
  visibleRadiusMeters?: number;
  /** Optional uniform model scale; defaults to 1 (authored GLB is 1:1 metres). */
  scale?: number;
}

type NpcPoseKind = 'idle' | 'walk';

interface NpcPool {
  pose: NpcPoseKind;
  mesh: THREE.InstancedMesh;
}

function materialVertexColor(material: THREE.Material | THREE.Material[] | undefined): THREE.Color {
  const first = Array.isArray(material) ? material[0] : material;
  if (
    first instanceof THREE.MeshStandardMaterial ||
    first instanceof THREE.MeshLambertMaterial ||
    first instanceof THREE.MeshPhongMaterial
  ) {
    return new THREE.Color(
      Math.min(1, first.color.r * 1.3 + 0.015),
      Math.min(1, first.color.g * 1.3 + 0.015),
      Math.min(1, first.color.b * 1.3 + 0.015)
    );
  }
  return new THREE.Color('#D9B38C');
}

/**
 * Bakes the licensed rigged commuter GLB into a static, GPU-instancable pose.
 * The walk variant samples the authored `Walk` clip once at quarter-cycle and
 * CPU-skins the 384-ish vertices; no runtime skeletal shader work is required.
 */
function bakeCommuterPose(assets: LoadedAssetBundle, pose: NpcPoseKind): THREE.BufferGeometry | null {
  const model = assets.models?.charCommuterRigged;
  if (!model?.scene) return null;

  const root = cloneSkinnedScene(model.scene);
  root.updateMatrixWorld(true);

  if (pose === 'walk') {
    const clip = model.animations?.find((a) => a.name === 'Walk');
    if (clip) {
      const mixer = new THREE.AnimationMixer(root);
      const action = mixer.clipAction(clip);
      action.play();
      mixer.update(0.26);
      root.updateMatrixWorld(true);
      root.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh) child.skeleton.update();
      });
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    }
  }

  const pieces: THREE.BufferGeometry[] = [];
  const vertex = new THREE.Vector3();

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.geometry) return;
    const source = child.geometry;
    const expanded = source.index ? source.toNonIndexed() : source.clone();
    const posAttr = expanded.getAttribute('position');
    if (!posAttr) {
      expanded.dispose();
      return;
    }

    const positions = new Float32Array(posAttr.count * 3);
    const colors = new Float32Array(posAttr.count * 3);
    const skinned = child instanceof THREE.SkinnedMesh;
    const skinIndices = expanded.getAttribute('skinIndex');
    const bones = skinned ? child.skeleton.bones : [];
    let maxBoneIndex = -1;
    if (skinned && skinIndices && bones.length > 0) {
      for (let i = 0; i < skinIndices.count; i += 1) {
        maxBoneIndex = Math.max(
          maxBoneIndex,
          skinIndices.getX(i),
          skinIndices.getY(i),
          skinIndices.getZ(i),
          skinIndices.getW(i)
        );
      }
    }
    // Some authored GLB skins contain indices beyond the cloned skeleton array.
    // In that case keep the genuine authored rest pose rather than throwing at runtime.
    let canApplyBones =
      skinned && pose === 'walk' && Boolean(skinIndices) && bones.length > 0 && maxBoneIndex < bones.length;

    for (let i = 0; i < posAttr.count; i += 1) {
      vertex.fromBufferAttribute(posAttr, i);
      if (canApplyBones) {
        try {
          (child as THREE.SkinnedMesh).applyBoneTransform(i, vertex);
        } catch {
          canApplyBones = false;
        }
      }
      vertex.applyMatrix4(child.matrixWorld);
      positions[i * 3] = vertex.x;
      positions[i * 3 + 1] = vertex.y;
      positions[i * 3 + 2] = vertex.z;
    }

    const groups = expanded.groups;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    if (groups.length > 0) {
      for (const group of groups) {
        const color = materialVertexColor(materials[group.materialIndex ?? 0]);
        const end = Math.min(posAttr.count, group.start + group.count);
        for (let i = group.start; i < end; i += 1) {
          colors[i * 3] = color.r;
          colors[i * 3 + 1] = color.g;
          colors[i * 3 + 2] = color.b;
        }
      }
    } else {
      const color = materialVertexColor(materials[0]);
      for (let i = 0; i < posAttr.count; i += 1) {
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }
    }

    const baked = new THREE.BufferGeometry();
    baked.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    baked.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    baked.computeVertexNormals();
    pieces.push(baked);
    expanded.dispose();
  });

  if (pieces.length === 0) return null;
  const merged = mergeGeometries(pieces, false);
  for (const piece of pieces) piece.dispose();
  return merged;
}

export class KeLife1NpcScene {
  public readonly root = new THREE.Group();
  public lastVisibleCount = 0;
  public lastDrawCalls = 0;

  private readonly pools: NpcPool[] = [];
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly material: THREE.MeshLambertMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly capacity: number;
  private readonly visibleRadius: number;
  private readonly scale: number;
  private disposed = false;

  constructor(assets: LoadedAssetBundle, options: KeLife1NpcSceneOptions = {}) {
    this.capacity = Math.max(1, Math.min(96, options.maxInstances ?? 48));
    this.visibleRadius = Math.max(20, options.visibleRadiusMeters ?? 260);
    this.scale = Math.max(0.1, options.scale ?? 1);
    this.root.name = 'KeLife1StreetLifeNpcs';

    this.material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });

    const idleGeo = bakeCommuterPose(assets, 'idle');
    if (idleGeo) this.ownedGeometries.push(idleGeo);
    const walkGeo = bakeCommuterPose(assets, 'walk');
    if (walkGeo && walkGeo !== idleGeo) this.ownedGeometries.push(walkGeo);

    if (idleGeo) {
      this.addPool('idle', idleGeo);
    }
    // If the GLB has no Walk clip, both poses share the idle pool — no fake boxes.
    if (walkGeo && walkGeo !== idleGeo) {
      this.addPool('walk', walkGeo);
    }
  }

  /**
   * Repositions instanced NPCs from the deterministic simulation view.
   * Pass `tanHalfHorizFov` to additionally cull outside the camera cone.
   */
  public update(
    agents: readonly RankNpcAgent[],
    cameraX: number,
    cameraZ: number,
    cameraHeadingRad?: number,
    tanHalfHorizFov?: number
  ): void {
    if (this.disposed) return;
    const counts = new Map<NpcPool, number>();
    const radiusSq = this.visibleRadius * this.visibleRadius;
    const useCone =
      cameraHeadingRad !== undefined &&
      tanHalfHorizFov !== undefined &&
      Number.isFinite(cameraHeadingRad) &&
      Number.isFinite(tanHalfHorizFov);
    const sinH = useCone ? Math.sin(cameraHeadingRad!) : 0;
    const cosH = useCone ? Math.cos(cameraHeadingRad!) : 1;

    for (const agent of agents) {
      const dx = agent.x - cameraX;
      const dz = agent.z - cameraZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > radiusSq) continue;
      if (useCone) {
        const forward = dx * sinH + dz * cosH;
        if (forward < -14) continue;
        if (forward > 0) {
          const lateral = Math.abs(dx * cosH - dz * sinH);
          if (lateral > forward * tanHalfHorizFov! + 4) continue;
        }
      }

      const pool =
        agent.pose === 'walk'
          ? this.pools.find((p) => p.pose === 'walk') ?? this.pools[0]
          : this.pools.find((p) => p.pose === 'idle') ?? this.pools[0];
      if (!pool) continue;
      const index = counts.get(pool) ?? 0;
      if (index >= this.capacity) continue;

      this.dummy.position.set(agent.x, sampleHarareElevationMeters(agent.x, agent.z), agent.z);
      this.dummy.rotation.set(0, agent.headingRad, 0);
      this.dummy.scale.setScalar(this.scale);
      this.dummy.updateMatrix();
      pool.mesh.setMatrixAt(index, this.dummy.matrix);
      this.tint.set(agent.tintHex || '#FFFFFF');
      pool.mesh.setColorAt(index, this.tint);
      counts.set(pool, index + 1);
    }

    let visible = 0;
    let drawCalls = 0;
    for (const pool of this.pools) {
      const count = counts.get(pool) ?? 0;
      pool.mesh.count = count;
      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
      pool.mesh.visible = count > 0;
      visible += count;
      if (count > 0) drawCalls += 1;
    }
    this.lastVisibleCount = visible;
    this.lastDrawCalls = drawCalls;
  }

  /** Idempotent release of all instanced buffers, owned geometries and material. */
  public dispose(): void {
    if (this.disposed) return;
    for (const pool of this.pools) {
      this.root.remove(pool.mesh);
      pool.mesh.dispose();
    }
    this.pools.length = 0;
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedGeometries.length = 0;
    this.material.dispose();
    this.root.clear();
    this.lastVisibleCount = 0;
    this.lastDrawCalls = 0;
    this.disposed = true;
  }

  private addPool(pose: NpcPoseKind, geometry: THREE.BufferGeometry): void {
    const mesh = new THREE.InstancedMesh(geometry, this.material, this.capacity);
    mesh.name = `KeLife1StreetLife_${pose}`;
    mesh.count = 0;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // explicit deterministic distance/cone cull in update()
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(mesh);
    this.pools.push({ pose, mesh });
  }
}
