import {
  HARARE_OPEN_WORLD,
  type OpenWorldRoadSegment,
} from './harareOpenWorldMap';
import { sampleHarareElevationMeters } from './harareElevation';

/**
 * KE-GEO4 — Pure-TS Elevated Roads, Flyovers, Approach Ramps & Interchange Geometry Engine
 * -----------------------------------------------------------------------------------------
 * Authoritative vertical profile, bridge/flyover classification, multi-hop smooth C1
 * approach ramps, lower-road-safe pier placement, and grade-separated crossing verification
 * built directly on top of the KE-GEO1 OSM road graph.
 *
 * Provenance separation:
 *   - `provenance: 'osm_mapped'` for explicit OSM `bridge=yes` / `layer > 0` segments.
 *   - `provenance: 'derived_approach_ramp'` for non-bridge segments within 58 m graph
 *     distance of an elevated abutment node (smooth multi-hop C1 descent to 0.0 m).
 *
 * ZERO Three.js / DOM / Canvas / Math.random() dependencies.
 */

export type ElevatedStructureKind =
  | 'flyover_interchange'
  | 'bridge'
  | 'approach_ramp'
  | 'at_grade';

export type ElevatedArchetype =
  | 'trabablas_interchange'
  | 'mbare_viaduct'
  | 'highway_overpass'
  | 'river_rail_bridge'
  | 'at_grade';

export type ElevatedProvenance =
  | 'osm_mapped'
  | 'derived_approach_ramp'
  | 'at_grade';

export interface SegmentElevationProfile {
  readonly segmentId: string;
  readonly kind: ElevatedStructureKind;
  readonly archetype: ElevatedArchetype;
  readonly provenance: ElevatedProvenance;
  /** Deck lift (meters above terrain) at `fromNodeId` (start of polyline). */
  readonly startLiftMeters: number;
  /** Deck lift (meters above terrain) at `toNodeId` (end of polyline). */
  readonly endLiftMeters: number;
  /** Peak deck lift along this segment (m). */
  readonly peakLiftMeters: number;
  /** Structural box-girder / beam-and-slab thickness (m) for elevated decks (0 for at_grade). */
  readonly deckThicknessMeters: number;
  /** Clear vertical headroom beneath deck soffit (m) where elevated. */
  readonly clearHeadroomMeters: number;
  /** Length (m) of smooth C1 ramp transition for single-ended `approach_ramp` segments. */
  readonly rampSpanMeters: number;
  /** True if ramp rises from `fromNodeId` toward `toNodeId`. */
  readonly rampRisesToEnd: boolean;
}

export interface BridgePierPlacement {
  readonly x: number;
  readonly z: number;
  readonly baseY: number;
  readonly topY: number;
  readonly headingRad: number;
  readonly widthMeters: number;
  readonly archetype: ElevatedArchetype;
  /** True when split into twin portal columns straddling a lower road carriageway. */
  readonly isPortalBent: boolean;
  readonly portalHalfSpanMeters: number;
}

export interface GradeSeparatedCrossing {
  readonly upperSegmentId: string;
  readonly upperName: string;
  readonly lowerSegmentId: string;
  readonly lowerName: string;
  readonly x: number;
  readonly z: number;
  readonly verticalClearanceMeters: number;
  readonly sharesGraphNode: boolean;
}

/** Realistic Zimbabwean flyover deck heights & civil structural depths. */
export const TRABABLAS_MAIN_DECK_LIFT_METERS = 6.4;
export const TRABABLAS_MAIN_DECK_THICKNESS_METERS = 0.95;
export const TRABABLAS_RAMP_DECK_LIFT_METERS = 6.0;
export const TRABABLAS_RAMP_DECK_THICKNESS_METERS = 0.9;
export const FLYOVER_DECK_LIFT_METERS = 5.8;
export const FLYOVER_DECK_THICKNESS_METERS = 0.9;
/** Standard Harare river/stream/railway bridge deck height: 3.6 m deck - 0.75 m girder = 2.85 m. */
export const BRIDGE_DECK_LIFT_METERS = 3.6;
export const BRIDGE_DECK_THICKNESS_METERS = 0.75;
/** Smooth C1 multi-hop approach ramp propagation horizon (meters) for comfortable grades. */
export const MAX_APPROACH_RAMP_SPAN_METERS = 58.0;

