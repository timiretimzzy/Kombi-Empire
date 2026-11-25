import * as THREE from 'three';
import {
  resolveRouteDirectionalPath,
  type RouteDefinition,
} from '../../../routes/harareRoutes';
import type { RoadGraph } from '../../../routes/roadGraph';
import type { GridPoint } from '../../../simulation/types';
import { gridToWorld3D } from '../coords';

/**
 * Toggleable 3D Route Corridor Visualization Layer (KE-D2).
 * Renders a selected Harare route directly onto the 3D road network:
 *  - Outbound corridor ribbon + directional chevron arrows (corridor brand color)
 *  - Return corridor ribbon + directional chevron arrows (Kombi Green `#579B4B` on opposite lane)
 *  - Pulsing Origin (CBD Central Rank Bay) and Destination Terminal beacons
 * Batches ribbon segments & directional chevrons via InstancedMesh (~4 draw calls when active, 0 when hidden)
 * and caches by route ID to prevent unnecessary per-frame geometry rebuilds.
 */
export class RouteOverlay3D {
  private readonly group = new THREE.Group();
  private readonly originRing: THREE.Mesh;
  private readonly destRing: THREE.Mesh;
  private readonly originPillar: THREE.Mesh;
  private readonly destPillar: THREE.Mesh;

  private activeRouteId: string | null = null;
  private overlayEnabled = true;
  private dynamicMeshes: THREE.Object3D[] = [];
  private dynamicDisposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'HarareRouteOverlay3D';
    scene.add(this.group);

    const ringGeo = new THREE.RingGeometry(1.15, 1.65, 32);
    const originMat = new THREE.MeshBasicMaterial({
      color: '#E9A13B',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const destMat = new THREE.MeshBasicMaterial({
      color: '#A95637',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });

    this.originRing = new THREE.Mesh(ringGeo, originMat);
    this.originRing.rotation.x = -Math.PI / 2;
    this.originRing.visible = false;

    this.destRing = new THREE.Mesh(ringGeo.clone(), destMat);
    this.destRing.rotation.x = -Math.PI / 2;
    this.destRing.visible = false;

    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.42, 2.2, 12);
    this.originPillar = new THREE.Mesh(
      pillarGeo,
      new THREE.MeshBasicMaterial({
        color: '#E9A13B',
        transparent: true,
        opacity: 0.55,
      })
    );
    this.originPillar.visible = false;

    this.destPillar = new THREE.Mesh(
      pillarGeo.clone(),
      new THREE.MeshBasicMaterial({
        color: '#A95637',
        transparent: true,
        opacity: 0.65,
      })
    );
    this.destPillar.visible = false;

    this.group.add(this.originRing, this.destRing, this.originPillar, this.destPillar);
  }

  public setEnabled(enabled: boolean): void {
    this.overlayEnabled = enabled;
    this.group.visible = enabled;
  }

  public isEnabled(): boolean {
    return this.overlayEnabled;
  }

  public update(
    route: RouteDefinition | null,
    graph: RoadGraph,
    elapsedSeconds: number
  ): void {
    if (!this.overlayEnabled || !route) {
      this.clearDynamic();
      this.activeRouteId = null;
      this.originRing.visible = false;
      this.destRing.visible = false;
      this.originPillar.visible = false;
      this.destPillar.visible = false;
      return;
    }

    if (this.activeRouteId !== route.id) {
      this.rebuildForRoute(route, graph);
    }

    const pulse = 1 + Math.sin(elapsedSeconds * 4.5) * 0.1;
    this.originRing.scale.set(pulse, pulse, 1);
    this.destRing.scale.set(pulse * 1.05, pulse * 1.05, 1);
    this.destPillar.position.y = 1.25 + Math.sin(elapsedSeconds * 3.5) * 0.18;
    this.originPillar.position.y = 1.2 + Math.cos(elapsedSeconds * 3.5) * 0.14;
  }

