import * as THREE from 'three';
import { getStructureDefinition } from '../../../construction/catalog';
import {
  getRotatedFootprint,
  type PlacedStructure,
  type RotationDeg,
} from '../../../construction/manager';
import type { ModelAssetKey } from '../assets/assetRegistry';
import { gridToWorld3D, TILE_METERS } from '../coords';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import {
  buildBatchedStaticEnvironment,
  disposeBatchedStaticGroup,
  type StaticModelPlacement,
} from './staticEnvironmentBatcher';

export interface BuildPreviewState3D {
  active: boolean;
  definitionId: string | null;
  originX: number;
  originY: number;
  rotationDeg: RotationDeg;
  valid: boolean;
}

interface StructureMeta3D {
  id: string;
  worldCenter: THREE.Vector3;
  footprintWidth: number;
  footprintDepth: number;
}

interface HitVolume3D {
  kind: 'rank' | 'structure';
  id: string;
  box: THREE.Box3;
}

export interface InfrastructurePickHit {
  kind: 'rank' | 'structure';
  id: string;
  distance: number;
}

/**
 * Manages all player-driven 3D world evolution:
 *  1. Central Commuter Rank Level 1 -> Level 2 -> Level 3 modular model swapping
 *  2. Player-constructed structures (Construction Site scaffolding -> Operational 3D model)
 *  3. Real-time 3D translucent Construction Placement Ghost (Green valid / Red invalid)
 *
 * Draw-call architecture (KE-D2 optimization):
 * Combines the Central Commuter Rank (L1/L2/L3) and all placed player structures into a
 * single static material-batched group (`buildBatchedStaticEnvironment`), rebuilding only
 * when rank level or structure state/membership changes. Individual entity raycast picking
 * is preserved with zero extra meshes via exact transformed 3D `Box3` hit volumes.
 */
export class ConstructionRenderer3D {
  private readonly scene: THREE.Scene;
  private readonly assets: LoadedAssetBundle;

  private readonly infrastructureGroup = new THREE.Group();
  private batchedInfrastructureRoot: THREE.Group | null = null;
  private lastWorldSignature = '';
  private readonly structureMeta = new Map<string, StructureMeta3D>();
  private hitVolumes: HitVolume3D[] = [];
  private readonly modelLocalBoundsCache = new WeakMap<THREE.Object3D, THREE.Box3>();
  private readonly rayHitPoint = new THREE.Vector3();

  private readonly ghostGroup = new THREE.Group();
  private ghostSignature = '';
  private ghostValidMat: THREE.MeshStandardMaterial;
  private ghostInvalidMat: THREE.MeshStandardMaterial;
  private ghostBorderMatValid: THREE.MeshBasicMaterial;
  private ghostBorderMatInvalid: THREE.MeshBasicMaterial;
  private ghostModelMeshes: THREE.Mesh[] = [];
  private ghostBorderMesh: THREE.Mesh | null = null;

