import type { GridPoint } from '../simulation/types';
import type { MetropolitanDistrictId } from '../world/metropolitanHarare';

export type RoadNodeKind = 'intersection' | 'rank_bay' | 'terminal' | 'waypoint';
export type RoadClass = 'major' | 'minor' | 'rank_apron';
export type HarareDistrictId = MetropolitanDistrictId;

export interface RoadNode {
  id: string;
  name: string;
  x: number;
  y: number;
  kind: RoadNodeKind;
  district: HarareDistrictId;
}

export interface RoadSegment {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  roadName: string;
  roadClass: RoadClass;
  lengthTiles: number;
  speedLimitFactor: number;
  bidirectional: boolean;
}

export interface DirectedEdge {
  segmentId: string;
  fromIndex: number;
  toIndex: number;
  fromNodeId: string;
  toNodeId: string;
  roadName: string;
  roadClass: RoadClass;
  lengthTiles: number;
  weight: number;
}

export interface RoadGraphValidationResult {
  valid: boolean;
  errors: string[];
  nodeCount: number;
  segmentCount: number;
  intersectionCount: number;
}

export interface RoadGraph {
  nodes: readonly RoadNode[];
  segments: readonly RoadSegment[];
  nodeById: ReadonlyMap<string, RoadNode>;
  nodeIndexById: ReadonlyMap<string, number>;
  adjacency: readonly (readonly DirectedEdge[])[];
}

/**
 * Pure, deterministic builder for a reusable directed/bidirectional road graph.
 * Validates all node IDs and precomputes indexed adjacency lists for zero-GC typed-array search.
 */
export function buildRoadGraph(
  nodes: readonly RoadNode[],
  rawSegments: readonly Omit<RoadSegment, 'lengthTiles'>[]
): RoadGraph {
  const nodeById = new Map<string, RoadNode>();
  const nodeIndexById = new Map<string, number>();

  nodes.forEach((node, idx) => {
    nodeById.set(node.id, node);
    nodeIndexById.set(node.id, idx);
  });

  const segments: RoadSegment[] = [];
  const adjacency: DirectedEdge[][] = Array.from({ length: nodes.length }, () => []);

  for (const raw of rawSegments) {
    const fromNode = nodeById.get(raw.fromNodeId);
    const toNode = nodeById.get(raw.toNodeId);
    const fromIndex = nodeIndexById.get(raw.fromNodeId);
    const toIndex = nodeIndexById.get(raw.toNodeId);

    const lengthTiles =
      fromNode && toNode ? Math.hypot(toNode.x - fromNode.x, toNode.y - fromNode.y) : 0;

    const seg: RoadSegment = {
      ...raw,
      lengthTiles,
    };
    segments.push(seg);

    if (fromIndex === undefined || toIndex === undefined || fromIndex === toIndex) {
      continue;
    }

    const safeSpeed = Math.max(0.25, raw.speedLimitFactor);
    const weight = lengthTiles / safeSpeed;

    adjacency[fromIndex].push({
      segmentId: seg.id,
      fromIndex,
      toIndex,
      fromNodeId: seg.fromNodeId,
      toNodeId: seg.toNodeId,
      roadName: seg.roadName,
      roadClass: seg.roadClass,
      lengthTiles,
      weight,
    });

    if (seg.bidirectional) {
      adjacency[toIndex].push({
        segmentId: seg.id,
        fromIndex: toIndex,
        toIndex: fromIndex,
        fromNodeId: seg.toNodeId,
        toNodeId: seg.fromNodeId,
        roadName: seg.roadName,
        roadClass: seg.roadClass,
        lengthTiles,
        weight,
      });
    }
  }

  // Sort adjacency lists deterministically by destination node index
  for (const list of adjacency) {
    list.sort((a, b) => a.toIndex - b.toIndex || a.segmentId.localeCompare(b.segmentId));
  }

  return {
    nodes,
    segments,
    nodeById,
    nodeIndexById,
    adjacency,
  };
}

/**
 * Validates road graph structural integrity: unique node IDs, valid segment endpoints,
 * non-zero segment lengths, and connected intersections.
 */
