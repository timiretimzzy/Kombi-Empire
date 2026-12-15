import {
  getRoadSurfaceElevation,
  type OpenRoadClass,
  type OpenWorldRoadSegment,
} from './harareOpenWorldMap';
import { sampleHarareElevationMeters, sampleHarareSurfacePitchRad } from './harareElevation';
import {
  sampleSegmentDeckLiftMeters,
  sampleSegmentVerticalPitchRad,
} from './harareElevatedStructures';

/**
 * KE-GEO2 Workstream A — Pure-TS Harare Road & Left-Hand Traffic Lane Geometry
 * ----------------------------------------------------------------------------
 * Derives explicit lane layouts, carriageway boundaries, medians, shoulders,
 * and Zimbabwean Left-Hand Traffic (LHT) lateral offsets directly from the
 * authoritative KE-GEO1 OSM road segments (`OpenWorldRoadSegment`).
 *
 * Provenance separation:
 *   - `laneSource: 'osm_mapped'` when `seg.lanes` was explicitly tagged in OSM.
 *   - `laneSource: 'class_inferred'` when derived deterministically from road
 *     classification and carriageway width.
 *
 * Coordinate convention (Three.js Y-up right-handed):
 *   - `+X` = East, `+Z` = South, `-Z` = North.
 *   - Given travel tangent `(tx, tz)`, the driver's LEFT normal is `(+tz, -tx)`.
 *   - Positive lateral offset shifts to the driver's LEFT (LHT carriageway).
 *
 * ZERO Three.js / DOM / Canvas / Math.random() dependencies.
 */

export type LaneDataSource = 'osm_mapped' | 'class_inferred';

export type LaneDirection = 'forward' | 'reverse';

export type LaneRole =
  | 'through'
  | 'left_turn'
  | 'right_turn'
  | 'roundabout_circulating'
  | 'rank_bay';

export interface RoadLaneDescriptor {
  /** 0-based index from outer/leftmost (curbside) lane inward toward centerline/median. */
  readonly laneIndex: number;
  readonly direction: LaneDirection;
  /** Signed offset along the travel direction's LEFT normal (+tz, -tx) in meters. */
  readonly lateralOffsetMeters: number;
  /** Inner (closer to centerline/right edge of lane) lateral bound in meters. */
  readonly minLateralOffsetMeters: number;
  /** Outer (closer to kerb/left edge of lane) lateral bound in meters. */
  readonly maxLateralOffsetMeters: number;
  readonly widthMeters: number;
  readonly role: LaneRole;
}

export interface RoadLaneLayout {
  readonly segmentId: string;
  readonly laneSource: LaneDataSource;
  readonly totalLanes: number;
  readonly forwardLanes: number;
  readonly reverseLanes: number;
  readonly laneWidthMeters: number;
  readonly carriagewayWidthMeters: number;
  readonly medianWidthMeters: number;
  readonly shoulderWidthMeters: number;
  readonly isDivided: boolean;
  readonly isOneWay: boolean;
  readonly isRoundabout: boolean;
  readonly isBridge: boolean;
  readonly forwardLaneList: readonly RoadLaneDescriptor[];
  readonly reverseLaneList: readonly RoadLaneDescriptor[];
}

export interface LaneWorldPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly headingRad: number;
  readonly pitchRad: number;
  readonly tangentX: number;
  readonly tangentZ: number;
  readonly laneIndex: number;
  readonly laneCount: number;
  readonly lateralOffsetMeters: number;
  readonly isBridgeDeck: boolean;
}

export interface VehicleLaneClassification {
  readonly segmentId: string;
  readonly laneSource: LaneDataSource;
  readonly laneIndex: number;
  readonly laneCount: number;
  readonly direction: LaneDirection;
  readonly lateralOffsetFromCenterM: number;
  readonly lateralOffsetFromLaneCenterM: number;
  readonly status: 'legal_lane' | 'opposing_lane' | 'median' | 'shoulder' | 'off_road';
}

const layoutCache = new WeakMap<OpenWorldRoadSegment, RoadLaneLayout>();

function defaultLaneCountForClass(roadClass: OpenRoadClass, oneway: boolean, widthMeters: number): number {
  if (oneway) {
    if (widthMeters >= 11.5) return 3;
    if (widthMeters >= 7.2) return 2;
    return 1;
  }
  switch (roadClass) {
    case 'highway':
      return widthMeters >= 13.5 ? 4 : 2;
    case 'arterial':
    case 'cbd_avenue':
      return widthMeters >= 12.2 ? 4 : 2;
    case 'suburban':
      return 2;
    case 'residential':
    case 'rank_access':
      return widthMeters >= 5.4 ? 2 : 1;
  }
}

