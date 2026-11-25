import * as THREE from 'three';
import type { GridPoint } from '../../../simulation/types';
import { gridToWorld3D, world3DToGrid } from '../coords';

export interface SelectionState3D {
  kind: 'vehicle' | 'rank' | 'structure' | 'route' | null;
  id: string | null;
}

/**
 * Handles Three.js Raycaster picking of Kombis, the Harare Central Commuter Rank,
 * and player-built structures, plus ground-plane grid picking for 3D construction mode.
 */
export class RaycastSelector3D {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.16);
  private readonly groundHit = new THREE.Vector3();

  private readonly ringMesh: THREE.Mesh;
  private readonly routeGroup = new THREE.Group();
  private lastRouteKey = '';

  constructor(scene: THREE.Scene) {
    const ringGeo = new THREE.RingGeometry(2.4, 2.85, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#F2B84B',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.06;
    this.ringMesh.visible = false;
    scene.add(this.ringMesh);

    this.routeGroup.name = 'SelectedRouteRibbon3D';
    scene.add(this.routeGroup);
  }

  public pick(
    clientX: number,
    clientY: number,
    canvasRect: DOMRect,
    camera: THREE.Camera,
    pickables: THREE.Object3D[],
    extraRayPick?: (ray: THREE.Ray) => { kind: 'rank' | 'structure'; id: string; distance: number } | null
  ): SelectionState3D {
    this.ndc.x = ((clientX - canvasRect.left) / Math.max(1, canvasRect.width)) * 2 - 1;
    this.ndc.y = -((clientY - canvasRect.top) / Math.max(1, canvasRect.height)) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, camera);
    const hits = this.raycaster.intersectObjects(pickables, true);

    let best: { kind: 'vehicle' | 'rank' | 'structure'; id: string; distance: number } | null = null;

    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (cur.userData?.selectableKind && cur.userData?.selectableId) {
          best = {
            kind: cur.userData.selectableKind as 'vehicle' | 'rank' | 'structure',
            id: cur.userData.selectableId as string,
            distance: hit.distance,
          };
          break;
        }
        cur = cur.parent;
      }
      if (best) break;
    }

    const extraHit = extraRayPick ? extraRayPick(this.raycaster.ray) : null;
    if (extraHit && (!best || extraHit.distance < best.distance)) {
      return { kind: extraHit.kind, id: extraHit.id };
    }
    if (best) {
      return { kind: best.kind, id: best.id };
    }
    return { kind: null, id: null };
  }

  /**
   * Intersects pointer ray with the Harare urban ground plane (Y = 0.16m)
   * and returns floored integer grid coordinates `(x, y)` for 3D construction placement.
   */
  public pickGroundTile(
    clientX: number,
    clientY: number,
    canvasRect: DOMRect,
    camera: THREE.Camera
  ): { x: number; y: number } | null {
    this.ndc.x = ((clientX - canvasRect.left) / Math.max(1, canvasRect.width)) * 2 - 1;
    this.ndc.y = -((clientY - canvasRect.top) / Math.max(1, canvasRect.height)) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.groundHit);
    if (!hit) return null;

    const g = world3DToGrid(this.groundHit);
    return {
      x: Math.floor(g.x),
      y: Math.floor(g.y),
    };
  }

  public updateVisuals(
    selection: SelectionState3D,
    vehicleWorldPos: THREE.Vector3 | null,
    rankWorldPos: THREE.Vector3,
    structureWorldPos: THREE.Vector3 | null,
    structureScale: number,
    routeWaypoints: readonly GridPoint[] | null,
    routeColor: string,
    elapsedSeconds: number
  ): void {
    const pulse = 1 + Math.sin(elapsedSeconds * 5) * 0.06;

    if (selection.kind === 'vehicle' && vehicleWorldPos) {
      this.ringMesh.visible = true;
      this.ringMesh.position.set(vehicleWorldPos.x, 0.07, vehicleWorldPos.z);
      this.ringMesh.scale.set(pulse, pulse, 1);
      this.syncRouteRibbon(routeWaypoints, routeColor);
    } else if (selection.kind === 'rank') {
      this.ringMesh.visible = true;
      this.ringMesh.position.set(rankWorldPos.x, 0.25, rankWorldPos.z);
      this.ringMesh.scale.set(3.2 * pulse, 1.5 * pulse, 1);
      this.clearRouteRibbon();
    } else if (selection.kind === 'structure' && structureWorldPos) {
      this.ringMesh.visible = true;
      this.ringMesh.position.set(structureWorldPos.x, 0.22, structureWorldPos.z);
      this.ringMesh.scale.set(structureScale * pulse, structureScale * pulse, 1);
      this.clearRouteRibbon();
    } else {
      this.ringMesh.visible = false;
      this.clearRouteRibbon();
    }
  }

  private syncRouteRibbon(
    waypoints: readonly GridPoint[] | null,
    colorHex: string
  ): void {
    if (!waypoints || waypoints.length < 2) {
      this.clearRouteRibbon();
      return;
    }
    const key = `${colorHex}:${waypoints.length}:${waypoints[0].x}`;
    if (key === this.lastRouteKey) return;
    this.clearRouteRibbon();
    this.lastRouteKey = key;

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
    });

    for (let i = 0; i < waypoints.length; i += 1) {
      const a = gridToWorld3D(waypoints[i].x, waypoints[i].y, 0.045);
      const b = gridToWorld3D(
        waypoints[(i + 1) % waypoints.length].x,
        waypoints[(i + 1) % waypoints.length].y,
        0.045
      );
      const segVec = new THREE.Vector3().subVectors(b, a);
      const len = segVec.length();
      if (len < 0.1) continue;

      const geo = new THREE.BoxGeometry(0.42, 0.03, len);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(a).addScaledVector(segVec, 0.5);
      mesh.rotation.y = Math.atan2(segVec.x, segVec.z);
      this.routeGroup.add(mesh);
    }
  }

  private clearRouteRibbon(): void {
    if (this.routeGroup.children.length === 0) return;
    const disposedMats = new Set<THREE.Material>();
    for (const child of this.routeGroup.children) {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (child.material instanceof THREE.Material && !disposedMats.has(child.material)) {
          child.material.dispose();
          disposedMats.add(child.material);
        }
      }
    }
    this.routeGroup.clear();
    this.lastRouteKey = '';
  }

  public dispose(): void {
    this.clearRouteRibbon();
    this.ringMesh.geometry.dispose();
    (this.ringMesh.material as THREE.Material).dispose();
  }
}
