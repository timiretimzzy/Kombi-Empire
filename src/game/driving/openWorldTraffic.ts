import {
  HARARE_OPEN_WORLD,
  type OpenWorldRoadSegment,
} from '../world/harareOpenWorldMap';
import type { ObstacleCircle } from './vehiclePhysics';

/**
 * Pure-TS Open-World Harare Left-Hand Civilian Traffic AI (ADR-013)
 * ------------------------------------------------------------------
 * Uses MIT-licensed lane-following & forward safety-probe concepts (adapted from
 * appleweiping/overdrive-city, MIT) mapped onto our real Greater Harare road graph.
 *
 * Every civilian vehicle corresponds to one of the 4 Blender 4.5 sculpted GLBs:
 *   - civ_honda_fit      (compact hatchback)
 *   - civ_corolla_sedan  (3-box sedan)
 *   - civ_hilux_bakkie   (double-cab pickup)
 *   - civ_isuzu_truck    (commercial delivery truck)
 *
 * ZERO Three.js/DOM imports — runs deterministically and feeds both collision
 * avoidance and 3D rendering cleanly.
 */

export type CivilianVehicleKind =
  | 'civ_honda_fit'
  | 'civ_corolla_sedan'
  | 'civ_hilux_bakkie'
  | 'civ_isuzu_truck';

export interface CivilianTrafficAgent {
  id: string;
  kind: CivilianVehicleKind;
  colorHex: string;
  segmentId: string;
  reverse: boolean; // false = from->to, true = to->from
  distanceAlongSeg: number;
  x: number;
  z: number;
  headingRad: number;
  speedMs: number;
  targetSpeedMs: number;
  braking: boolean;
  collisionRadius: number;
}

const HARARE_PAINT_PALETTE: readonly string[] = [
  '#D6DCE3', // Silver metallic (most common Harare import)
  '#F1EFEA', // Pearl white
  '#3A424E', // Charcoal grey
  '#9E2F2B', // Deep crimson Honda Fit
  '#224C86', // Cobalt blue Corolla
  '#B88A44', // Champagne gold Hilux
  '#28593E', // Forest green
  '#5A6572', // Slate blue-grey
  '#7C462A', // Terracotta bronze
  '#1F2937', // Obsidian black
];

const VEHICLE_KINDS: readonly CivilianVehicleKind[] = [
  'civ_honda_fit',
  'civ_corolla_sedan',
  'civ_honda_fit',
  'civ_hilux_bakkie',
  'civ_corolla_sedan',
  'civ_isuzu_truck',
];

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function sampleSegmentPoint(
  seg: OpenWorldRoadSegment,
  distance: number,
  reverse: boolean
): { x: number; z: number; headingRad: number } {
  const pts = seg.points;
  const clampedDist = Math.max(0, Math.min(seg.lengthMeters, distance));
  const t = seg.lengthMeters > 0.1 ? clampedDist / seg.lengthMeters : 0;
  const u = reverse ? 1 - t : t;
  const fIdx = u * (pts.length - 1);
  const i0 = Math.max(0, Math.min(pts.length - 2, Math.floor(fIdx)));
  const frac = fIdx - i0;
  const a = pts[i0];
  const b = pts[i0 + 1];

  const cx = a.x + (b.x - a.x) * frac;
  const cz = a.z + (b.z - a.z) * frac;
  const rawDx = b.x - a.x;
  const rawDz = b.z - a.z;
  const dx = reverse ? -rawDx : rawDx;
  const dz = reverse ? -rawDz : rawDz;
  const len = Math.max(0.001, Math.hypot(dx, dz));
  const tx = dx / len;
  const tz = dz / len;

  // Zimbabwean LEFT-HAND TRAFFIC lane offset (left of travel direction (tx, tz) is (tz, -tx))
  const laneOffset = seg.widthMeters * 0.24;
  return {
    x: cx + tz * laneOffset,
    z: cz - tx * laneOffset,
    headingRad: Math.atan2(tx, tz),
  };
}

export class HarareOpenWorldTrafficAI {
  public readonly agents: CivilianTrafficAgent[] = [];
  private readonly rng = deterministicRand(20260418);
  private readonly maxAgents: number;

  constructor(maxAgents = 34) {
    this.maxAgents = maxAgents;
    this.seedInitialTraffic(0, 0);
  }

