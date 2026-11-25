import type { GridPoint, HeadingDirection } from '../simulation/types';
import { vectorToHeading } from '../vehicles/catalog';
import type { DirectedEdge, RoadGraph, RoadNode } from './roadGraph';

export interface RoadPathResult {
  reachable: boolean;
  nodeIds: string[];
  edges: DirectedEdge[];
  /** Smooth lane-offset polyline following road centerlines with intersection turn fillets */
  polyline: GridPoint[];
  /** Indices in `polyline` that fall inside intersection turn zones (for realistic slowing) */
  intersectionPointIndices: number[];
  totalLengthTiles: number;
  reason?: string;
}

export interface PathQueryOptions {
  /** Optional intermediate node IDs that the route must pass through in order */
  viaNodeIds?: readonly string[];
  /** Optional node IDs to avoid (e.g. directional loop separation) */
  avoidNodeIds?: readonly string[];
  /** Optional disrupted road segment IDs penalized heavily so kombis reroute around roadworks (KE-D6) */
  disruptedSegmentIds?: ReadonlySet<string>;
  /** Zimbabwe left-hand traffic lateral lane offset in grid tiles (default 0.16) */
  laneOffsetTiles?: number;
  /** Corner fillet radius in grid tiles at 90-degree intersections (default 0.24) */
  turnFilletTiles?: number;
}

/**
 * Preallocated typed-array BFS shortest-hop pathfinder (clean-room adaptation of
 * IsoCity's GC-free typed-array queue pattern documented in docs/07_REUSABLE_CODE_AUDIT.md).
 * Deterministic: breaks ties strictly by ascending node index.
 */
export function findShortestNodePathBFS(
  graph: RoadGraph,
  startNodeId: string,
  goalNodeId: string,
  avoidNodeIds?: readonly string[]
): { reachable: boolean; nodeIds: string[]; reason?: string } {
  const startIdx = graph.nodeIndexById.get(startNodeId);
  const goalIdx = graph.nodeIndexById.get(goalNodeId);

  if (startIdx === undefined) {
    return { reachable: false, nodeIds: [], reason: `Unknown start road node: ${startNodeId}` };
  }
  if (goalIdx === undefined) {
    return { reachable: false, nodeIds: [], reason: `Unknown destination road node: ${goalNodeId}` };
  }
  if (startIdx === goalIdx) {
    return { reachable: true, nodeIds: [startNodeId] };
  }

  const n = graph.nodes.length;
  const visited = new Uint8Array(n);
  const parent = new Int32Array(n).fill(-1);
  const queue = new Int32Array(n);

  if (avoidNodeIds) {
    for (const id of avoidNodeIds) {
      const idx = graph.nodeIndexById.get(id);
      if (idx !== undefined && idx !== startIdx && idx !== goalIdx) {
        visited[idx] = 2; // blocked
      }
    }
  }

  let head = 0;
  let tail = 0;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  let found = false;
  while (head < tail) {
    const cur = queue[head++];
    const edges = graph.adjacency[cur];
    for (let i = 0; i < edges.length; i += 1) {
      const next = edges[i].toIndex;
      if (visited[next] !== 0) continue;
      visited[next] = 1;
      parent[next] = cur;
      if (next === goalIdx) {
        found = true;
        break;
      }
      queue[tail++] = next;
    }
    if (found) break;
  }

  if (!found) {
    return {
      reachable: false,
      nodeIds: [],
      reason: `No connected road path from ${startNodeId} to ${goalNodeId}.`,
    };
  }

  const reversed: string[] = [];
  let trace = goalIdx;
  while (trace !== -1) {
    reversed.push(graph.nodes[trace].id);
    trace = parent[trace];
  }
  reversed.reverse();
  return { reachable: true, nodeIds: reversed };
}

/**
 * Deterministic weighted Dijkstra pathfinder using preallocated typed arrays (`Float64Array`,
 * `Int32Array`, `Uint8Array`). Supports ordered `viaNodeIds` for arterial corridor routing
 * and builds a smooth left-hand-traffic polyline with corner fillets at intersections.
 */