export function validateRoadGraph(graph: RoadGraph): RoadGraphValidationResult {
  const errors: string[] = [];
  const seenNodeIds = new Set<string>();
  let intersectionCount = 0;

  for (const node of graph.nodes) {
    if (seenNodeIds.has(node.id)) {
      errors.push(`Duplicate road node ID: ${node.id}`);
    }
    seenNodeIds.add(node.id);
    if (node.kind === 'intersection') {
      intersectionCount += 1;
      const idx = graph.nodeIndexById.get(node.id)!;
      if (graph.adjacency[idx].length < 2) {
        errors.push(`Intersection ${node.id} has fewer than 2 outgoing connections.`);
      }
    }
  }

  for (const seg of graph.segments) {
    if (!graph.nodeById.has(seg.fromNodeId)) {
      errors.push(`Segment ${seg.id} references unknown fromNodeId: ${seg.fromNodeId}`);
    }
    if (!graph.nodeById.has(seg.toNodeId)) {
      errors.push(`Segment ${seg.id} references unknown toNodeId: ${seg.toNodeId}`);
    }
    if (seg.fromNodeId === seg.toNodeId) {
      errors.push(`Segment ${seg.id} forms an invalid self-loop on ${seg.fromNodeId}`);
    }
    if (seg.lengthTiles <= 0) {
      errors.push(`Segment ${seg.id} has non-positive length (${seg.lengthTiles}).`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    nodeCount: graph.nodes.length,
    segmentCount: graph.segments.length,
    intersectionCount,
  };
}

/**
 * Authoritative Compact Harare Interconnected Road Graph (KE-D2).
 * All five Harare commuter corridors share this road graph with the CBD Central Rank
 * acting as the central interchange connecting Avondale (North), Warren Park (West),
 * Mbare Musika (South-Central), Glen View (South-West), and Chitungwiza (South-East).
 *
 * Grid coordinate convention: tile (x, y) road centerline runs at (x + 0.5, y + 0.5).
 */
export function createHarareRoadGraph(): RoadGraph {
  const nodes: RoadNode[] = [
    // --- CBD Central Rank Interchange (y = 8.5 apron) ---
    { id: 'cbd_rank_west', name: 'Central Rank Entry (West)', x: 5.5, y: 8.5, kind: 'waypoint', district: 'cbd' },
    { id: 'cbd_bay_1', name: 'Central Rank · Bay 1', x: 7.2, y: 8.2, kind: 'rank_bay', district: 'cbd' },
    { id: 'cbd_bay_2', name: 'Central Rank · Bay 2', x: 8.8, y: 8.2, kind: 'rank_bay', district: 'cbd' },
    { id: 'cbd_bay_3', name: 'Central Rank · Bay 3', x: 10.4, y: 8.2, kind: 'rank_bay', district: 'cbd' },
    { id: 'cbd_rank_east', name: 'Central Rank Exit (East)', x: 12.5, y: 8.5, kind: 'waypoint', district: 'cbd' },

    // --- Core CBD Arterial Intersections (Chinhoyi St x=3.5, Julius Nyerere x=14.5; Samora y=3.5, Jason Moyo y=8.5, Mazorodze y=14.5) ---
    { id: 'int_chinhoyi_samora', name: 'Chinhoyi St & Samora Machel Ave', x: 3.5, y: 3.5, kind: 'intersection', district: 'cbd' },
    { id: 'int_avondale_samora', name: 'Avondale Dr & Samora Machel Ave', x: 9.5, y: 3.5, kind: 'intersection', district: 'avondale' },
    { id: 'int_nyerere_samora', name: 'Julius Nyerere & Samora Machel Ave', x: 14.5, y: 3.5, kind: 'intersection', district: 'cbd' },
    { id: 'int_chinhoyi_rank', name: 'Chinhoyi St & Jason Moyo Ave', x: 3.5, y: 8.5, kind: 'intersection', district: 'cbd' },
    { id: 'int_nyerere_rank', name: 'Julius Nyerere & Jason Moyo Ave', x: 14.5, y: 8.5, kind: 'intersection', district: 'cbd' },
    { id: 'int_chinhoyi_mazorodze', name: 'Chinhoyi St & Simon Mazorodze Rd', x: 3.5, y: 14.5, kind: 'intersection', district: 'mbare' },
    { id: 'int_nyerere_mazorodze', name: 'Julius Nyerere & Simon Mazorodze Rd', x: 14.5, y: 14.5, kind: 'intersection', district: 'mbare' },

    // --- Corridor 1: Mbare Musika (South-Central Market) ---
    { id: 'term_mbare', name: 'Mbare Musika Terminal', x: 8.5, y: 14.5, kind: 'terminal', district: 'mbare' },

    // --- Corridor 2: Avondale (North Commercial & Leafy Suburb) ---
    { id: 'int_avondale_east', name: 'Avondale Rd & Julius Nyerere North', x: 14.5, y: 1.5, kind: 'intersection', district: 'avondale' },
    { id: 'term_avondale', name: 'Avondale Shopping Plaza Terminal', x: 9.5, y: 1.5, kind: 'terminal', district: 'avondale' },

    // --- Corridor 3: Warren Park (Western Residential Corridor) ---
    { id: 'int_warren_north', name: 'Warren Park Way & Samora West', x: 1.5, y: 3.5, kind: 'intersection', district: 'warren_park' },
    { id: 'term_warren_park', name: 'Warren Park D Terminal', x: 1.5, y: 6.0, kind: 'terminal', district: 'warren_park' },
    { id: 'int_warren_south', name: 'Warren Park Way & Bulawayo Rd', x: 1.5, y: 8.5, kind: 'intersection', district: 'warren_park' },

    // --- Corridor 4: Glen View (South-Western Residential & Industrial Corridor) ---
    { id: 'term_glen_view', name: 'Glen View Area 8 Terminal', x: 1.5, y: 14.5, kind: 'terminal', district: 'glen_view' },
    { id: 'int_glen_view_sw', name: 'High Glen Rd & Willowvale Link', x: 1.5, y: 16.5, kind: 'intersection', district: 'glen_view' },
    { id: 'int_chinhoyi_south', name: 'Chinhoyi South & Willowvale Link', x: 3.5, y: 16.5, kind: 'intersection', district: 'glen_view' },

    // --- Corridor 5: Chitungwiza (Long South-Eastern Suburban Highway) ---
    { id: 'int_seke_north', name: 'Seke Highway & Enterprise Link', x: 16.5, y: 8.5, kind: 'intersection', district: 'chitungwiza' },
    { id: 'term_chitungwiza', name: 'Chitungwiza Makoni Terminal', x: 16.5, y: 14.5, kind: 'terminal', district: 'chitungwiza' },
    { id: 'int_seke_south', name: 'Seke Highway & Unit L Loop', x: 16.5, y: 16.5, kind: 'intersection', district: 'chitungwiza' },
    { id: 'int_nyerere_south', name: 'Julius Nyerere South & Seke Loop', x: 14.5, y: 16.5, kind: 'intersection', district: 'chitungwiza' },
  ];

  const segments: Omit<RoadSegment, 'lengthTiles'>[] = [
    // --- CBD Central Rank Apron Spine (bidirectional for dispatch & approach, connected cleanly to Chinhoyi & Julius Nyerere) ---
    { id: 'seg_rank_entry', fromNodeId: 'int_chinhoyi_rank', toNodeId: 'cbd_rank_west', roadName: 'Jason Moyo Ave', roadClass: 'major', speedLimitFactor: 0.9, bidirectional: true },
    { id: 'seg_rank_b1', fromNodeId: 'cbd_rank_west', toNodeId: 'cbd_bay_1', roadName: 'Central Rank Apron', roadClass: 'rank_apron', speedLimitFactor: 0.72, bidirectional: true },
    { id: 'seg_rank_b12', fromNodeId: 'cbd_bay_1', toNodeId: 'cbd_bay_2', roadName: 'Central Rank Apron', roadClass: 'rank_apron', speedLimitFactor: 0.72, bidirectional: true },
    { id: 'seg_rank_b23', fromNodeId: 'cbd_bay_2', toNodeId: 'cbd_bay_3', roadName: 'Central Rank Apron', roadClass: 'rank_apron', speedLimitFactor: 0.72, bidirectional: true },
    { id: 'seg_rank_exit', fromNodeId: 'cbd_bay_3', toNodeId: 'cbd_rank_east', roadName: 'Central Rank Apron', roadClass: 'rank_apron', speedLimitFactor: 0.72, bidirectional: true },
    { id: 'seg_rank_nyerere', fromNodeId: 'cbd_rank_east', toNodeId: 'int_nyerere_rank', roadName: 'Jason Moyo Ave', roadClass: 'major', speedLimitFactor: 0.9, bidirectional: true },

    // --- Core CBD Arterial Ring (Samora Machel, Chinhoyi St, Julius Nyerere, Simon Mazorodze) ---
    { id: 'seg_samora_w', fromNodeId: 'int_chinhoyi_samora', toNodeId: 'int_avondale_samora', roadName: 'Samora Machel Ave', roadClass: 'major', speedLimitFactor: 1.05, bidirectional: true },
    { id: 'seg_samora_e', fromNodeId: 'int_avondale_samora', toNodeId: 'int_nyerere_samora', roadName: 'Samora Machel Ave', roadClass: 'major', speedLimitFactor: 1.05, bidirectional: true },
    { id: 'seg_chinhoyi_n', fromNodeId: 'int_chinhoyi_samora', toNodeId: 'int_chinhoyi_rank', roadName: 'Chinhoyi St', roadClass: 'major', speedLimitFactor: 1.0, bidirectional: true },
    { id: 'seg_chinhoyi_s', fromNodeId: 'int_chinhoyi_rank', toNodeId: 'int_chinhoyi_mazorodze', roadName: 'Chinhoyi St', roadClass: 'major', speedLimitFactor: 1.0, bidirectional: true },
    { id: 'seg_nyerere_n', fromNodeId: 'int_nyerere_samora', toNodeId: 'int_nyerere_rank', roadName: 'Julius Nyerere Way', roadClass: 'major', speedLimitFactor: 1.0, bidirectional: true },
    { id: 'seg_nyerere_s', fromNodeId: 'int_nyerere_rank', toNodeId: 'int_nyerere_mazorodze', roadName: 'Julius Nyerere Way', roadClass: 'major', speedLimitFactor: 1.0, bidirectional: true },
    { id: 'seg_mazorodze_w', fromNodeId: 'int_chinhoyi_mazorodze', toNodeId: 'term_mbare', roadName: 'Simon Mazorodze Rd', roadClass: 'major', speedLimitFactor: 0.98, bidirectional: true },
    { id: 'seg_mazorodze_e', fromNodeId: 'term_mbare', toNodeId: 'int_nyerere_mazorodze', roadName: 'Simon Mazorodze Rd', roadClass: 'major', speedLimitFactor: 0.98, bidirectional: true },

    // --- Avondale Corridor (North Minor Collector & Loop) ---
    { id: 'seg_avondale_dr', fromNodeId: 'int_avondale_samora', toNodeId: 'term_avondale', roadName: 'Avondale Drive', roadClass: 'minor', speedLimitFactor: 0.88, bidirectional: true },
    { id: 'seg_avondale_ring', fromNodeId: 'term_avondale', toNodeId: 'int_avondale_east', roadName: 'King George Rd', roadClass: 'minor', speedLimitFactor: 0.88, bidirectional: true },
    { id: 'seg_nyerere_ext_n', fromNodeId: 'int_nyerere_samora', toNodeId: 'int_avondale_east', roadName: 'Julius Nyerere North', roadClass: 'minor', speedLimitFactor: 0.9, bidirectional: true },

    // --- Warren Park Corridor (West Residential Arterial & Collector) ---
    { id: 'seg_samora_far_w', fromNodeId: 'int_warren_north', toNodeId: 'int_chinhoyi_samora', roadName: 'Samora Machel West', roadClass: 'minor', speedLimitFactor: 0.92, bidirectional: true },
    { id: 'seg_warren_n', fromNodeId: 'int_warren_north', toNodeId: 'term_warren_park', roadName: 'Warren Park Way', roadClass: 'minor', speedLimitFactor: 0.88, bidirectional: true },
    { id: 'seg_warren_s', fromNodeId: 'term_warren_park', toNodeId: 'int_warren_south', roadName: 'Warren Park Way', roadClass: 'minor', speedLimitFactor: 0.88, bidirectional: true },
    { id: 'seg_bulawayo_rd', fromNodeId: 'int_warren_south', toNodeId: 'int_chinhoyi_rank', roadName: 'Bulawayo Rd', roadClass: 'major', speedLimitFactor: 1.0, bidirectional: true },

    // --- Glen View Corridor (South-West Industrial & Residential Arterial) ---
    { id: 'seg_high_glen_n', fromNodeId: 'int_warren_south', toNodeId: 'term_glen_view', roadName: 'High Glen Rd', roadClass: 'minor', speedLimitFactor: 0.92, bidirectional: true },
    { id: 'seg_glen_view_e', fromNodeId: 'term_glen_view', toNodeId: 'int_chinhoyi_mazorodze', roadName: 'Willowvale Rd', roadClass: 'major', speedLimitFactor: 0.96, bidirectional: true },
    { id: 'seg_glen_view_loop_w', fromNodeId: 'term_glen_view', toNodeId: 'int_glen_view_sw', roadName: 'Glen View Way', roadClass: 'minor', speedLimitFactor: 0.85, bidirectional: true },
    { id: 'seg_glen_view_loop_s', fromNodeId: 'int_glen_view_sw', toNodeId: 'int_chinhoyi_south', roadName: 'Glen View Way', roadClass: 'minor', speedLimitFactor: 0.85, bidirectional: true },
    { id: 'seg_chinhoyi_ext_s', fromNodeId: 'int_chinhoyi_mazorodze', toNodeId: 'int_chinhoyi_south', roadName: 'Chinhoyi South', roadClass: 'minor', speedLimitFactor: 0.88, bidirectional: true },

    // --- Chitungwiza Corridor (South-East Seke Highway Arterial & Loop) ---
    { id: 'seg_seke_entry', fromNodeId: 'int_nyerere_rank', toNodeId: 'int_seke_north', roadName: 'Seke Highway Link', roadClass: 'major', speedLimitFactor: 1.08, bidirectional: true },
    { id: 'seg_seke_hwy', fromNodeId: 'int_seke_north', toNodeId: 'term_chitungwiza', roadName: 'Seke Highway', roadClass: 'major', speedLimitFactor: 1.12, bidirectional: true },
    { id: 'seg_chitungwiza_link', fromNodeId: 'int_nyerere_mazorodze', toNodeId: 'term_chitungwiza', roadName: 'Chitungwiza Rd', roadClass: 'major', speedLimitFactor: 1.0, bidirectional: true },
    { id: 'seg_seke_loop_e', fromNodeId: 'term_chitungwiza', toNodeId: 'int_seke_south', roadName: 'Makoni Loop', roadClass: 'minor', speedLimitFactor: 0.86, bidirectional: true },
    { id: 'seg_seke_loop_s', fromNodeId: 'int_seke_south', toNodeId: 'int_nyerere_south', roadName: 'Makoni Loop', roadClass: 'minor', speedLimitFactor: 0.86, bidirectional: true },
    { id: 'seg_nyerere_ext_s', fromNodeId: 'int_nyerere_mazorodze', toNodeId: 'int_nyerere_south', roadName: 'Julius Nyerere South', roadClass: 'minor', speedLimitFactor: 0.9, bidirectional: true },
  ];

  return buildRoadGraph(nodes, segments);
}

/**
 * Helper to look up grid coordinates for a road node.
 */
export function getRoadNodePoint(graph: RoadGraph, nodeId: string): GridPoint | null {
  const n = graph.nodeById.get(nodeId);
  return n ? { x: n.x, y: n.y } : null;
}

/** Singleton shared Harare Road Graph (pure data, deterministic). */
export const HARARE_ROAD_GRAPH: RoadGraph = createHarareRoadGraph();
