import {
  getRoadSurfaceElevation,
  HARARE_OPEN_WORLD,
  sampleHarareRoadSurface,
  trimPolylineEndpoints,
  type OpenWorldRoadSegment,
} from './harareOpenWorldMap';
import { sampleSegmentLanePose } from './harareLaneGeometry';
import { sampleHarareElevationMeters } from './harareElevation';
import { sampleSegmentDeckLiftMeters } from './harareElevatedStructures';

/**
 * KE-GEO3 — Pure-TS Road Surface, Sidewalk Clearance & LHT Lane-Centered Navigation Geometry
 * ------------------------------------------------------------------------------------------
 * 1. Prevents sidewalk/pavement ribbons from intruding into ANY drivable carriageway at
 *    intersections, T-junctions, roundabouts, or parallel dual carriageways.
 * 2. Derives the yellow navigation direction ribbon strictly from the authoritative KE-GEO1
 *    road graph + KE-GEO2 LHT lane geometry (`harareLaneGeometry.ts`), adding smooth
 *    quadratic Bézier intersection fillets so the guide stays centered in the player's
 *    intended lane without cutting across sidewalks or opposing lanes.
 *
 * ZERO Three.js / DOM / Canvas / Math.random() dependencies.
 */

export interface SidewalkCleanSpan {
  readonly points: readonly { x: number; z: number }[];
  readonly startArcMeters: number;
  readonly side: 'left' | 'right';
}

export interface LaneCenteredNavPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly segmentId: string;
}

function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq <= 1e-6) {
    const ex = px - ax;
    const ez = pz - az;
    return ex * ex + ez * ez;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + dx * t;
  const cz = az + dz * t;
  const ex = px - cx;
  const ez = pz - cz;
  return ex * ex + ez * ez;
}

/**
 * Checks whether a world point `(px, pz)` on vertical layer `layer` intrudes into the
 * drivable carriageway of any road segment other than `excludeSegId`.
 */