export function findOptimalRoadPath(
  graph: RoadGraph,
  startNodeId: string,
  goalNodeId: string,
  options?: PathQueryOptions
): RoadPathResult {
  const laneOffset = options?.laneOffsetTiles ?? 0.16;
  const turnFillet = options?.turnFilletTiles ?? 0.24;

  const startIdx = graph.nodeIndexById.get(startNodeId);
  const goalIdx = graph.nodeIndexById.get(goalNodeId);
  if (startIdx === undefined || goalIdx === undefined) {
    return {
      reachable: false,
      nodeIds: [],
      edges: [],
      polyline: [],
      intersectionPointIndices: [],
      totalLengthTiles: 0,
      reason:
        startIdx === undefined
          ? `Unknown start road node: ${startNodeId}`
          : `Unknown destination road node: ${goalNodeId}`,
    };
  }

  // Chain multi-leg query if viaNodeIds are specified
  const legStops = [startNodeId, ...(options?.viaNodeIds ?? []), goalNodeId];
  const fullNodeIds: string[] = [];
  const fullEdges: DirectedEdge[] = [];

  for (let leg = 0; leg < legStops.length - 1; leg += 1) {
    const legStart = legStops[leg];
    const legGoal = legStops[leg + 1];
    const legRes = runWeightedDijkstraSingleLeg(
      graph,
      legStart,
      legGoal,
      options?.avoidNodeIds,
      options?.disruptedSegmentIds
    );
    if (!legRes.reachable) {
      return {
        reachable: false,
        nodeIds: [],
        edges: [],
        polyline: [],
        intersectionPointIndices: [],
        totalLengthTiles: 0,
        reason: legRes.reason,
      };
    }

    for (let i = 0; i < legRes.nodeIds.length; i += 1) {
      if (leg > 0 && i === 0) continue; // avoid duplicating shared join node
      fullNodeIds.push(legRes.nodeIds[i]);
    }
    for (const e of legRes.edges) {
      fullEdges.push(e);
    }
  }

  const { polyline, intersectionPointIndices, totalLengthTiles } =
    buildSmoothLanePolyline(graph, fullNodeIds, laneOffset, turnFillet);

  return {
    reachable: true,
    nodeIds: fullNodeIds,
    edges: fullEdges,
    polyline,
    intersectionPointIndices,
    totalLengthTiles,
  };
}

function runWeightedDijkstraSingleLeg(
  graph: RoadGraph,
  startNodeId: string,
  goalNodeId: string,
  avoidNodeIds?: readonly string[],
  disruptedSegmentIds?: ReadonlySet<string>
): { reachable: boolean; nodeIds: string[]; edges: DirectedEdge[]; reason?: string } {
  const startIdx = graph.nodeIndexById.get(startNodeId);
  const goalIdx = graph.nodeIndexById.get(goalNodeId);
  if (startIdx === undefined || goalIdx === undefined) {
    return {
      reachable: false,
      nodeIds: [],
      edges: [],
      reason: `Invalid road node in leg (${startNodeId} -> ${goalNodeId}).`,
    };
  }
  if (startIdx === goalIdx) {
    return { reachable: true, nodeIds: [startNodeId], edges: [] };
  }

  const n = graph.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const visited = new Uint8Array(n);
  const parent = new Int32Array(n).fill(-1);
  const parentEdge: (DirectedEdge | null)[] = Array.from({ length: n }, () => null);

  if (avoidNodeIds) {
    for (const id of avoidNodeIds) {
      const idx = graph.nodeIndexById.get(id);
      if (idx !== undefined && idx !== startIdx && idx !== goalIdx) {
        visited[idx] = 2;
      }
    }
  }

  dist[startIdx] = 0;

  for (let step = 0; step < n; step += 1) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < n; i += 1) {
      if (visited[i] === 0 && dist[i] < bestDist) {
        bestDist = dist[i];
        bestIdx = i;
      }
    }
    if (bestIdx === -1 || bestIdx === goalIdx) break;
    visited[bestIdx] = 1;

    const edges = graph.adjacency[bestIdx];
    for (let i = 0; i < edges.length; i += 1) {
      const edge = edges[i];
      const next = edge.toIndex;
      if (visited[next] !== 0) continue;
      const edgeWeight =
        disruptedSegmentIds && disruptedSegmentIds.has(edge.segmentId)
          ? edge.weight * 4.5
          : edge.weight;
      const cand = bestDist + edgeWeight;
      if (cand < dist[next] - 1e-9) {
        dist[next] = cand;
        parent[next] = bestIdx;
        parentEdge[next] = edge;
      }
    }
  }

  if (!Number.isFinite(dist[goalIdx])) {
    return {
      reachable: false,
      nodeIds: [],
      edges: [],
      reason: `No connected road path from ${startNodeId} to ${goalNodeId}.`,
    };
  }

  const nodeIds: string[] = [];
  const edges: DirectedEdge[] = [];
  let cur = goalIdx;
  while (cur !== -1) {
    nodeIds.push(graph.nodes[cur].id);
    const e = parentEdge[cur];
    if (e) edges.push(e);
    cur = parent[cur];
  }
  nodeIds.reverse();
  edges.reverse();
  return { reachable: true, nodeIds, edges };
}