  public seedInitialTraffic(focusX: number, focusZ: number): void {
    this.agents.length = 0;
    const nearbySegs = this.getSegmentsNear(focusX, focusZ, 950);
    const pool = nearbySegs.length > 0 ? nearbySegs : [...HARARE_OPEN_WORLD.segments];

    for (let i = 0; i < this.maxAgents; i += 1) {
      const seg = pool[i % pool.length];
      const reverse = i % 2 === 1;
      const dist = (0.12 + this.rng() * 0.76) * seg.lengthMeters;
      const pose = sampleSegmentPoint(seg, dist, reverse);
      // Avoid spawning right on top of the player spawn point
      if (Math.hypot(pose.x - focusX, pose.z - focusZ) < 28) continue;

      const kind =
        seg.districtId === 'southerton' && i % 3 === 0
          ? 'civ_isuzu_truck'
          : VEHICLE_KINDS[i % VEHICLE_KINDS.length];
      const targetSpeedMs =
        ((seg.speedLimitKmh * (kind === 'civ_isuzu_truck' ? 0.74 : 0.86)) / 3.6) *
        (0.88 + this.rng() * 0.24);

      this.agents.push({
        id: `civ_${i}`,
        kind,
        colorHex: HARARE_PAINT_PALETTE[i % HARARE_PAINT_PALETTE.length],
        segmentId: seg.id,
        reverse,
        distanceAlongSeg: dist,
        x: pose.x,
        z: pose.z,
        headingRad: pose.headingRad,
        speedMs: targetSpeedMs * 0.7,
        targetSpeedMs,
        braking: false,
        collisionRadius: kind === 'civ_isuzu_truck' ? 2.15 : kind === 'civ_hilux_bakkie' ? 1.85 : 1.62,
      });
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    congestionFactor = 1.0
  ): void {
    const clampedDt = Math.max(0.001, Math.min(0.05, dt));
    const speedScale = Math.max(0.45, Math.min(1.15, 1.0 / Math.max(0.85, congestionFactor)));

    for (const car of this.agents) {
      // Respawn far-away cars closer to player's current Harare district so roads stay lively everywhere
      const distToPlayer = Math.hypot(car.x - playerX, car.z - playerZ);
      if (distToPlayer > 720) {
        this.relocateCarNear(car, playerX, playerZ);
        continue;
      }

      const seg = HARARE_OPEN_WORLD.segmentsById.get(car.segmentId);
      if (!seg) continue;

      // Forward safety probe (check player kombi & other AI cars ahead in same lane)
      const fx = Math.sin(car.headingRad);
      const fz = Math.cos(car.headingRad);
      const probeX = car.x + fx * 11.5;
      const probeZ = car.z + fz * 11.5;

      let blocked = Math.hypot(playerX - probeX, playerZ - probeZ) < 6.8;
      if (!blocked) {
        for (const other of this.agents) {
          if (other === car) continue;
          const d = Math.hypot(other.x - probeX, other.z - probeZ);
          if (d < 6.2) {
            // Only brake if heading roughly the same direction
            const dot =
              fx * Math.sin(other.headingRad) + fz * Math.cos(other.headingRad);
            if (dot > 0.35) {
              blocked = true;
              break;
            }
          }
        }
      }

      const desiredSpeed = blocked ? 0 : car.targetSpeedMs * speedScale;
      car.braking = blocked && car.speedMs > 1.2;
      if (car.speedMs < desiredSpeed) {
        car.speedMs = Math.min(desiredSpeed, car.speedMs + 4.8 * clampedDt);
      } else {
        car.speedMs = Math.max(desiredSpeed, car.speedMs - (blocked ? 12.5 : 4.2) * clampedDt);
      }

      car.distanceAlongSeg += car.speedMs * clampedDt;

      // Intersection transition: pick a connected legal outgoing Harare road segment (avoid U-turn)
      if (car.distanceAlongSeg >= seg.lengthMeters) {
        const arrivedNodeId = car.reverse ? seg.fromNodeId : seg.toNodeId;
        const outgoing = HARARE_OPEN_WORLD.adjacency.get(arrivedNodeId) ?? [];
        const nonUturn = outgoing.filter((o) => o.segmentId !== seg.id);
        const choices = nonUturn.length > 0 ? nonUturn : outgoing;
        if (choices.length > 0) {
          const next = choices[Math.floor(this.rng() * choices.length)];
          car.segmentId = next.segmentId;
          car.reverse = next.reverse;
          car.distanceAlongSeg = 1.5;
          const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(next.segmentId)!;
          car.targetSpeedMs =
            (nextSeg.speedLimitKmh * (car.kind === 'civ_isuzu_truck' ? 0.74 : 0.86)) / 3.6;
        } else {
          car.reverse = !car.reverse;
          car.distanceAlongSeg = 1.5;
        }
      }

      const activeSeg = HARARE_OPEN_WORLD.segmentsById.get(car.segmentId)!;
      const pose = sampleSegmentPoint(activeSeg, car.distanceAlongSeg, car.reverse);
      car.x = pose.x;
      car.z = pose.z;
      car.headingRad = pose.headingRad;
    }
  }

  public getNearbyObstacles(x: number, z: number, radius = 85): ObstacleCircle[] {
    const out: ObstacleCircle[] = [];
    for (const car of this.agents) {
      if (Math.hypot(car.x - x, car.z - z) <= radius) {
        out.push({ x: car.x, z: car.z, radius: car.collisionRadius });
      }
    }
    return out;
  }

  private getSegmentsNear(x: number, z: number, radius: number): OpenWorldRoadSegment[] {
    return HARARE_OPEN_WORLD.segments.filter((seg) => {
      const mid = seg.points[Math.floor(seg.points.length / 2)];
      return Math.hypot(mid.x - x, mid.z - z) <= radius;
    });
  }

  private relocateCarNear(car: CivilianTrafficAgent, px: number, pz: number): void {
    const segs = this.getSegmentsNear(px, pz, 560);
    if (segs.length === 0) return;
    const seg = segs[Math.floor(this.rng() * segs.length)];
    const reverse = this.rng() > 0.5;
    const dist = (0.15 + this.rng() * 0.70) * seg.lengthMeters;
    const pose = sampleSegmentPoint(seg, dist, reverse);
    if (Math.hypot(pose.x - px, pose.z - pz) < 65) return;
    car.segmentId = seg.id;
    car.reverse = reverse;
    car.distanceAlongSeg = dist;
    car.x = pose.x;
    car.z = pose.z;
    car.headingRad = pose.headingRad;
    car.speedMs = (seg.speedLimitKmh * 0.75) / 3.6;
  }
}