function defaultShoulderWidth(roadClass: OpenRoadClass, isBridge: boolean): number {
  if (isBridge) return 0.55;
  switch (roadClass) {
    case 'highway':
      return 1.4;
    case 'arterial':
    case 'cbd_avenue':
      return 0.9;
    case 'suburban':
      return 0.65;
    case 'residential':
    case 'rank_access':
      return 0.45;
  }
}

/**
 * Computes (and memoizes) the deterministic lane layout for a Harare OSM road segment.
 */
export function getRoadLaneLayout(seg: OpenWorldRoadSegment): RoadLaneLayout {
  const cached = layoutCache.get(seg);
  if (cached) return cached;

  const hasExplicitOsmLanes = typeof seg.lanes === 'number' && Number.isFinite(seg.lanes) && seg.lanes >= 1;
  const laneSource: LaneDataSource = hasExplicitOsmLanes ? 'osm_mapped' : 'class_inferred';
  const rawTotalLanes = hasExplicitOsmLanes
    ? Math.max(1, Math.min(6, Math.round(seg.lanes!)))
    : defaultLaneCountForClass(seg.roadClass, seg.oneway, seg.widthMeters);

  const isOneWay = seg.oneway || seg.isRoundabout;
  const isBridge = Boolean(seg.isBridge) || (seg.layer ?? 0) > 0;
  const carriagewayWidthMeters = Math.max(3.6, seg.widthMeters);

  let forwardLanes: number;
  let reverseLanes: number;
  if (isOneWay) {
    forwardLanes = Math.max(1, Math.min(4, rawTotalLanes));
    reverseLanes = 0;
  } else if (rawTotalLanes === 1) {
    // Narrow single-track residential lane shared carefully by both directions
    forwardLanes = 1;
    reverseLanes = 1;
  } else {
    forwardLanes = Math.max(1, Math.floor(rawTotalLanes / 2));
    reverseLanes = Math.max(1, rawTotalLanes - forwardLanes);
  }

  const isDivided =
    !isOneWay &&
    !seg.isRoundabout &&
    forwardLanes >= 2 &&
    reverseLanes >= 2 &&
    (seg.roadClass === 'highway' || seg.roadClass === 'arterial' || seg.roadClass === 'cbd_avenue') &&
    carriagewayWidthMeters >= 13.0;

  const medianWidthMeters = isDivided ? Math.min(1.6, Math.max(0.8, carriagewayWidthMeters * 0.08)) : 0;
  const shoulderWidthMeters = defaultShoulderWidth(seg.roadClass, isBridge);
  const usableWidth = Math.max(3.2, carriagewayWidthMeters - medianWidthMeters);
  const totalDirectionalSlots = isOneWay ? forwardLanes : forwardLanes + reverseLanes;
  const laneWidthMeters = Number(
    Math.max(2.65, Math.min(4.2, usableWidth / Math.max(1, totalDirectionalSlots))).toFixed(2)
  );

  const buildDirectionalLanes = (
    count: number,
    direction: LaneDirection
  ): readonly RoadLaneDescriptor[] => {
    const out: RoadLaneDescriptor[] = [];
    if (count <= 0) return out;

    if (isOneWay) {
      // Distribute across full carriageway; lane 0 = leftmost (outer/curb), lane count-1 = rightmost
      const halfSpan = (count * laneWidthMeters) * 0.5;
      for (let i = 0; i < count; i += 1) {
        // i=0 => most positive (leftmost); i=count-1 => most negative (rightmost)
        const maxLat = halfSpan - i * laneWidthMeters;
        const minLat = maxLat - laneWidthMeters;
        const centerLat = (minLat + maxLat) * 0.5;
        let role: LaneRole = 'through';
        if (seg.isRoundabout) role = 'roundabout_circulating';
        else if (seg.roadClass === 'rank_access') role = 'rank_bay';
        else if (count >= 3 && i === 0) role = 'left_turn';
        else if (count >= 3 && i === count - 1) role = 'right_turn';
        out.push({
          laneIndex: i,
          direction,
          lateralOffsetMeters: Number(centerLat.toFixed(3)),
          minLateralOffsetMeters: Number(minLat.toFixed(3)),
          maxLateralOffsetMeters: Number(maxLat.toFixed(3)),
          widthMeters: laneWidthMeters,
          role,
        });
      }
      return out;
    }

    // Two-way Zimbabwean LHT: all lanes in a direction sit on the POSITIVE (left) side
    // of that direction's travel tangent, outside the half-median.
    const halfMedian = medianWidthMeters * 0.5;
    if (rawTotalLanes === 1) {
      // Narrow shared lane: hug the left edge slightly without leaving pavement
      const gentleOffset = Math.min(1.05, Math.max(0.45, carriagewayWidthMeters * 0.18));
      out.push({
        laneIndex: 0,
        direction,
        lateralOffsetMeters: Number(gentleOffset.toFixed(3)),
        minLateralOffsetMeters: 0,
        maxLateralOffsetMeters: Number((carriagewayWidthMeters * 0.5).toFixed(3)),
        widthMeters: Number((carriagewayWidthMeters * 0.5).toFixed(2)),
        role: seg.roadClass === 'rank_access' ? 'rank_bay' : 'through',
      });
      return out;
    }

    // laneIndex 0 = leftmost/outer lane (closest to kerb); higher index = inner lane (closest to centerline/median)
    for (let i = 0; i < count; i += 1) {
      const slotFromCenter = count - 1 - i;
      const minLat = halfMedian + slotFromCenter * laneWidthMeters;
      const maxLat = minLat + laneWidthMeters;
      const centerLat = (minLat + maxLat) * 0.5;
      let role: LaneRole = 'through';
      if (seg.roadClass === 'rank_access') role = 'rank_bay';
      else if (count >= 2 && i === count - 1) role = 'right_turn';
      out.push({
        laneIndex: i,
        direction,
        lateralOffsetMeters: Number(centerLat.toFixed(3)),
        minLateralOffsetMeters: Number(minLat.toFixed(3)),
        maxLateralOffsetMeters: Number(maxLat.toFixed(3)),
        widthMeters: laneWidthMeters,
        role,
      });
    }
    return out;
  };

  const layout: RoadLaneLayout = {
    segmentId: seg.id,
    laneSource,
    totalLanes: isOneWay ? forwardLanes : forwardLanes + reverseLanes,
    forwardLanes,
    reverseLanes,
    laneWidthMeters,
    carriagewayWidthMeters,
    medianWidthMeters,
    shoulderWidthMeters,
    isDivided,
    isOneWay,
    isRoundabout: seg.isRoundabout,
    isBridge,
    forwardLaneList: buildDirectionalLanes(forwardLanes, 'forward'),
    reverseLaneList: buildDirectionalLanes(reverseLanes, 'reverse'),
  };

  layoutCache.set(seg, layout);
  return layout;
}

