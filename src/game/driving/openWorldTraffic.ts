import {
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
  type OpenWorldRoadSegment,
} from '../world/harareOpenWorldMap';
import type { ObstacleCircle } from './vehiclePhysics';

/**
 * Pure-TS Open-World Greater Harare Left-Hand Civilian Traffic AI (KE-VD2 / ADR-014)
 * ----------------------------------------------------------------------------------
 * Streams 42+ lively Zimbabwean civilian vehicles across the REAL 1:1 OpenStreetMap
 * Harare road network (arterials + residential streets + roundabouts + one-way rules).
 *
 * Every civilian vehicle maps directly to one of our 7 sculpted Blender 4.5 GLBs:
 *   - civ_honda_fit      (compact hatchback)
 *   - civ_corolla_sedan  (3-box sedan)
 *   - civ_hilux_bakkie   (double-cab pickup)
 *   - civ_isuzu_truck    (commercial delivery truck)
 *   - civ_toyota_vitz    (subcompact hatchback)
 *   - civ_toyota_wish    (7-seater Harare MPV / mushikashika)
 *   - civ_zupco_bus      (full-size ZUPCO commuter coach)
 *
 * ZERO Three.js / DOM imports — 100% deterministic & Vitest-testable.
 */

export type CivilianVehicleKind =
  | 'civ_honda_fit'
  | 'civ_corolla_sedan'
  | 'civ_hilux_bakkie'
  | 'civ_isuzu_truck'
  | 'civ_toyota_vitz'
  | 'civ_toyota_wish'
  | 'civ_zupco_bus';

export interface CivilianTrafficAgent {
  id: string;
  kind: CivilianVehicleKind;
  colorHex: string;
  segmentId: string;
  reverse: boolean; // false = from->to, true = to->from (never true on oneway!)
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
  '#D6DCE3', // Silver metallic
  '#F1EFEA', // Pearl white
  '#3A424E', // Charcoal grey
  '#9E2F2B', // Deep crimson Fit/Vitz
  '#224C86', // Cobalt blue Corolla/Wish
  '#B88A44', // Champagne gold Hilux
  '#28593E', // Forest green
  '#5A6572', // Slate blue-grey
  '#7C462A', // Terracotta bronze
  '#1F2937', // Obsidian black
];

const VEHICLE_KINDS: readonly CivilianVehicleKind[] = [
  'civ_honda_fit',
  'civ_toyota_vitz',
  'civ_corolla_sedan',
  'civ_toyota_wish',
  'civ_hilux_bakkie',
  'civ_honda_fit',
  'civ_toyota_wish',
  'civ_isuzu_truck',
  'civ_zupco_bus',
];

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function collisionRadiusForKind(kind: CivilianVehicleKind): number {
  switch (kind) {
    case 'civ_zupco_bus':
      return 2.65;
    case 'civ_isuzu_truck':
      return 2.25;
    case 'civ_hilux_bakkie':
      return 1.9;
    case 'civ_toyota_wish':
      return 1.75;
    default:
      return 1.6;
  }
}