export function isPointInsideOtherCarriageway(
  px: number,
  pz: number,
  excludeSegId: string,
  layer: number,
  nearbySegs: readonly OpenWorldRoadSegment[],
  extraClearanceM = 0.45
): boolean {
  for (let i = 0; i < nearbySegs.length; i += 1) {
    const other = nearbySegs[i];
    if (other.id === excludeSegId) continue;
    if ((other.layer ?? 0) !== layer) continue;
    const pad = other.widthMeters * 0.5 + extraClearanceM;
    if (
      px < other.minX - pad ||
      px > other.maxX + pad ||
      pz < other.minZ - pad ||
      pz > other.maxZ + pad
    ) {
      continue;
    }
    const padSq = pad * pad;
    const pts = other.points;
    for (let j = 0; j < pts.length - 1; j += 1) {
      if (pointToSegmentDistSq(px, pz, pts[j].x, pts[j].z, pts[j + 1].x, pts[j + 1].z) < padSq) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Computes the exact setback distance (meters) needed at a segment endpoint so sidewalks
 * stop cleanly outside connected cross-roads and roundabouts.
 */
export function computeJunctionSidewalkSetback(
  seg: OpenWorldRoadSegment,
  nodeId: string
): number {
  const node = HARARE_OPEN_WORLD.nodesById.get(nodeId);
  if (node?.isRoundabout) {
    return (node.roundaboutRadius ?? 14) + 4.0;
  }
  const edges = HARARE_OPEN_WORLD.adjacency.get(nodeId) ?? [];
  let maxCrossHalfW = 0;
  let connectedCount = 0;
  for (let i = 0; i < edges.length; i += 1) {
    const eid = edges[i].segmentId;
    if (eid === seg.id) continue;
    const other = HARARE_OPEN_WORLD.segmentsById.get(eid);
    if (!other) continue;
    connectedCount += 1;
    if (other.isRoundabout) {
      return Math.max(maxCrossHalfW + 3.2, 11.0);
    }
    maxCrossHalfW = Math.max(maxCrossHalfW, other.widthMeters * 0.5);
  }
  if (connectedCount <= 1) {
    // Simple 2-way continuation bend: minimal setback
    return 0;
  }
  return Math.max(4.5, maxCrossHalfW + 2.4);
}

/**
 * Builds clean, non-intruding left and right sidewalk spans for a road segment.
 * Every emitted sub-span is guaranteed to stay strictly outside all other nearby
 * road carriageways on the same vertical layer.
 */
export function buildCleanSidewalkSpans(
  seg: OpenWorldRoadSegment,
  sidewalkWidthM: number,
  nearbySegs: readonly OpenWorldRoadSegment[],
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }
): SidewalkCleanSpan[] {
  if (seg.isRoundabout) return [];
  if (seg.points.length < 2 || seg.lengthMeters < 10) return [];

  const setbackStart = computeJunctionSidewalkSetback(seg, seg.fromNodeId);
  const setbackEnd = computeJunctionSidewalkSetback(seg, seg.toNodeId);
  const maxTrim = Math.max(setbackStart, setbackEnd);
  const effectiveTrim = Math.min(maxTrim, seg.lengthMeters * 0.36);
  const trimmed = effectiveTrim > 0.5 ? trimPolylineEndpoints(seg.points, effectiveTrim) : seg.points;
  if (trimmed.length < 2) return [];

  const halfW = seg.widthMeters * 0.5;
  const layer = seg.layer ?? 0;
  const centerOffset = halfW + 0.04 + sidewalkWidthM * 0.5;
  const halfSw = sidewalkWidthM * 0.5;
  const out: SidewalkCleanSpan[] = [];

  for (const side of ['left', 'right'] as const) {
    const sign = side === 'left' ? 1 : -1;
    let currentPts: { x: number; z: number }[] = [];
    let currentStartArc = effectiveTrim;
    let accumArc = effectiveTrim;

    const flush = (): void => {
      if (currentPts.length >= 2) {
        out.push({
          points: currentPts,
          startArcMeters: currentStartArc,
          side,
        });
      }
      currentPts = [];
    };

    for (let i = 0; i < trimmed.length - 1; i += 1) {
      const a = trimmed[i];
      const b = trimmed[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 0.25) continue;

      const tx = dx / edgeLen;
      const tz = dz / edgeLen;
      // Left normal = (+tz, -tx)
      const nx = tz * sign;
      const nz = -tx * sign;

      const subSteps = Math.max(1, Math.ceil(edgeLen / 4.0));
      for (let s = 0; s < subSteps; s += 1) {
        const f0 = s / subSteps;
        const f1 = (s + 1) / subSteps;
        const fm = (f0 + f1) * 0.5;
        const p0 = { x: a.x + dx * f0, z: a.z + dz * f0 };
        const p1 = { x: a.x + dx * f1, z: a.z + dz * f1 };
        const pmx = a.x + dx * fm;
        const pmz = a.z + dz * fm;

        if (
          bounds &&
          (pmx < bounds.minX - 6 ||
            pmx > bounds.maxX + 6 ||
            pmz < bounds.minZ - 6 ||
            pmz > bounds.maxZ + 6)
        ) {
          flush();
          accumArc += edgeLen / subSteps;
          continue;
        }

        // Check both inner kerb edge and outer sidewalk midpoint against all other roads
        const checkMidX = pmx + nx * centerOffset;
        const checkMidZ = pmz + nz * centerOffset;
        const checkOuterX = pmx + nx * (centerOffset + halfSw * 0.7);
        const checkOuterZ = pmz + nz * (centerOffset + halfSw * 0.7);

        const intrudes =
          isPointInsideOtherCarriageway(checkMidX, checkMidZ, seg.id, layer, nearbySegs, halfSw * 0.55) ||
          isPointInsideOtherCarriageway(checkOuterX, checkOuterZ, seg.id, layer, nearbySegs, 0.35);

        if (intrudes) {
          flush();
        } else {
          if (currentPts.length === 0) {
            currentStartArc = accumArc;
            currentPts.push(p0);
          }
          currentPts.push(p1);
        }
        accumArc += edgeLen / subSteps;
      }
    }
    flush();
  }

  return out;
}

/**
 * Builds the authoritative Zimbabwean LHT lane-centered 3D navigation path from
 * `segmentIds` returned by `computeHarareNavRoute`.
 *
 * Every point lies on the exact center of the intended drivable lane (`harareLaneGeometry.ts`),
 * with smooth quadratic Bézier intersection fillets connecting consecutive segments and exact
 * Highveld terrain + bridge deck elevation.
 */
export function buildLaneCenteredNavPath(
  segmentIds: readonly string[],
  startHint?: { x: number; z: number },
  maxPoints = 320
): LaneCenteredNavPoint[] {
  if (segmentIds.length === 0) return [];

  interface DirectedSeg {
    seg: OpenWorldRoadSegment;
    reverse: boolean;
    /** Optional start distance along this segment (for the player's active current segment). */
    startDistOverrideM?: number;
  }

  const directed: DirectedSeg[] = [];

  // KE-GEO3: If `startHint` lies on a segment immediately preceding `segmentIds[0]`,
  // prepend the remaining forward portion of the player's active segment so yellow
  // chevrons start right in front of the kombi (0 m) instead of 50+ m ahead!
  if (startHint) {
    const startSample = sampleHarareRoadSurface(startHint.x, startHint.z, false);
    const firstSeg = HARARE_OPEN_WORLD.segmentsById.get(segmentIds[0]);
    if (
      startSample.onRoad &&
      firstSeg &&
      startSample.segment.id !== firstSeg.id &&
      startSample.segment.points.length >= 2
    ) {
      const sSeg = startSample.segment;
      const connectsToFirst =
        sSeg.toNodeId === firstSeg.fromNodeId ||
        sSeg.toNodeId === firstSeg.toNodeId ||
        (!sSeg.oneway && (sSeg.fromNodeId === firstSeg.fromNodeId || sSeg.fromNodeId === firstSeg.toNodeId));
      if (connectsToFirst) {
        const sReverse =
          !sSeg.oneway &&
          !(sSeg.toNodeId === firstSeg.fromNodeId || sSeg.toNodeId === firstSeg.toNodeId);
        // Project startHint onto sSeg to find arc distance along sSeg
        let bestDist = 0;
        let bestErrSq = Infinity;
        let accum = 0;
        const pts = sSeg.points;
        for (let k = 0; k < pts.length - 1; k += 1) {
          const ax = pts[k].x;
          const az = pts[k].z;
          const dx = pts[k + 1].x - ax;
          const dz = pts[k + 1].z - az;
          const lsq = dx * dx + dz * dz;
          const l = Math.sqrt(lsq);
          const t = lsq > 1e-6 ? Math.max(0, Math.min(1, ((startHint.x - ax) * dx + (startHint.z - az) * dz) / lsq)) : 0;
          const cx = ax + dx * t;
          const cz = az + dz * t;
          const errSq = (startHint.x - cx) ** 2 + (startHint.z - cz) ** 2;
          if (errSq < bestErrSq) {
            bestErrSq = errSq;
            bestDist = accum + l * t;
          }
          accum += l;
        }
        const dirDist = sReverse ? Math.max(0, sSeg.lengthMeters - bestDist) : bestDist;
        if (sSeg.lengthMeters - dirDist >= 3.0) {
          directed.push({
            seg: sSeg,
            reverse: sReverse,
            startDistOverrideM: Math.max(0, dirDist),
          });
        }
      }
    }
  }
  for (let i = 0; i < segmentIds.length; i += 1) {
    const seg = HARARE_OPEN_WORLD.segmentsById.get(segmentIds[i]);
    if (!seg || seg.points.length < 2) continue;

    let reverse = false;
    if (seg.oneway || seg.isRoundabout) {
      reverse = false;
    } else if (directed.length > 0) {
      const prev = directed[directed.length - 1];
      const prevExitNode = prev.reverse ? prev.seg.fromNodeId : prev.seg.toNodeId;
      if (seg.fromNodeId === prevExitNode) reverse = false;
      else if (seg.toNodeId === prevExitNode) reverse = true;
      else {
        const pExit = prev.reverse ? prev.seg.points[0] : prev.seg.points[prev.seg.points.length - 1];
        const dFrom = Math.hypot(seg.points[0].x - pExit.x, seg.points[0].z - pExit.z);
        const dTo = Math.hypot(
          seg.points[seg.points.length - 1].x - pExit.x,
          seg.points[seg.points.length - 1].z - pExit.z
        );
        reverse = dTo < dFrom;
      }
    } else if (i + 1 < segmentIds.length) {
      const nextSeg = HARARE_OPEN_WORLD.segmentsById.get(segmentIds[i + 1]);
      if (nextSeg) {
        if (seg.toNodeId === nextSeg.fromNodeId || seg.toNodeId === nextSeg.toNodeId) {
          reverse = false;
        } else if (seg.fromNodeId === nextSeg.fromNodeId || seg.fromNodeId === nextSeg.toNodeId) {
          reverse = true;
        }
      }
    } else if (startHint) {
      const dFrom = Math.hypot(seg.points[0].x - startHint.x, seg.points[0].z - startHint.z);
      const dTo = Math.hypot(
        seg.points[seg.points.length - 1].x - startHint.x,
        seg.points[seg.points.length - 1].z - startHint.z
      );
      reverse = dTo < dFrom;
    }

    directed.push({ seg, reverse });
  }

  if (directed.length === 0) return [];

  const out: LaneCenteredNavPoint[] = [];
  const pushPoint = (pt: LaneCenteredNavPoint): void => {
    if (out.length > 0) {
      const last = out[out.length - 1];
      if (Math.hypot(pt.x - last.x, pt.z - last.z) < 0.6) return;
    }
    out.push(pt);
  };

  for (let i = 0; i < directed.length && out.length < maxPoints; i += 1) {
    const { seg, reverse, startDistOverrideM } = directed[i];
    const hasPrev = i > 0;
    const hasNext = i + 1 < directed.length;

    // Trim gently at junction transitions so smooth Bézier fillets connect lane centers cleanly
    const startTrim =
      startDistOverrideM !== undefined
        ? Math.min(seg.lengthMeters - 1, startDistOverrideM)
        : hasPrev
          ? Math.min(4.5, seg.lengthMeters * 0.22)
          : 0;
    const endTrim = hasNext ? Math.min(4.5, seg.lengthMeters * 0.22) : 0;
    const usableLen = Math.max(0.5, seg.lengthMeters - startTrim - endTrim);
    const sampleStep = Math.max(4.0, Math.min(14.0, usableLen / Math.max(2, seg.points.length)));
    const steps = Math.max(1, Math.ceil(usableLen / sampleStep));

    // If transitioning from previous segment, emit a smooth 5-point quadratic Bézier fillet
    if (hasPrev && out.length > 0) {
      const p0 = out[out.length - 1];
      const entryPose = sampleSegmentLanePose(seg, startTrim, reverse, 0, 0.9);
      const prev = directed[i - 1];
      const prevExitPose = sampleSegmentLanePose(
        prev.seg,
        Math.max(0, prev.seg.lengthMeters - Math.min(4.5, prev.seg.lengthMeters * 0.22)),
        prev.reverse,
        0,
        0.9
      );
      const denom = prevExitPose.tangentX * entryPose.tangentZ - prevExitPose.tangentZ * entryPose.tangentX;
      let cx = (p0.x + entryPose.x) * 0.5;
      let cz = (p0.z + entryPose.z) * 0.5;
      if (Math.abs(denom) > 0.18) {
        const dx = entryPose.x - p0.x;
        const dz = entryPose.z - p0.z;
        const t = (dx * entryPose.tangentZ - dz * entryPose.tangentX) / denom;
        if (t > 0.3 && t < 16) {
          cx = p0.x + prevExitPose.tangentX * t;
          cz = p0.z + prevExitPose.tangentZ * t;
        }
      }
      const targetArcForLift = reverse ? seg.lengthMeters - startTrim : startTrim;
      const roadLift =
        getRoadSurfaceElevation(seg.osmHighway, seg.roadClass, seg.surfaceType, seg.points) +
        sampleSegmentDeckLiftMeters(seg, targetArcForLift);
      for (let k = 1; k <= 4; k += 1) {
        const u = k / 5;
        const inv = 1 - u;
        const fx = inv * inv * p0.x + 2 * inv * u * cx + u * u * entryPose.x;
        const fz = inv * inv * p0.z + 2 * inv * u * cz + u * u * entryPose.z;
        const fy = sampleHarareElevationMeters(fx, fz) + roadLift;
        pushPoint({ x: fx, y: fy, z: fz, segmentId: seg.id });
      }
    }

    for (let s = 0; s <= steps && out.length < maxPoints; s += 1) {
      const dist = startTrim + (usableLen * s) / steps;
      const pose = sampleSegmentLanePose(seg, dist, reverse, 0, 0.9);
      pushPoint({
        x: pose.x,
        y: pose.y,
        z: pose.z,
        segmentId: seg.id,
      });
    }
  }

  return out;
}