/**
 * Samples an exact 3D pose along a specific lane of an OSM road segment.
 * Clamps lateral offset to respect the vehicle's physical half-width inside the
 * paved carriageway and never crosses into opposing traffic or road medians.
 */
export function sampleSegmentLanePose(
  seg: OpenWorldRoadSegment,
  distanceAlongSeg: number,
  reverse: boolean,
  requestedLaneIndex = 0,
  vehicleHalfWidthMeters = 0.95
): LaneWorldPose {
  const layout = getRoadLaneLayout(seg);
  const effectiveReverse = layout.isOneWay ? false : reverse;
  const lanes = effectiveReverse ? layout.reverseLaneList : layout.forwardLaneList;
  const safeLaneIdx = Math.max(0, Math.min(Math.max(0, lanes.length - 1), requestedLaneIndex));
  const lane = lanes[safeLaneIdx];

  const pts = seg.points;
  const clampedDist = Math.max(0, Math.min(seg.lengthMeters, distanceAlongSeg));

  // Walk actual polyline arc length so curved roads keep exact 1:1 metric speed & spacing
  let accum = 0;
  let cx = pts[0].x;
  let cz = pts[0].z;
  let rawDx = pts[pts.length - 1].x - pts[0].x;
  let rawDz = pts[pts.length - 1].z - pts[0].z;

  const targetArc = effectiveReverse ? seg.lengthMeters - clampedDist : clampedDist;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const sdx = b.x - a.x;
    const sdz = b.z - a.z;
    const slen = Math.hypot(sdx, sdz);
    if (accum + slen >= targetArc || i === pts.length - 2) {
      const localFrac = slen > 0.001 ? Math.max(0, Math.min(1, (targetArc - accum) / slen)) : 0;
      cx = a.x + sdx * localFrac;
      cz = a.z + sdz * localFrac;
      rawDx = sdx;
      rawDz = sdz;
      break;
    }
    accum += slen;
  }

  const dx = effectiveReverse ? -rawDx : rawDx;
  const dz = effectiveReverse ? -rawDz : rawDz;
  const len = Math.max(0.001, Math.hypot(dx, dz));
  const tx = dx / len;
  const tz = dz / len;

  // Clamp lateral offset inside legal carriageway bounds accounting for vehicle footprint
  const halfRoad = layout.carriagewayWidthMeters * 0.5;
  const maxSafeEdge = Math.max(0.25, halfRoad - vehicleHalfWidthMeters * 0.65);
  let lateralOffset = lane ? lane.lateralOffsetMeters : 0;
  if (!layout.isOneWay) {
    const minSafeInner = layout.medianWidthMeters * 0.5 + vehicleHalfWidthMeters * 0.55;
    lateralOffset = Math.max(
      Math.min(minSafeInner, maxSafeEdge),
      Math.min(maxSafeEdge, lateralOffset)
    );
  } else {
    lateralOffset = Math.max(-maxSafeEdge, Math.min(maxSafeEdge, lateralOffset));
  }

  // Left-hand normal of travel tangent (tx, tz) is (+tz, -tx)
  const x = cx + tz * lateralOffset;
  const z = cz - tx * lateralOffset;
  const headingRad = Math.atan2(tx, tz);
  const terrainY = sampleHarareElevationMeters(x, z);
  const deckLift = sampleSegmentDeckLiftMeters(seg, targetArc);
  const surfaceLift =
    getRoadSurfaceElevation(seg.osmHighway, seg.roadClass, seg.surfaceType, seg.points) + deckLift;
  const y = Number((terrainY + surfaceLift).toFixed(3));
  const terrainPitch = sampleHarareSurfacePitchRad(x, z, headingRad);
  const rampPitch = sampleSegmentVerticalPitchRad(seg, targetArc, effectiveReverse);
  const pitchRad = Number((terrainPitch + rampPitch).toFixed(4));

  return {
    x,
    y,
    z,
    headingRad,
    pitchRad,
    tangentX: tx,
    tangentZ: tz,
    laneIndex: safeLaneIdx,
    laneCount: Math.max(1, lanes.length),
    lateralOffsetMeters: Number(lateralOffset.toFixed(3)),
    isBridgeDeck: deckLift > 0.25,
  };
}