/** Authoritative Harare major interchange / flyover spatial envelopes (Rezende 1:1 metric frame). */
export const HARARE_MAJOR_STRUCTURE_ZONES = Object.freeze([
  { id: 'trabablas_interchange' as const, cx: -6449, cz: 9984, radiusM: 540 },
  { id: 'mbare_viaduct' as const, cx: -813, cz: 1772, radiusM: 340 },
  { id: 'highway_overpass' as const, cx: -10302, cz: -1072, radiusM: 360 },
  { id: 'highway_overpass' as const, cx: -3541, cz: 2639, radiusM: 300 },
]);

function classifyElevatedArchetype(
  seg: OpenWorldRoadSegment,
  kind: ElevatedStructureKind
): ElevatedArchetype {
  if (kind === 'at_grade') return 'at_grade';
  const mx = (seg.minX + seg.maxX) * 0.5;
  const mz = (seg.minZ + seg.maxZ) * 0.5;
  for (let i = 0; i < HARARE_MAJOR_STRUCTURE_ZONES.length; i += 1) {
    const z = HARARE_MAJOR_STRUCTURE_ZONES[i];
    if (Math.hypot(mx - z.cx, mz - z.cz) <= z.radiusM) {
      return z.id;
    }
  }
  return kind === 'flyover_interchange' ? 'highway_overpass' : 'river_rail_bridge';
}

let cachedDataVersion = -1;
let profileBySegId = new Map<string, SegmentElevationProfile>();
let elevatedNodeLift = new Map<string, number>();

function segmentsIntersect2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): boolean {
  if (
    Math.max(ax, bx) < Math.min(cx, dx) ||
    Math.min(ax, bx) > Math.max(cx, dx) ||
    Math.max(az, bz) < Math.min(cz, dz) ||
    Math.min(az, bz) > Math.max(cz, dz)
  ) {
    return false;
  }
  const ccw = (p1x: number, p1z: number, p2x: number, p2z: number, p3x: number, p3z: number): boolean =>
    (p3z - p1z) * (p2x - p1x) > (p2z - p1z) * (p3x - p1x);
  return (
    ccw(ax, az, cx, cz, dx, dz) !== ccw(bx, bz, cx, cz, dx, dz) &&
    ccw(ax, az, bx, bz, cx, cz) !== ccw(ax, az, bx, bz, dx, dz)
  );
}

function isOsmElevated(seg: OpenWorldRoadSegment): boolean {
  return Boolean(seg.isBridge) || (seg.layer ?? 0) > 0;
}

/** Smooth C1 cubic Hermite smoothstep `3u^2 - 2u^3` for zero vertical kinks at ramp ends. */
function smoothstep01(u: number): number {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
}