  private rebuildForRoute(route: RouteDefinition, graph: RoadGraph): void {
    this.clearDynamic();
    this.activeRouteId = route.id;

    const outbound = resolveRouteDirectionalPath(route, 'outbound', graph);
    const ret = resolveRouteDirectionalPath(route, 'return', graph);

    if (!outbound.reachable || !ret.reachable) return;

    // 1. Outbound Ribbon (Corridor Accent Color) & Return Ribbon (Kombi Green on opposite left-hand lane)
    this.buildInstancedRibbon(outbound.polyline, route.corridorColor, 0.062, 0.64);
    this.buildInstancedRibbon(ret.polyline, '#579B4B', 0.054, 0.52);

    // 2. Unified Directional Chevrons for both Outbound + Return legs in a single InstancedMesh
    this.buildUnifiedDirectionalChevrons(
      [
        { polyline: outbound.polyline, elevY: 0.09 },
        { polyline: ret.polyline, elevY: 0.084 },
      ],
      '#FAF5EA'
    );

    // 3. Origin (CBD Rank) & Destination Terminal Beacons
    const originNode = graph.nodeById.get(route.originNodeId);
    const destNode = graph.nodeById.get(route.destinationNodeId);

    if (originNode) {
      const p = gridToWorld3D(originNode.x, originNode.y, 0.09);
      this.originRing.position.set(p.x, 0.09, p.z);
      this.originRing.visible = true;
      this.originPillar.position.set(p.x, 1.2, p.z);
      this.originPillar.visible = true;
    }
    if (destNode) {
      const p = gridToWorld3D(destNode.x, destNode.y, 0.09);
      this.destRing.position.set(p.x, 0.09, p.z);
      this.destRing.visible = true;
      this.destPillar.position.set(p.x, 1.25, p.z);
      this.destPillar.visible = true;
    }
  }

  private buildInstancedRibbon(
    polyline: readonly GridPoint[],
    colorHex: string,
    elevY: number,
    widthMeters: number
  ): void {
    const segMatrices: THREE.Matrix4[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();

    for (let i = 0; i < polyline.length - 1; i += 1) {
      const a = gridToWorld3D(polyline[i].x, polyline[i].y, elevY);
      const b = gridToWorld3D(polyline[i + 1].x, polyline[i + 1].y, elevY);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.08) continue;

      pos.set((a.x + b.x) * 0.5, elevY, (a.z + b.z) * 0.5);
      q.setFromAxisAngle(up, Math.atan2(dx, dz));
      scale.set(widthMeters, 0.032, len + widthMeters * 0.35);
      segMatrices.push(new THREE.Matrix4().compose(pos, q, scale));
    }

    if (segMatrices.length === 0) return;

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.84,
    });
    const inst = new THREE.InstancedMesh(geo, mat, segMatrices.length);
    segMatrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;

    this.group.add(inst);
    this.dynamicMeshes.push(inst);
    this.dynamicDisposables.push(geo, mat);
  }

  private buildUnifiedDirectionalChevrons(
    legs: readonly { polyline: readonly GridPoint[]; elevY: number }[],
    colorHex: string
  ): void {
    const matrices: THREE.Matrix4[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3(1, 1, 1);

    const spacingMeters = 7.5;

    for (const leg of legs) {
      let distSinceLast = 2.0;
      const { polyline, elevY } = leg;
      for (let i = 0; i < polyline.length - 1; i += 1) {
        const a = gridToWorld3D(polyline[i].x, polyline[i].y, elevY);
        const b = gridToWorld3D(polyline[i + 1].x, polyline[i + 1].y, elevY);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.4) continue;

        const yaw = Math.atan2(dx, dz);
        let cursor = spacingMeters - distSinceLast;
        while (cursor < len - 0.6) {
          const t = cursor / len;
          pos.set(a.x + dx * t, elevY, a.z + dz * t);
          q.setFromAxisAngle(up, yaw);
          matrices.push(new THREE.Matrix4().compose(pos, q, scale));
          cursor += spacingMeters;
        }
        distSinceLast = len - (cursor - spacingMeters);
      }
    }

    if (matrices.length === 0) return;

    // Crisp flat arrow triangle pointing along +Z
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.55);
    shape.lineTo(-0.42, -0.35);
    shape.lineTo(0, -0.12);
    shape.lineTo(0.42, -0.35);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
    });

    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;

    this.group.add(inst);
    this.dynamicMeshes.push(inst);
    this.dynamicDisposables.push(geo, mat);
  }

  private clearDynamic(): void {
    for (const obj of this.dynamicMeshes) {
      this.group.remove(obj);
      if (obj instanceof THREE.InstancedMesh) {
        obj.dispose();
      }
    }
    this.dynamicMeshes = [];
    for (const d of this.dynamicDisposables) {
      d.dispose();
    }
    this.dynamicDisposables = [];
  }

  public dispose(): void {
    this.clearDynamic();
    this.originRing.geometry.dispose();
    (this.originRing.material as THREE.Material).dispose();
    this.destRing.geometry.dispose();
    (this.destRing.material as THREE.Material).dispose();
    this.originPillar.geometry.dispose();
    (this.originPillar.material as THREE.Material).dispose();
    this.destPillar.geometry.dispose();
    (this.destPillar.material as THREE.Material).dispose();
  }
}