  constructor(scene: THREE.Scene, assets: LoadedAssetBundle) {
    this.scene = scene;
    this.assets = assets;

    this.infrastructureGroup.name = 'PlayerInfrastructureBatched3D';
    this.ghostGroup.name = 'ConstructionPlacementGhost3D';
    this.ghostGroup.visible = false;

    this.ghostValidMat = new THREE.MeshStandardMaterial({
      color: '#2ECC71',
      emissive: '#1B8A4A',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.56,
      roughness: 0.4,
      depthWrite: false,
    });
    this.ghostInvalidMat = new THREE.MeshStandardMaterial({
      color: '#E74C3C',
      emissive: '#9B241A',
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.56,
      roughness: 0.4,
      depthWrite: false,
    });
    this.ghostBorderMatValid = new THREE.MeshBasicMaterial({
      color: '#34D399',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.ghostBorderMatInvalid = new THREE.MeshBasicMaterial({
      color: '#F87171',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });

    this.scene.add(this.infrastructureGroup);
    this.scene.add(this.ghostGroup);
  }

  /**
   * Syncs Central Rank Level (1/2/3) and all player-built structures into one unified static batch.
   * Returns true if world infrastructure changed (so shadow map & pick volumes refresh).
   */
  public sync(
    rankLevel: 1 | 2 | 3,
    structures: readonly PlacedStructure[]
  ): boolean {
    const structSig = structures
      .map((s) => `${s.instanceId}:${s.structureId}:${s.gridX},${s.gridY}:${s.rotationDeg}:${s.state}:${s.level}`)
      .join('|');
    const worldSig = `L${rankLevel}#${structSig}`;
    if (worldSig === this.lastWorldSignature) {
      return false;
    }

    this.lastWorldSignature = worldSig;
    this.rebuildUnifiedInfrastructure(rankLevel, structures);
    return true;
  }

  private rebuildUnifiedInfrastructure(
    rankLevel: 1 | 2 | 3,
    structures: readonly PlacedStructure[]
  ): void {
    if (this.batchedInfrastructureRoot) {
      this.infrastructureGroup.remove(this.batchedInfrastructureRoot);
      disposeBatchedStaticGroup(this.batchedInfrastructureRoot);
      this.batchedInfrastructureRoot = null;
    }
    this.structureMeta.clear();
    this.hitVolumes = [];

    const placements: StaticModelPlacement[] = [];

    // 1. Central Commuter Rank (Level 1 / 2 / 3)
    const rankModelKey: ModelAssetKey =
      rankLevel === 1
        ? 'rankLvl1Basic'
        : rankLevel === 2
          ? 'harareCentralRank'
          : 'rankLvl3Terminal';
    const rankPos = gridToWorld3D(8.5, 6.95, 0.02);
    const rankSource = this.assets.models[rankModelKey].scene;
    placements.push({
      sourceRoot: rankSource,
      position: rankPos,
      rotYDeg: 0,
      scale: 1,
    });
    this.hitVolumes.push({
      kind: 'rank',
      id: 'rank-harare-central',
      box: this.computeWorldBox(rankSource, rankPos, 0, new THREE.Vector3(1, 1, 1)),
    });

    // 2. All Player-Constructed Structures (operational + under_construction)
    for (const s of structures) {
      const def = getStructureDefinition(s.structureId);
      const footprint = def
        ? getRotatedFootprint(def, s.rotationDeg)
        : { width: 1, depth: 1 };

      const centerGx = s.gridX + footprint.width / 2;
      const centerGy = s.gridY + footprint.depth / 2;
      const worldCenter = gridToWorld3D(centerGx, centerGy, 0.16);
      const rotYDeg = -s.rotationDeg;

      let sourceRoot: THREE.Object3D;
      let scaleVec: THREE.Vector3;

      if (s.state === 'under_construction') {
        sourceRoot = this.assets.models.constructionSite.scene;
        const sx = Math.max(0.65, (footprint.width * TILE_METERS) / 7.2);
        const sz = Math.max(0.65, (footprint.depth * TILE_METERS) / 7.2);
        scaleVec = new THREE.Vector3(sx, 1.0, sz);
      } else {
        const assetKey = (def?.modelAssetKey ?? 'structKiosk') as ModelAssetKey;
        const modelGltf = this.assets.models[assetKey] ?? this.assets.models.structKiosk;
        sourceRoot = modelGltf.scene;
        scaleVec =
          s.level >= 2
            ? new THREE.Vector3(1.04, 1.08, 1.04)
            : new THREE.Vector3(1, 1, 1);
      }

      placements.push({
        sourceRoot,
        position: worldCenter,
        rotYDeg,
        scaleVec,
      });

      this.structureMeta.set(s.instanceId, {
        id: s.instanceId,
        worldCenter,
        footprintWidth: footprint.width,
        footprintDepth: footprint.depth,
      });

      this.hitVolumes.push({
        kind: 'structure',
        id: s.instanceId,
        box: this.computeWorldBox(sourceRoot, worldCenter, rotYDeg, scaleVec),
      });
    }

    const batched = buildBatchedStaticEnvironment(
      placements,
      `PlayerInfrastructure_L${rankLevel}_S${structures.length}`
    );
    this.infrastructureGroup.add(batched);
    this.batchedInfrastructureRoot = batched;
  }

  private getModelLocalBounds(sourceRoot: THREE.Object3D): THREE.Box3 {
    const cached = this.modelLocalBoundsCache.get(sourceRoot);
    if (cached) return cached;
    sourceRoot.updateMatrixWorld(true);
    const rootInv = sourceRoot.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const localMat = new THREE.Matrix4();
    const meshBox = new THREE.Box3();

    sourceRoot.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || !child.geometry) return;
      if (!child.geometry.boundingBox) {
        child.geometry.computeBoundingBox();
      }
      if (!child.geometry.boundingBox) return;
      localMat.copy(rootInv).multiply(child.matrixWorld);
      meshBox.copy(child.geometry.boundingBox).applyMatrix4(localMat);
      box.union(meshBox);
    });