/**
 * Classifies a vehicle's current world position and heading against a road segment's
 * Zimbabwean LHT lane geometry (used for player driving telemetry & F8 inspector).
 */
export function classifyVehicleLanePosition(
  x: number,
  z: number,
  headingRad: number,
  seg: OpenWorldRoadSegment,
  pointOnCenterline: { x: number; z: number },
  tangent: { x: number; z: number }
): VehicleLaneClassification {
  const layout = getRoadLaneLayout(seg);
  const fwdX = Math.sin(headingRad);
  const fwdZ = Math.cos(headingRad);
  const dot = fwdX * tangent.x + fwdZ * tangent.z;
  const reverse = !layout.isOneWay && dot < 0;
  const travelTx = reverse ? -tangent.x : tangent.x;
  const travelTz = reverse ? -tangent.z : tangent.z;

  // Signed lateral offset relative to the vehicle's own travel direction (+ = driver's LEFT)
  const dx = x - pointOnCenterline.x;
  const dz = z - pointOnCenterline.z;
  const signedLeft = dx * travelTz - dz * travelTx;
  const halfRoad = layout.carriagewayWidthMeters * 0.5;
  const outerShoulder = halfRoad + layout.shoulderWidthMeters;

  const lanes = reverse ? layout.reverseLaneList : layout.forwardLaneList;
  const direction: LaneDirection = reverse ? 'reverse' : 'forward';

  let bestLaneIdx = 0;
  let bestLaneDiff = Infinity;
  for (let i = 0; i < lanes.length; i += 1) {
    const diff = Math.abs(signedLeft - lanes[i].lateralOffsetMeters);
    if (diff < bestLaneDiff) {
      bestLaneDiff = diff;
      bestLaneIdx = i;
    }
  }

  let status: VehicleLaneClassification['status'] = 'legal_lane';
  if (Math.abs(signedLeft) > outerShoulder) {
    status = 'off_road';
  } else if (Math.abs(signedLeft) > halfRoad) {
    status = 'shoulder';
  } else if (!layout.isOneWay) {
    if (layout.isDivided && Math.abs(signedLeft) < layout.medianWidthMeters * 0.5) {
      status = 'median';
    } else if (signedLeft < -0.35) {
      status = 'opposing_lane';
    }
  } else if (dot < -0.25) {
    status = 'opposing_lane';
  }

  return {
    segmentId: seg.id,
    laneSource: layout.laneSource,
    laneIndex: bestLaneIdx,
    laneCount: Math.max(1, lanes.length),
    direction,
    lateralOffsetFromCenterM: Number(signedLeft.toFixed(2)),
    lateralOffsetFromLaneCenterM: Number(
      (signedLeft - (lanes[bestLaneIdx]?.lateralOffsetMeters ?? 0)).toFixed(2)
    ),
    status,
  };
}
