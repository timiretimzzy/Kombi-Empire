import type { HarareNavRoute } from '../world/harareOpenWorldMap';

/**
 * Kombi Empire — Pure-TS Turn-by-Turn GPS Guidance Engine (KE-PLAY1)
 * ------------------------------------------------------------------
 * Computes actionable, driver-friendly turn instructions along the real Harare
 * Dijkstra road route:
 *   - Next turn maneuver (`Continue straight`, `Turn left`, `Turn right`, `U-turn`, `Arrive`)
 *   - Distance to the next turn in meters
 *   - Total remaining road distance to destination
 *   - Off-route detection (> 38 m off the polyline) to trigger instant rerouting
 *   - Look-ahead bearing aligned with the actual road ahead (not through buildings)
 *
 * Coordinate convention (Three.js Y-up, Harare 1:1 meters):
 *   +X = East, +Z = South, -Z = North
 *   Forward heading vector: f = (sin(headingRad), cos(headingRad))
 *   Left normal of f:       L = (fz, -fx) = (cos(headingRad), -sin(headingRad))
 */

export type TurnManeuverKind =
  | 'straight'
  | 'slight_left'
  | 'turn_left'
  | 'sharp_left'
  | 'slight_right'
  | 'turn_right'
  | 'sharp_right'
  | 'u_turn'
  | 'arrive';

export interface TurnByTurnGuidance {
  maneuver: TurnManeuverKind;
  icon: string;
  headline: string;
  subline: string;
  distanceToTurnMeters: number;
  totalRemainingMeters: number;
  nextRoadName: string | null;
  offRoute: boolean;
  deviationMeters: number;
  lookAheadBearingDeltaRad: number;
}

export const OFF_ROUTE_THRESHOLD_METERS = 38;

export function formatNavDistance(meters: number): string {
  const m = Math.max(0, Math.round(meters));
  if (m >= 1000) {
    return `${(m / 1000).toFixed(1)} km`;
  }
  if (m >= 100) {
    return `${Math.round(m / 10) * 10} m`;
  }
  return `${Math.max(5, Math.round(m / 5) * 5)} m`;
}

function maneuverIcon(kind: TurnManeuverKind): string {
  switch (kind) {
    case 'straight':
      return '↑';
    case 'slight_left':
      return '↖';
    case 'turn_left':
      return '↰';
    case 'sharp_left':
      return '↶';
    case 'slight_right':
      return '↗';
    case 'turn_right':
      return '↱';
    case 'sharp_right':
      return '↷';
    case 'u_turn':
      return '↺';
    case 'arrive':
      return '◎';
  }
}

function maneuverVerb(kind: TurnManeuverKind): string {
  switch (kind) {
    case 'straight':
      return 'Continue straight';
    case 'slight_left':
      return 'Keep left';
    case 'turn_left':
      return 'Turn left';
    case 'sharp_left':
      return 'Sharp left';
    case 'slight_right':
      return 'Keep right';
    case 'turn_right':
      return 'Turn right';
    case 'sharp_right':
      return 'Sharp right';
    case 'u_turn':
      return 'Make a U-turn';
    case 'arrive':
      return 'Arrive at destination';
  }
}