    if (box.isEmpty()) {
      box.set(new THREE.Vector3(-1.5, 0, -1.5), new THREE.Vector3(1.5, 3, 1.5));
    }
    this.modelLocalBoundsCache.set(sourceRoot, box);
    return box;
  }

  private computeWorldBox(
    sourceRoot: THREE.Object3D,
    position: THREE.Vector3,
    rotYDeg: number,
    scaleVec: THREE.Vector3
  ): THREE.Box3 {
    const localBox = this.getModelLocalBounds(sourceRoot);
    const quat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      THREE.MathUtils.degToRad(rotYDeg)
    );
    const mat = new THREE.Matrix4().compose(position, quat, scaleVec);
    return localBox.clone().applyMatrix4(mat);
  }

  /**
   * Intersects a world ray against exact Central Rank and placed-structure 3D bounding volumes,
   * preserving full click-to-inspect behavior with zero extra meshes or draw calls.
   */
  public pickRay(ray: THREE.Ray): InfrastructurePickHit | null {
    let closest: InfrastructurePickHit | null = null;
    for (const vol of this.hitVolumes) {
      const hit = ray.intersectBox(vol.box, this.rayHitPoint);
      if (!hit) continue;
      const distance = ray.origin.distanceTo(hit);
      if (!closest || distance < closest.distance) {
        closest = {
          kind: vol.kind,
          id: vol.id,
          distance,
        };
      }
    }
    return closest;
  }

  public updateGhost(preview: BuildPreviewState3D | null): void {
    if (!preview || !preview.active || !preview.definitionId) {
      this.ghostGroup.visible = false;
      return;
    }

    const def = getStructureDefinition(preview.definitionId);
    if (!def) {
      this.ghostGroup.visible = false;
      return;
    }

    const footprint = getRotatedFootprint(def, preview.rotationDeg);
    const centerGx = preview.originX + footprint.width / 2;
    const centerGy = preview.originY + footprint.depth / 2;
    const worldPos = gridToWorld3D(centerGx, centerGy, 0.18);

    const sig = `${def.id}|${def.footprintWidth}x${def.footprintDepth}`;
    if (this.ghostSignature !== sig) {
      this.rebuildGhostGeometry(def.modelAssetKey as ModelAssetKey, def.footprintWidth, def.footprintDepth);
      this.ghostSignature = sig;
    }

    this.ghostGroup.visible = true;
    this.ghostGroup.position.copy(worldPos);
    this.ghostGroup.rotation.y = -THREE.MathUtils.degToRad(preview.rotationDeg);

    const activeMeshMat = preview.valid ? this.ghostValidMat : this.ghostInvalidMat;
    for (const m of this.ghostModelMeshes) {
      m.material = activeMeshMat;
    }
    if (this.ghostBorderMesh) {
      this.ghostBorderMesh.material = preview.valid
        ? this.ghostBorderMatValid
        : this.ghostBorderMatInvalid;
    }
  }

  private rebuildGhostGeometry(
    assetKey: ModelAssetKey,
    baseWidthTiles: number,
    baseDepthTiles: number
  ): void {
    if (this.ghostBorderMesh) {
      this.ghostBorderMesh.geometry.dispose();
      this.ghostBorderMesh = null;
    }
    this.ghostGroup.clear();
    this.ghostModelMeshes = [];

    const modelGltf = this.assets.models[assetKey] ?? this.assets.models.structKiosk;
    const clone = modelGltf.scene.clone(true);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = false;
        child.receiveShadow = false;
        child.material = this.ghostValidMat;
        this.ghostModelMeshes.push(child);
      }
    });
    this.ghostGroup.add(clone);

    const padW = baseWidthTiles * TILE_METERS - 0.14;
    const padD = baseDepthTiles * TILE_METERS - 0.14;
    const padGeo = new THREE.PlaneGeometry(padW, padD);
    const pad = new THREE.Mesh(padGeo, this.ghostBorderMatValid);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.04;
    this.ghostGroup.add(pad);
    this.ghostBorderMesh = pad;
  }

  public getStructureWorldPosition(structureId: string): THREE.Vector3 | null {
    return this.structureMeta.get(structureId)?.worldCenter.clone() ?? null;
  }

  public getStructureFootprintRadius(structureId: string): number {
    const inst = this.structureMeta.get(structureId);
    if (!inst) return 1.2;
    return Math.max(inst.footprintWidth, inst.footprintDepth) * 0.85;
  }

  public dispose(): void {
    if (this.batchedInfrastructureRoot) {
      this.infrastructureGroup.remove(this.batchedInfrastructureRoot);
      disposeBatchedStaticGroup(this.batchedInfrastructureRoot);
      this.batchedInfrastructureRoot = null;
    }
    if (this.ghostBorderMesh) {
      this.ghostBorderMesh.geometry.dispose();
    }
    this.ghostValidMat.dispose();
    this.ghostInvalidMat.dispose();
    this.ghostBorderMatValid.dispose();
    this.ghostBorderMatInvalid.dispose();
    this.infrastructureGroup.clear();
    this.ghostGroup.clear();
    this.structureMeta.clear();
    this.hitVolumes = [];
  }
}