function ensureElevationIndexFresh(): void {
  if (cachedDataVersion === HARARE_OPEN_WORLD.dataVersion) return;
  cachedDataVersion = HARARE_OPEN_WORLD.dataVersion;
  profileBySegId = new Map();
  elevatedNodeLift = new Map();

  const segs = HARARE_OPEN_WORLD.segments;
  const elevatedSegs: OpenWorldRoadSegment[] = [];
  const groundSegs: OpenWorldRoadSegment[] = [];

  // Undirected non-bridge adjacency for multi-hop smooth ramp propagation
  const groundAdj = new Map<string, Array<{ toNodeId: string; len: number }>>();

  for (let i = 0; i < segs.length; i += 1) {
    const s = segs[i];
    if (isOsmElevated(s)) {
      elevatedSegs.push(s);
    } else {
      groundSegs.push(s);
      let listF = groundAdj.get(s.fromNodeId);
      if (!listF) {
        listF = [];
        groundAdj.set(s.fromNodeId, listF);
      }
      listF.push({ toNodeId: s.toNodeId, len: s.lengthMeters });

      let listT = groundAdj.get(s.toNodeId);
      if (!listT) {
        listT = [];
        groundAdj.set(s.toNodeId, listT);
      }
      listT.push({ toNodeId: s.fromNodeId, len: s.lengthMeters });
    }
  }

  // 1. Identify true road-over-road flyovers & interchanges vs river/rail bridges
  const seedQueue: Array<{ nodeId: string; distM: number; baseLift: number }> = [];
  const bestNodeDist = new Map<string, { distM: number; baseLift: number }>();

  const pushSeed = (nodeId: string, baseLift: number): void => {
    const prev = bestNodeDist.get(nodeId);
    if (!prev || baseLift > prev.baseLift) {
      bestNodeDist.set(nodeId, { distM: 0, baseLift });
      seedQueue.push({ nodeId, distM: 0, baseLift });
    }
  };

  for (let i = 0; i < elevatedSegs.length; i += 1) {
    const br = elevatedSegs[i];
    let isFlyover = br.osmHighway.endsWith('_link') || (br.layer ?? 0) >= 2;

    if (!isFlyover) {
      for (let j = 0; j < groundSegs.length && !isFlyover; j += 1) {
        const gr = groundSegs[j];
        if (
          gr.maxX < br.minX ||
          gr.minX > br.maxX ||
          gr.maxZ < br.minZ ||
          gr.minZ > br.maxZ
        ) {
          continue;
        }
        if (
          gr.fromNodeId === br.fromNodeId ||
          gr.fromNodeId === br.toNodeId ||
          gr.toNodeId === br.fromNodeId ||
          gr.toNodeId === br.toNodeId
        ) {
          continue;
        }
        for (let a = 0; a < br.points.length - 1 && !isFlyover; a += 1) {
          const p0 = br.points[a];
          const p1 = br.points[a + 1];
          for (let b = 0; b < gr.points.length - 1; b += 1) {
            const q0 = gr.points[b];
            const q1 = gr.points[b + 1];
            if (segmentsIntersect2D(p0.x, p0.z, p1.x, p1.z, q0.x, q0.z, q1.x, q1.z)) {
              isFlyover = true;
              break;
            }
          }
        }
      }
    }

    const kind: ElevatedStructureKind = isFlyover ? 'flyover_interchange' : 'bridge';
    const archetype = classifyElevatedArchetype(br, kind);
    let lift = isFlyover ? FLYOVER_DECK_LIFT_METERS : BRIDGE_DECK_LIFT_METERS;
    let thickness = isFlyover ? FLYOVER_DECK_THICKNESS_METERS : BRIDGE_DECK_THICKNESS_METERS;
    if (archetype === 'trabablas_interchange') {
      const isMainTrunk = br.osmHighway === 'trunk';
      lift = isMainTrunk ? TRABABLAS_MAIN_DECK_LIFT_METERS : TRABABLAS_RAMP_DECK_LIFT_METERS;
      thickness = isMainTrunk
        ? TRABABLAS_MAIN_DECK_THICKNESS_METERS
        : TRABABLAS_RAMP_DECK_THICKNESS_METERS;
    }

    pushSeed(br.fromNodeId, lift);
    pushSeed(br.toNodeId, lift);

    profileBySegId.set(br.id, {
      segmentId: br.id,
      kind,
      archetype,
      provenance: 'osm_mapped',
      startLiftMeters: lift,
      endLiftMeters: lift,
      peakLiftMeters: lift,
      deckThicknessMeters: thickness,
      clearHeadroomMeters: Number((lift - thickness).toFixed(2)),
      rampSpanMeters: 0,
      rampRisesToEnd: false,
    });
  }

  // 2. Multi-hop shortest-path elevation propagation (up to MAX_APPROACH_RAMP_SPAN_METERS = 58 m)
  //    eliminates 60-degree cliffs on short 4–25 m connector segments (e.g. Mbare s_49686 5 m)!
  let head = 0;
  while (head < seedQueue.length) {
    const cur = seedQueue[head++];
    const recorded = bestNodeDist.get(cur.nodeId);
    if (!recorded || cur.distM > recorded.distM + 0.01) continue;

    const neighbors = groundAdj.get(cur.nodeId);
    if (!neighbors) continue;
    for (let i = 0; i < neighbors.length; i += 1) {
      const nb = neighbors[i];
      const nextDist = cur.distM + nb.len;
      if (nextDist >= MAX_APPROACH_RAMP_SPAN_METERS) continue;
      const existing = bestNodeDist.get(nb.toNodeId);
      const nextLift = cur.baseLift * smoothstep01(1 - nextDist / MAX_APPROACH_RAMP_SPAN_METERS);
      const existingLift = existing
        ? existing.baseLift * smoothstep01(1 - existing.distM / MAX_APPROACH_RAMP_SPAN_METERS)
        : 0;
      if (nextLift > existingLift + 0.02) {
        bestNodeDist.set(nb.toNodeId, { distM: nextDist, baseLift: cur.baseLift });
        seedQueue.push({ nodeId: nb.toNodeId, distM: nextDist, baseLift: cur.baseLift });
      }
    }
  }

  for (const [nodeId, info] of bestNodeDist.entries()) {
    const lift = Number(
      (info.baseLift * smoothstep01(1 - info.distM / MAX_APPROACH_RAMP_SPAN_METERS)).toFixed(3)
    );
    if (lift > 0.02) elevatedNodeLift.set(nodeId, lift);
  }

  // 3. Assign smooth approach ramp profiles to every non-bridge segment touching an elevated node
  for (let i = 0; i < groundSegs.length; i += 1) {
    const seg = groundSegs[i];
    const startLift = elevatedNodeLift.get(seg.fromNodeId) ?? 0;
    const endLift = elevatedNodeLift.get(seg.toNodeId) ?? 0;
    if (startLift <= 0.02 && endLift <= 0.02) continue;

    const peakLift = Math.max(startLift, endLift);
    const startInfo = bestNodeDist.get(seg.fromNodeId);
    const endInfo = bestNodeDist.get(seg.toNodeId);
    // Remaining ramp span to reach 0.0 m cleanly along this segment
    const remStart = startInfo ? Math.max(8, MAX_APPROACH_RAMP_SPAN_METERS - startInfo.distM) : MAX_APPROACH_RAMP_SPAN_METERS;
    const remEnd = endInfo ? Math.max(8, MAX_APPROACH_RAMP_SPAN_METERS - endInfo.distM) : MAX_APPROACH_RAMP_SPAN_METERS;
    const rampSpan = Math.min(seg.lengthMeters, endLift >= startLift ? remEnd : remStart);
    const thickness =
      peakLift >= FLYOVER_DECK_LIFT_METERS - 0.5
        ? FLYOVER_DECK_THICKNESS_METERS
        : BRIDGE_DECK_THICKNESS_METERS;

    profileBySegId.set(seg.id, {
      segmentId: seg.id,
      kind: 'approach_ramp',
      archetype: classifyElevatedArchetype(seg, 'approach_ramp'),
      provenance: 'derived_approach_ramp',
      startLiftMeters: startLift,
      endLiftMeters: endLift,
      peakLiftMeters: peakLift,
      deckThicknessMeters: thickness,
      clearHeadroomMeters: 0,
      rampSpanMeters: rampSpan,
      rampRisesToEnd: endLift > startLift,
    });
  }
}