/**
 * Converts a sequence of road nodes into a continuous left-hand-traffic (Zimbabwe)
 * polyline with smooth 3-point turn fillets at every intersection corner.
 */
function buildSmoothLanePolyline(
  graph: RoadGraph,
  nodeIds: readonly string[],
  laneOffset: number,
  turnFillet: number
): {
  polyline: GridPoint[];
  intersectionPointIndices: number[];
  totalLengthTiles: number;
} {
  if (nodeIds.length === 0) {
    return { polyline: [], intersectionPointIndices: [], totalLengthTiles: 0 };
  }
  const nodes: RoadNode[] = nodeIds
    .map((id) => graph.nodeById.get(id))
    .filter((n): n is RoadNode => Boolean(n));

  if (nodes.length === 1) {
    return {
      polyline: [{ x: nodes[0].x, y: nodes[0].y }],
      intersectionPointIndices: [],
      totalLengthTiles: 0,
    };
  }

  // Left-hand-side perpendicular normal in screen/grid (x right, y down) for travel vector (dx, dy):
  // Left of travel direction (dx, dy) is (dy, -dx) normalized!
  const leftNormal = (dx: number, dy: number): GridPoint => {
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return { x: 0, y: 0 };
    return { x: dy / len, y: -dx / len };
  };

  const polyline: GridPoint[] = [];
  const intersectionPointIndices: number[] = [];

  for (let i = 0; i < nodes.length; i += 1) {
    const cur = nodes[i];
    const isFirst = i === 0;
    const isLast = i === nodes.length - 1;

    if (isFirst) {
      const next = nodes[1];
      const n = leftNormal(next.x - cur.x, next.y - cur.y);
      const offsetScale = cur.kind === 'rank_bay' ? 0 : laneOffset;
      polyline.push({
        x: cur.x + n.x * offsetScale,
        y: cur.y + n.y * offsetScale,
      });
      continue;
    }

    if (isLast) {
      const prev = nodes[i - 1];
      const n = leftNormal(cur.x - prev.x, cur.y - prev.y);
      const offsetScale = cur.kind === 'rank_bay' ? 0 : laneOffset;
      polyline.push({
        x: cur.x + n.x * offsetScale,
        y: cur.y + n.y * offsetScale,
      });
      continue;
    }

    const prev = nodes[i - 1];
    const next = nodes[i + 1];
    const inDx = cur.x - prev.x;
    const inDy = cur.y - prev.y;
    const outDx = next.x - cur.x;
    const outDy = next.y - cur.y;
    const inLen = Math.hypot(inDx, inDy);
    const outLen = Math.hypot(outDx, outDy);

    if (inLen < 1e-6 || outLen < 1e-6) continue;

    const inUx = inDx / inLen;
    const inUy = inDy / inLen;
    const outUx = outDx / outLen;
    const outUy = outDy / outLen;
    const nIn = leftNormal(inDx, inDy);
    const nOut = leftNormal(outDx, outDy);

    const dot = inUx * outUx + inUy * outUy;
    const offsetCur = cur.kind === 'rank_bay' ? 0 : laneOffset;

    if (dot > 0.92) {
      // Straight through intersection
      const idx = polyline.length;
      polyline.push({
        x: cur.x + nIn.x * offsetCur,
        y: cur.y + nIn.y * offsetCur,
      });
      if (cur.kind === 'intersection') {
        intersectionPointIndices.push(idx);
      }
    } else {
      // Genuine turn at intersection — insert smooth entry, apex & exit fillet points
      const r = Math.min(turnFillet, inLen * 0.35, outLen * 0.35);
      const pEntry: GridPoint = {
        x: cur.x - inUx * r + nIn.x * offsetCur,
        y: cur.y - inUy * r + nIn.y * offsetCur,
      };
      const pExit: GridPoint = {
        x: cur.x + outUx * r + nOut.x * offsetCur,
        y: cur.y + outUy * r + nOut.y * offsetCur,
      };
      // Quadratic Bezier midpoint at t=0.5 biased toward corner apex
      const cornerX = cur.x + ((nIn.x + nOut.x) * 0.5) * offsetCur;
      const cornerY = cur.y + ((nIn.y + nOut.y) * 0.5) * offsetCur;
      const pMid: GridPoint = {
        x: 0.25 * pEntry.x + 0.5 * cornerX + 0.25 * pExit.x,
        y: 0.25 * pEntry.y + 0.5 * cornerY + 0.25 * pExit.y,
      };

      const entryIdx = polyline.length;
      polyline.push(pEntry, pMid, pExit);
      intersectionPointIndices.push(entryIdx, entryIdx + 1, entryIdx + 2);
    }
  }

  let totalLengthTiles = 0;
  for (let i = 0; i < polyline.length - 1; i += 1) {
    totalLengthTiles += Math.hypot(
      polyline[i + 1].x - polyline[i].x,
      polyline[i + 1].y - polyline[i].y
    );
  }

  return { polyline, intersectionPointIndices, totalLengthTiles };
}