function speedMultiplierForKind(kind: CivilianVehicleKind): number {
  switch (kind) {
    case 'civ_zupco_bus':
      return 0.72;
    case 'civ_isuzu_truck':
      return 0.75;
    case 'civ_toyota_wish':
      return 0.94; // Harare mushikashika pace!
    default:
      return 0.86;
  }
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

  // Zimbabwean LEFT-HAND TRAFFIC lane offset (centered on one-way single lanes)
  const laneOffset = seg.oneway ? 0 : Math.min(2.6, seg.widthMeters * 0.24);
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
  private lastHydratedVersion = -1;

  constructor(maxAgents = 42) {
    this.maxAgents = maxAgents;
    this.seedInitialTraffic(0, 0);
  }

  public seedInitialTraffic(focusX: number, focusZ: number): void {
    this.agents.length = 0;
    this.lastHydratedVersion = HARARE_OPEN_WORLD.dataVersion;
    const pool = this.getDrivableSegmentsNear(focusX, focusZ, 680);
    if (pool.length === 0) return;

    let attempts = 0;
    let idx = 0;
    while (this.agents.length < this.maxAgents && attempts < this.maxAgents * 6) {
      attempts += 1;
      const seg = pool[attempts % pool.length];
      if (seg.lengthMeters < 14) continue;
      const reverse = seg.oneway ? false : idx % 2 === 1;
      const dist = (0.15 + this.rng() * 0.7) * seg.lengthMeters;
      const pose = sampleSegmentPoint(seg, dist, reverse);

      // Strict minimum spawn clearance (> 55 m from player & > 16 m from other AI cars!)
      if (Math.hypot(pose.x - focusX, pose.z - focusZ) < 55) continue;
      let overlapsOther = false;
      for (const existing of this.agents) {
        if (Math.hypot(existing.x - pose.x, existing.z - pose.z) < 16) {
          overlapsOther = true;
          break;
        }
      }
      if (overlapsOther) continue;

      let kind = VEHICLE_KINDS[idx % VEHICLE_KINDS.length];
      if (seg.districtId === 'southerton' && idx % 3 === 0) kind = 'civ_isuzu_truck';
      // Keep large buses & trucks off narrow residential streets!
      if ((kind === 'civ_zupco_bus' || kind === 'civ_isuzu_truck') && seg.widthMeters < 8.0) {
        kind = 'civ_toyota_vitz';
      }

      const targetSpeedMs =
        ((seg.speedLimitKmh * speedMultiplierForKind(kind)) / 3.6) *
        (0.88 + this.rng() * 0.22);

      this.agents.push({
        id: `civ_${idx}`,
        kind,
        colorHex:
          kind === 'civ_zupco_bus'
            ? '#EAE5D8'
            : HARARE_PAINT_PALETTE[idx % HARARE_PAINT_PALETTE.length],
        segmentId: seg.id,
        reverse,
        distanceAlongSeg: dist,
        x: pose.x,
        z: pose.z,
        headingRad: pose.headingRad,
        speedMs: targetSpeedMs * 0.72,
        targetSpeedMs,
        braking: false,
        collisionRadius: collisionRadiusForKind(kind),
      });
      idx += 1;
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    congestionFactor = 1.0
  ): void {
    // Re-seed cleanly if the real OSM manifest just hydrated over the bootstrap graph
    if (this.agents.length === 0 || (this.lastHydratedVersion === 1 && HARARE_OPEN_WORLD.dataVersion > 1)) {
      this.seedInitialTraffic(playerX, playerZ);
    }

    const clampedDt = Math.max(0.001, Math.min(0.05, dt));
    const speedScale = Math.max(0.45, Math.min(1.15, 1.0 / Math.max(0.85, congestionFactor)));

    for (const car of this.agents) {
      const distToPlayer = Math.hypot(car.x - playerX, car.z - playerZ);
      if (distToPlayer > 760) {
        this.relocateCarNear(car, playerX, playerZ);
        continue;
      }

      const seg = HARARE_OPEN_WORLD.segmentsById.get(car.segmentId);
      if (!seg) {
        this.relocateCarNear(car, playerX, playerZ);
        continue;
      }

      // Forward safety probe (check player kombi & other AI cars ahead in same lane)
      const fx = Math.sin(car.headingRad);
      const fz = Math.cos(car.headingRad);
      const probeDist = car.kind === 'civ_zupco_bus' ? 14.5 : 11.5;
      const probeX = car.x + fx * probeDist;
      const probeZ = car.z + fz * probeDist;

      let blocked = Math.hypot(playerX - probeX, playerZ - probeZ) < 7.2;
      if (!blocked) {
        for (const other of this.agents) {
          if (other === car) continue;
          const d = Math.hypot(other.x - probeX, other.z - probeZ);
          if (d < 6.6) {
            const dot = fx * Math.sin(other.headingRad) + fz * Math.cos(other.headingRad);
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

      // Intersection transition: pick a legal outgoing real OSM road segment (respects one-way!)
      if (car.distanceAlongSeg >= seg.lengthMeters) {
        const arrivedNodeId = car.reverse ? seg.fromNodeId : seg.toNodeId;
        const outgoing = HARARE_OPEN_WORLD.adjacency.get(arrivedNodeId) ?? [];
        const nonUturn = outgoing.filter((o) => {
          if (o.segmentId === seg.id) return false;
          const s = HARARE_OPEN_WORLD.segmentsById.get(o.segmentId);
          if (!s) return false;
          if ((car.kind === 'civ_zupco_bus' || car.kind === 'civ_isuzu_truck') && s.widthMeters < 7.8) {
            return false;
          }
          return true;
        });
        const choices = nonUturn.length > 0 ? nonUturn : outgoing;
        if (choices.length > 0) {
          const next = choices[Math.floor(this.rng() * choices.length)];
          car.segmentId = next.segmentId;
          car.reverse = next.reverse;
          car.distanceAlongSeg = 1.2;
          const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(next.segmentId)!;
          car.targetSpeedMs =
            (nextSeg.speedLimitKmh * speedMultiplierForKind(car.kind)) / 3.6;
        } else if (!seg.oneway) {
          car.reverse = !car.reverse;
          car.distanceAlongSeg = 1.2;
        } else {
          this.relocateCarNear(car, playerX, playerZ);
          continue;
        }
      }

      const activeSeg = HARARE_OPEN_WORLD.segmentsById.get(car.segmentId);
      if (!activeSeg) continue;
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

  private getDrivableSegmentsNear(x: number, z: number, radius: number): OpenWorldRoadSegment[] {
    const segs = getHarareRoadSegmentsInRect(x - radius, x + radius, z - radius, z + radius);
    const preferred = segs.filter((s) => s.lengthMeters >= 24 && s.roadClass !== 'rank_access');
    return preferred.length >= 6 ? preferred : segs;
  }

  private relocateCarNear(car: CivilianTrafficAgent, px: number, pz: number): void {
    const segs = this.getDrivableSegmentsNear(px, pz, 580);
    if (segs.length === 0) return;
    for (let tries = 0; tries < 8; tries += 1) {
      const seg = segs[Math.floor(this.rng() * segs.length)];
      if ((car.kind === 'civ_zupco_bus' || car.kind === 'civ_isuzu_truck') && seg.widthMeters < 7.8) {
        continue;
      }
      const reverse = seg.oneway ? false : this.rng() > 0.5;
      const dist = (0.15 + this.rng() * 0.7) * seg.lengthMeters;
      const pose = sampleSegmentPoint(seg, dist, reverse);
      // Never pop a vehicle within 85 m of the player
      if (Math.hypot(pose.x - px, pose.z - pz) < 85) continue;
      car.segmentId = seg.id;
      car.reverse = reverse;
      car.distanceAlongSeg = dist;
      car.x = pose.x;
      car.z = pose.z;
      car.headingRad = pose.headingRad;
      car.speedMs = (seg.speedLimitKmh * 0.72) / 3.6;
      return;
    }
  }
}
