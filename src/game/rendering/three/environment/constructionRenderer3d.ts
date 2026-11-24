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
import { buildBatchedStaticEnvironment } from './staticEnvironmentBatcher';

export interface BuildPreviewState3D {
  active: boolean;
  definitionId: string | null;
  originX: number;
  originY: number;
  rotationDeg: RotationDeg;
  valid: boolean;
}

interface MountedStructure3D {
  id: string;
  signature: string;
  root: THREE.Group;
  worldCenter: THREE.Vector3;
  footprintWidth: number;
  footprintDepth: number;
}

/**
 * Manages all player-driven 3D world evolution:
 *  1. Central Commuter Rank Level 1 -> Level 2 -> Level 3 modular model swapping
 *  2. Player-constructed structures (Construction Site scaffolding -> Operational 3D model)
 *  3. Real-time 3D translucent Construction Placement Ghost (Green valid / Red invalid)
 */
export class ConstructionRenderer3D {
  private readonly scene: THREE.Scene;
  private readonly assets: LoadedAssetBundle;

  private readonly rankGroup = new THREE.Group();
  private currentRankLevel: 0 | 1 | 2 | 3 = 0;
  private rankRoot: THREE.Object3D | null = null;

  private readonly structuresGroup = new THREE.Group();
  private readonly mountedStructures = new Map<string, MountedStructure3D>();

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

    this.rankGroup.name = 'DynamicCentralRank3D';
    this.structuresGroup.name = 'PlayerStructures3D';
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