export interface OpenPathStepResult {
  position: GridPoint;
  heading: HeadingDirection;
  headingAngleRad: number;
  waypointIndex: number;
  segmentProgress: number;
  distanceTilesMoved: number;
  reachedDestination: boolean;
  approachingIntersection: boolean;
}

/**
 * Pure, deterministic, frame-rate-independent traversal along an open road polyline
 * (from CBD Rank -> Destination Terminal, or Destination Terminal -> CBD Rank).
 * Automatically slows smoothly when crossing intersection turn zones.
 */
export function advanceAlongRoadPolyline(
  polyline: readonly GridPoint[],
  intersectionIndices: readonly number[],
  currentWaypointIndex: number,
  currentSegmentProgress: number,
  baseDistanceTilesToMove: number
): OpenPathStepResult {
  if (polyline.length < 2) {
    const pt = polyline[0] ?? { x: 0, y: 0 };
    return {
      position: { ...pt },
      heading: 'SE',
      headingAngleRad: 0,
      waypointIndex: 0,
      segmentProgress: 0,
      distanceTilesMoved: 0,
      reachedDestination: true,
      approachingIntersection: false,
    };
  }

  const maxSegIdx = polyline.length - 2;
  let idx = Math.max(0, Math.min(maxSegIdx, currentWaypointIndex));
  let progress = Math.max(0, Math.min(1, currentSegmentProgress));

  const intersectionSet = new Set(intersectionIndices);
  const nearIntersection =
    intersectionSet.has(idx) ||
    intersectionSet.has(idx + 1);

  // Realistic intersection deceleration (65% cruise speed through junctions/turns)
  const speedScale = nearIntersection ? 0.65 : 1.0;
  let remaining = Math.max(0, baseDistanceTilesToMove * speedScale);
  let moved = 0;
  let reachedDestination = false;

  let guard = 0;
  while (remaining > 1e-6 && guard < 128) {
    guard += 1;
    const from = polyline[idx];
    const to = polyline[idx + 1];
    const segLen = Math.hypot(to.x - from.x, to.y - from.y);

    if (segLen < 1e-6) {
      if (idx >= maxSegIdx) {
        reachedDestination = true;
        progress = 1;
        break;
      }
      idx += 1;
      progress = 0;
      continue;
    }

    const distLeft = (1 - progress) * segLen;
    if (remaining >= distLeft - 1e-7) {
      remaining -= distLeft;
      moved += distLeft;
      if (idx >= maxSegIdx) {
        progress = 1;
        reachedDestination = true;
        remaining = 0;
        break;
      }
      idx += 1;
      progress = 0;
    } else {
      progress += remaining / segLen;
      moved += remaining;
      remaining = 0;
    }
  }

  const from = polyline[idx];
  const to = polyline[idx + 1];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const position: GridPoint = {
    x: from.x + dx * progress,
    y: from.y + dy * progress,
  };

  return {
    position,
    heading: vectorToHeading(dx, dy),
    headingAngleRad: Math.atan2(dy, dx),
    waypointIndex: idx,
    segmentProgress: progress,
    distanceTilesMoved: moved,
    reachedDestination,
    approachingIntersection: nearIntersection,
  };
}