function normalizeAngleRad(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function classifyTurn(signedLeftAngleRad: number): TurnManeuverKind {
  const abs = Math.abs(signedLeftAngleRad);
  if (abs < 0.42) return 'straight'; // < ~24 deg
  if (abs > 2.45) return 'u_turn'; // > ~140 deg
  if (signedLeftAngleRad > 0) {
    if (abs < 0.82) return 'slight_left'; // 24..47 deg
    if (abs < 2.0) return 'turn_left'; // 47..115 deg
    return 'sharp_left';
  } else {
    if (abs < 0.82) return 'slight_right';
    if (abs < 2.0) return 'turn_right';
    return 'sharp_right';
  }
}

/**
 * Computes signed angle from unit vector `u` to unit vector `v` where
 * positive = LEFT turn (CCW in Three.js XZ plane) and negative = RIGHT turn.
 */
export function computeSignedLeftTurnRad(
  ux: number,
  uz: number,
  vx: number,
  vz: number
): number {
  const dot = Math.max(-1, Math.min(1, ux * vx + uz * vz));
  // Left normal of u = (uz, -ux). Projection of v onto L:
  const crossLeft = vx * uz - vz * ux;
  return Math.atan2(crossLeft, dot);
}

/**
 * Computes live turn-by-turn GPS guidance from the player's current position and heading
 * along the active Harare Dijkstra route.
 */
export function computeTurnByTurnGuidance(params: {
  route: HarareNavRoute;
  x: number;
  z: number;
  headingRad: number;
  destinationName: string;
  destinationX: number;
  destinationZ: number;
  arrivalRadiusMeters?: number;
}): TurnByTurnGuidance {
  const {
    route,
    x,
    z,
    headingRad,
    destinationName,
    destinationX,
    destinationZ,
    arrivalRadiusMeters = 36,
  } = params;

  const directDist = Math.hypot(destinationX - x, destinationZ - z);
  const directBearing = Math.atan2(destinationX - x, destinationZ - z);
  const directDelta = normalizeAngleRad(directBearing - headingRad);

  if (directDist <= arrivalRadiusMeters + 14) {
    return {
      maneuver: 'arrive',
      icon: maneuverIcon('arrive'),
      headline: `Arriving at ${destinationName}`,
      subline: 'Slow down and stop inside the bay',
      distanceToTurnMeters: Math.round(directDist),
      totalRemainingMeters: Math.round(directDist),
      nextRoadName: null,
      offRoute: false,
      deviationMeters: 0,
      lookAheadBearingDeltaRad: directDelta,
    };
  }

  const pts = route.points;
  if (!route.reachable || pts.length < 2) {
    const roughTurn = classifyTurn(directDelta);
    return {
      maneuver: roughTurn,
      icon: maneuverIcon(roughTurn),
      headline:
        roughTurn === 'straight'
          ? `Head toward ${destinationName}`
          : `${maneuverVerb(roughTurn)} toward ${destinationName}`,
      subline: `${formatNavDistance(directDist)} ahead`,
      distanceToTurnMeters: Math.round(directDist),
      totalRemainingMeters: Math.round(directDist),
      nextRoadName: route.roadNames[0] ?? null,
      offRoute: false,
      deviationMeters: 0,
      lookAheadBearingDeltaRad: directDelta,
    };
  }

  // 1. Project vehicle onto the nearest segment of the route polyline
  let bestSegIdx = 0;
  let bestDistSq = Infinity;
  let projX = pts[0].x;
  let projZ = pts[0].z;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 1e-4 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSegIdx = i;
      projX = px;
      projZ = pz;
    }
  }

  const deviationMeters = Math.sqrt(bestDistSq);
  const offRoute = deviationMeters > OFF_ROUTE_THRESHOLD_METERS;

  // 2. Build simplified forward path starting from projected point
  const forwardPts: { x: number; z: number }[] = [{ x: projX, z: projZ }];
  for (let i = bestSegIdx + 1; i < pts.length; i += 1) {
    const last = forwardPts[forwardPts.length - 1];
    if (Math.hypot(pts[i].x - last.x, pts[i].z - last.z) >= 4) {
      forwardPts.push(pts[i]);
    }
  }
  if (forwardPts.length < 2) {
    forwardPts.push({ x: destinationX, z: destinationZ });
  }

  // Compute remaining distance along polyline & find a smooth 35 m look-ahead point for arrow
  let totalRemainingMeters = 0;
  let lookPt = forwardPts[forwardPts.length - 1];
  let foundLook = false;
  for (let i = 0; i < forwardPts.length - 1; i += 1) {
    const a = forwardPts[i];
    const b = forwardPts[i + 1];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (!foundLook && totalRemainingMeters + d >= 32) {
      const need = Math.max(0, 32 - totalRemainingMeters);
      const ratio = d > 1e-4 ? need / d : 1;
      lookPt = { x: a.x + (b.x - a.x) * ratio, z: a.z + (b.z - a.z) * ratio };
      foundLook = true;
    }
    totalRemainingMeters += d;
  }
  // Ensure totalRemainingMeters accounts for final snap to POI center
  const endToDest = Math.hypot(
    destinationX - forwardPts[forwardPts.length - 1].x,
    destinationZ - forwardPts[forwardPts.length - 1].z
  );
  totalRemainingMeters += endToDest;

  const lookBearing = Math.atan2(lookPt.x - x, lookPt.z - z);
  const lookAheadBearingDeltaRad = normalizeAngleRad(lookBearing - headingRad);

  // Check if driver is facing opposite the immediate route direction
  const fx = Math.sin(headingRad);
  const fz = Math.cos(headingRad);
  const firstDx = lookPt.x - projX;
  const firstDz = lookPt.z - projZ;
  const firstLen = Math.hypot(firstDx, firstDz);
  if (firstLen > 8 && !offRoute) {
    const dot = (fx * firstDx + fz * firstDz) / firstLen;
    if (dot < -0.62) {
      return {
        maneuver: 'u_turn',
        icon: maneuverIcon('u_turn'),
        headline: 'Make a safe U-turn',
        subline: `${formatNavDistance(totalRemainingMeters)} to ${destinationName}`,
        distanceToTurnMeters: 15,
        totalRemainingMeters: Math.round(totalRemainingMeters),
        nextRoadName: route.roadNames[0] ?? null,
        offRoute,
        deviationMeters: Math.round(deviationMeters),
        lookAheadBearingDeltaRad,
      };
    }
  }

  // 3. Scan ahead along forwardPts for the first meaningful turn (>= 26 deg over 16 m chord)
  let accum = 0;
  let foundTurn: TurnManeuverKind | null = null;
  let turnDistance = Math.round(totalRemainingMeters);

  // Sample smoothed chords every ~8 m: short enough to keep a real 90-degree
  // Harare junction as "Turn left/right", long enough to ignore tiny OSM curve noise.
  const sampled: { x: number; z: number; dist: number }[] = [{ x: forwardPts[0].x, z: forwardPts[0].z, dist: 0 }];
  for (let i = 0; i < forwardPts.length - 1; i += 1) {
    const a = forwardPts[i];
    const b = forwardPts[i + 1];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    accum += d;
    if (accum - sampled[sampled.length - 1].dist >= 8 || i === forwardPts.length - 2) {
      sampled.push({ x: b.x, z: b.z, dist: accum });
    }
  }

  for (let i = 1; i < sampled.length - 1; i += 1) {
    const pPrev = sampled[i - 1];
    const pCur = sampled[i];
    const pNext = sampled[i + 1];
    const ux = pCur.x - pPrev.x;
    const uz = pCur.z - pPrev.z;
    const vx = pNext.x - pCur.x;
    const vz = pNext.z - pCur.z;
    const uLen = Math.hypot(ux, uz);
    const vLen = Math.hypot(vx, vz);
    if (uLen < 4 || vLen < 4) continue;
    const angle = computeSignedLeftTurnRad(ux / uLen, uz / uLen, vx / vLen, vz / vLen);
    const kind = classifyTurn(angle);
    if (kind !== 'straight') {
      foundTurn = kind;
      turnDistance = Math.max(5, Math.round(pCur.dist));
      break;
    }
  }

  const nextRoad =
    route.roadNames.length > 1
      ? route.roadNames[1]
      : route.roadNames[0] ?? null;

  if (foundTurn && turnDistance <= 420) {
    const distTxt = formatNavDistance(turnDistance);
    const verb = maneuverVerb(foundTurn);
    const onto = nextRoad ? ` onto ${nextRoad}` : '';
    return {
      maneuver: foundTurn,
      icon: maneuverIcon(foundTurn),
      headline: turnDistance <= 25 ? `${verb} now${onto}` : `${verb} in ${distTxt}`,
      subline: nextRoad
        ? `Onto ${nextRoad} · ${formatNavDistance(totalRemainingMeters)} left`
        : `${formatNavDistance(totalRemainingMeters)} to ${destinationName}`,
      distanceToTurnMeters: turnDistance,
      totalRemainingMeters: Math.round(totalRemainingMeters),
      nextRoadName: nextRoad,
      offRoute,
      deviationMeters: Math.round(deviationMeters),
      lookAheadBearingDeltaRad,
    };
  }

  // Otherwise straight ahead until next turn or destination
  const straightDist = foundTurn ? turnDistance : Math.round(totalRemainingMeters);
  return {
    maneuver: 'straight',
    icon: maneuverIcon('straight'),
    headline: `Continue straight for ${formatNavDistance(straightDist)}`,
    subline: nextRoad
      ? `Toward ${nextRoad} · ${formatNavDistance(totalRemainingMeters)} left`
      : `${formatNavDistance(totalRemainingMeters)} to ${destinationName}`,
    distanceToTurnMeters: straightDist,
    totalRemainingMeters: Math.round(totalRemainingMeters),
    nextRoadName: nextRoad,
    offRoute,
    deviationMeters: Math.round(deviationMeters),
    lookAheadBearingDeltaRad,
  };
}