    this.scene.add(this.rankGroup);
    this.scene.add(this.structuresGroup);
    this.scene.add(this.ghostGroup);
  }

  /**
   * Syncs Central Rank Level (1/2/3) and all player-built structures.
   * Returns true if pickable objects changed (so HarareThreeScene updates Raycaster list).
   */
  public sync(
    rankLevel: 1 | 2 | 3,
    structures: readonly PlacedStructure[]
  ): boolean {
    let pickablesChanged = false;

    // 1. Central Rank visual level swap
    if (this.currentRankLevel !== rankLevel) {
      this.mountCentralRank(rankLevel);
      pickablesChanged = true;
    }

    // 2. Sync dynamic placed structures
    const seenIds = new Set<string>();
    for (const s of structures) {
      seenIds.add(s.instanceId);
      const sig = `${s.structureId}|${s.gridX}|${s.gridY}|${s.rotationDeg}|${s.state}|${s.level}`;
      const existing = this.mountedStructures.get(s.instanceId);

      if (!existing || existing.signature !== sig) {
        if (existing) {
          this.structuresGroup.remove(existing.root);
          this.mountedStructures.delete(s.instanceId);
        }
        const mounted = this.createMountedStructure(s, sig);
        this.structuresGroup.add(mounted.root);
        this.mountedStructures.set(s.instanceId, mounted);
        pickablesChanged = true;
      }
    }

    // Remove demolished structures
    for (const [id, inst] of this.mountedStructures.entries()) {
      if (!seenIds.has(id)) {
        this.structuresGroup.remove(inst.root);
        this.mountedStructures.delete(id);
        pickablesChanged = true;
      }
    }

    return pickablesChanged;
  }

  private mountCentralRank(level: 1 | 2 | 3): void {
    this.rankGroup.clear();
    this.currentRankLevel = level;

    const modelKey: ModelAssetKey =
      level === 1
        ? 'rankLvl1Basic'
        : level === 2
          ? 'harareCentralRank'
          : 'rankLvl3Terminal';

    const batched = buildBatchedStaticEnvironment(
      [
        {
          sourceRoot: this.assets.models[modelKey].scene,
          position: gridToWorld3D(8.5, 6.95, 0.02),
          rotYDeg: 0,
          scale: 1,
        },
      ],
      `Landmark_HarareCentralRank_L${level}`
    );

    batched.traverse((child) => {
      child.userData.selectableKind = 'rank';
      child.userData.selectableId = 'rank-harare-central';
    });

    this.rankGroup.add(batched);
    this.rankRoot = batched;
  }

  private createMountedStructure(
    s: PlacedStructure,
    signature: string
  ): MountedStructure3D {
    const def = getStructureDefinition(s.structureId);
    const footprint = def
      ? getRotatedFootprint(def, s.rotationDeg)
      : { width: 1, depth: 1 };

    const centerGx = s.gridX + footprint.width / 2;
    const centerGy = s.gridY + footprint.depth / 2;
    const worldCenter = gridToWorld3D(centerGx, centerGy, 0.16);

    const root = new THREE.Group();
    root.name = `Structure_${s.instanceId}_${s.state}`;
    root.position.copy(worldCenter);
    root.rotation.y = -THREE.MathUtils.degToRad(s.rotationDeg);

    if (s.state === 'under_construction') {
      const siteBatched = buildBatchedStaticEnvironment(
        [
          {
            sourceRoot: this.assets.models.constructionSite.scene,
            position: new THREE.Vector3(0, 0, 0),
          },
        ],
        `Site_${s.instanceId}`
      );
      const sx = Math.max(0.65, (footprint.width * TILE_METERS) / 7.2);
      const sz = Math.max(0.65, (footprint.depth * TILE_METERS) / 7.2);
      siteBatched.scale.set(sx, 1.0, sz);
      root.add(siteBatched);
    } else {
      const assetKey = (def?.modelAssetKey ?? 'structKiosk') as ModelAssetKey;
      const modelGltf = this.assets.models[assetKey] ?? this.assets.models.structKiosk;
      const structBatched = buildBatchedStaticEnvironment(
        [
          {
            sourceRoot: modelGltf.scene,
            position: new THREE.Vector3(0, 0, 0),
          },
        ],
        `Struct_${s.instanceId}`
      );

      if (s.level >= 2) {
        structBatched.scale.set(1.04, 1.08, 1.04);
      }
      root.add(structBatched);
    }

    root.traverse((child) => {
      child.userData.selectableKind = 'structure';
      child.userData.selectableId = s.instanceId;
    });

    return {
      id: s.instanceId,
      signature,
      root,
      worldCenter,
      footprintWidth: footprint.width,
      footprintDepth: footprint.depth,
    };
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
    // Clean previous border geometry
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

    // Crisp translucent ground footprint pad showing exact occupied tiles
    const padW = baseWidthTiles * TILE_METERS - 0.14;
    const padD = baseDepthTiles * TILE_METERS - 0.14;
    const padGeo = new THREE.PlaneGeometry(padW, padD);
    const pad = new THREE.Mesh(padGeo, this.ghostBorderMatValid);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.04;
    this.ghostGroup.add(pad);
    this.ghostBorderMesh = pad;
  }

  public getPickableObjects(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    if (this.rankRoot) {
      list.push(this.rankRoot);
    }
    for (const m of this.mountedStructures.values()) {
      list.push(m.root);
    }
    return list;
  }

  public getStructureWorldPosition(structureId: string): THREE.Vector3 | null {
    return this.mountedStructures.get(structureId)?.worldCenter.clone() ?? null;
  }

  public getStructureFootprintRadius(structureId: string): number {
    const inst = this.mountedStructures.get(structureId);
    if (!inst) return 1.2;
    return Math.max(inst.footprintWidth, inst.footprintDepth) * 0.85;
  }

  public dispose(): void {
    if (this.ghostBorderMesh) {
      this.ghostBorderMesh.geometry.dispose();
    }
    this.ghostValidMat.dispose();
    this.ghostInvalidMat.dispose();
    this.ghostBorderMatValid.dispose();
    this.ghostBorderMatInvalid.dispose();
    this.rankGroup.clear();
    this.structuresGroup.clear();
    this.ghostGroup.clear();
    this.mountedStructures.clear();
  }
}