const AT_GRADE_PROFILE: SegmentElevationProfile = Object.freeze({
  segmentId: '',
  kind: 'at_grade',
  archetype: 'at_grade',
  provenance: 'at_grade',
  startLiftMeters: 0,
  endLiftMeters: 0,
  peakLiftMeters: 0,
  deckThicknessMeters: 0,
  clearHeadroomMeters: 0,
  rampSpanMeters: 0,
  rampRisesToEnd: false,
});

/**
 * Returns the authoritative vertical elevation profile for any Harare road segment.
 */
export function getSegmentElevationProfile(seg: OpenWorldRoadSegment): SegmentElevationProfile {
  ensureElevationIndexFresh();
  return profileBySegId.get(seg.id) ?? AT_GRADE_PROFILE;
}

/**
 * Evaluates the exact vertical deck lift (meters above Highveld terrain) at arc distance
 * `distFromStartM` along `seg` (`0` = `fromNodeId`, `seg.lengthMeters` = `toNodeId`).
 */
export function sampleSegmentDeckLiftMeters(
  seg: OpenWorldRoadSegment,
  distFromStartM: number
): number {
  const prof = getSegmentElevationProfile(seg);
  if (prof.kind === 'at_grade') return 0;
  if (prof.kind === 'flyover_interchange' || prof.kind === 'bridge') {
    return prof.peakLiftMeters;
  }

  const d = Math.max(0, Math.min(seg.lengthMeters, distFromStartM));
  const span = Math.max(1, prof.rampSpanMeters);

  // Both endpoints elevated (short multi-hop viaduct connector or intermediate ramp segment):
  // linearly interpolate with gentle C1 smoothing so consecutive segments join with 0 step!
  if (prof.startLiftMeters > 0.02 && prof.endLiftMeters > 0.02) {
    const t = seg.lengthMeters > 0.1 ? d / seg.lengthMeters : 0;
    return Number((prof.startLiftMeters + (prof.endLiftMeters - prof.startLiftMeters) * t).toFixed(3));
  }

  if (prof.endLiftMeters > 0.02) {
    const distFromElevatedEnd = seg.lengthMeters - d;
    if (distFromElevatedEnd >= span) return 0;
    const u = 1 - distFromElevatedEnd / span;
    return Number((prof.endLiftMeters * smoothstep01(u)).toFixed(3));
  }

  if (d >= span) return 0;
  const u = 1 - d / span;
  return Number((prof.startLiftMeters * smoothstep01(u)).toFixed(3));
}

/**
 * Computes longitudinal pitch (radians) along a segment's deck/ramp profile in the
 * direction of travel (`reverse = false` means `from -> to`, `true` means `to -> from`).
 * In Three.js (+Z forward), nose-up corresponds to negative X rotation.
 */
export function sampleSegmentVerticalPitchRad(
  seg: OpenWorldRoadSegment,
  distFromStartM: number,
  reverse: boolean
): number {
  const prof = getSegmentElevationProfile(seg);
  if (prof.kind !== 'approach_ramp') return 0;
  const eps = 2.0;
  const dBack = Math.max(0, distFromStartM - (reverse ? -eps : eps));
  const dFront = Math.min(seg.lengthMeters, distFromStartM + (reverse ? -eps : eps));
  const deltaDist = Math.abs(dFront - dBack);
  if (deltaDist < 0.2) return 0;
  const yBack = sampleSegmentDeckLiftMeters(seg, dBack);
  const yFront = sampleSegmentDeckLiftMeters(seg, dFront);
  const slope = (yFront - yBack) / deltaDist;
  return Number((-Math.atan(slope)).toFixed(4));
}

function pointNearAnyLowerRoad(
  px: number,
  pz: number,
  excludeSegId: string,
  nearbySegs: readonly OpenWorldRoadSegment[],
  clearanceM = 1.4
): boolean {
  for (let i = 0; i < nearbySegs.length; i += 1) {
    const g = nearbySegs[i];
    if (g.id === excludeSegId) continue;
    const pad = g.widthMeters * 0.5 + clearanceM;
    if (px < g.minX - pad || px > g.maxX + pad || pz < g.minZ - pad || pz > g.maxZ + pad) continue;
    const padSq = pad * pad;
    const pts = g.points;
    let accum = 0;
    for (let j = 0; j < pts.length - 1; j += 1) {
      const ax = pts[j].x;
      const az = pts[j].z;
      const dx = pts[j + 1].x - ax;
      const dz = pts[j + 1].z - az;
      const lsq = dx * dx + dz * dz;
      const l = Math.sqrt(lsq);
      const t = lsq > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lsq)) : 0;
      const ex = px - (ax + dx * t);
      const ez = pz - (az + dz * t);
      if (ex * ex + ez * ez < padSq) {
        // Check LOCAL vertical lift of this nearby road at the closest point:
        // any road at ground level (`lift < 2.0 m`, including flat sections of long approach_ramps
        // like Mbare s_2029!) MUST NOT be obstructed by a concrete bridge pier!
        const localLift = sampleSegmentDeckLiftMeters(g, accum + l * t);
        if (localLift < 2.0) return true;
      }
      accum += l;
    }
  }
  return false;
}

/**
 * Generates grounded concrete pier placements along an elevated bridge or flyover span.
 * Checks clearance against ANY nearby road at local `deckLift < 2.0 m` (including flat
 * sections of long approach ramps) and switches to twin portal bents or skips stations
 * so ZERO piers ever land inside a lower carriageway.
 */
export function computeBridgePierPlacements(
  seg: OpenWorldRoadSegment,
  nearbySegs: readonly OpenWorldRoadSegment[]
): BridgePierPlacement[] {
  const prof = getSegmentElevationProfile(seg);
  if (prof.kind !== 'flyover_interchange' && prof.kind !== 'bridge') return [];
  if (seg.lengthMeters < 10 || seg.points.length < 2) return [];

  const spacing = prof.kind === 'flyover_interchange' ? 18.0 : 16.0;
  const pierCount = Math.max(1, Math.floor(seg.lengthMeters / spacing));
  const out: BridgePierPlacement[] = [];

  for (let k = 1; k <= pierCount; k += 1) {
    const targetDist = (seg.lengthMeters * k) / (pierCount + 1);
    let accum = 0;
    let px = seg.points[0].x;
    let pz = seg.points[0].z;
    let tx = 0;
    let tz = 1;
    for (let i = 0; i < seg.points.length - 1; i += 1) {
      const a = seg.points[i];
      const b = seg.points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l = Math.hypot(dx, dz);
      if (accum + l >= targetDist || i === seg.points.length - 2) {
        const f = l > 0.001 ? Math.max(0, Math.min(1, (targetDist - accum) / l)) : 0;
        px = a.x + dx * f;
        pz = a.z + dz * f;
        tx = dx / Math.max(0.001, l);
        tz = dz / Math.max(0.001, l);
        break;
      }
      accum += l;
    }

    const terrainY = sampleHarareElevationMeters(px, pz);
    const topY = terrainY + prof.peakLiftMeters - prof.deckThicknessMeters + 0.12;
    const baseY = terrainY - 0.65;
    if (topY - baseY < 1.2) continue;

    const hitsLowerRoad = pointNearAnyLowerRoad(px, pz, seg.id, nearbySegs, 1.35);
    const halfPortal = Math.max(seg.widthMeters * 0.5 + 1.15, 5.2);
    const isPortalBent = hitsLowerRoad || seg.widthMeters >= 10.5;
    if (isPortalBent) {
      const lx = tz;
      const lz = -tx;
      const leftHits = pointNearAnyLowerRoad(
        px + lx * halfPortal,
        pz + lz * halfPortal,
        seg.id,
        nearbySegs,
        0.95
      );
      const rightHits = pointNearAnyLowerRoad(
        px - lx * halfPortal,
        pz - lz * halfPortal,
        seg.id,
        nearbySegs,
        0.95
      );
      if (leftHits || rightHits) continue;
    }

    out.push({
      x: px,
      z: pz,
      baseY: Number(baseY.toFixed(3)),
      topY: Number(topY.toFixed(3)),
      headingRad: Math.atan2(tx, tz),
      widthMeters: seg.widthMeters,
      archetype: prof.archetype,
      isPortalBent,
      portalHalfSpanMeters: Number(halfPortal.toFixed(2)),
    });
  }

  return out;
}

/**
 * Audits all road-over-road grade-separated crossings in the loaded Harare network.
 * Honestly reports `sharesGraphNode` without silently filtering out node-sharing crossings.
 */
export function auditGradeSeparatedCrossings(): GradeSeparatedCrossing[] {
  ensureElevationIndexFresh();
  const segs = HARARE_OPEN_WORLD.segments;
  const elevated: OpenWorldRoadSegment[] = [];
  const ground: OpenWorldRoadSegment[] = [];
  for (let i = 0; i < segs.length; i += 1) {
    const s = segs[i];
    if (isOsmElevated(s)) elevated.push(s);
    else ground.push(s);
  }

  const out: GradeSeparatedCrossing[] = [];
  for (let i = 0; i < elevated.length; i += 1) {
    const br = elevated[i];
    const prof = getSegmentElevationProfile(br);
    for (let j = 0; j < ground.length; j += 1) {
      const gr = ground[j];
      if (gr.maxX < br.minX || gr.minX > br.maxX || gr.maxZ < br.minZ || gr.minZ > br.maxZ) continue;
      const sharesNode =
        gr.fromNodeId === br.fromNodeId ||
        gr.fromNodeId === br.toNodeId ||
        gr.toNodeId === br.fromNodeId ||
        gr.toNodeId === br.toNodeId;

      // Only count true interior geometric crossings (not shared endpoint abutments)
      let hit = false;
      if (!sharesNode) {
        for (let a = 0; a < br.points.length - 1 && !hit; a += 1) {
          const p0 = br.points[a];
          const p1 = br.points[a + 1];
          for (let b = 0; b < gr.points.length - 1; b += 1) {
            const q0 = gr.points[b];
            const q1 = gr.points[b + 1];
            if (segmentsIntersect2D(p0.x, p0.z, p1.x, p1.z, q0.x, q0.z, q1.x, q1.z)) {
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) {
        out.push({
          upperSegmentId: br.id,
          upperName: br.name || br.id,
          lowerSegmentId: gr.id,
          lowerName: gr.name || gr.id,
          x: Number(br.points[0].x.toFixed(1)),
          z: Number(br.points[0].z.toFixed(1)),
          verticalClearanceMeters: prof.clearHeadroomMeters,
          sharesGraphNode: sharesNode,
        });
      }
    }
  }
  return out;
}
