import { describe, expect, it } from 'vitest';
import {
  getRouteById,
  HARARE_ROUTES,
  resolveRouteDirectionalPath,
} from '../../src/game/routes/harareRoutes';
import {
  advanceAlongRoadPolyline,
  findOptimalRoadPath,
  findShortestNodePathBFS,
} from '../../src/game/routes/pathfinding';
import {
  buildRoadGraph,
  createHarareRoadGraph,
  HARARE_ROAD_GRAPH,
  validateRoadGraph,
} from '../../src/game/routes/roadGraph';
import {
  assignVehicleToOwnedRoute,
  attemptAcquireRoute,
  computeRouteCoverageSummary,
  createInitialRouteStates,
  dispatchAssignedVehicle,
} from '../../src/game/routes/routeManager';
import { createInitialFleet } from '../../src/game/vehicles/catalog';

describe('KE-D2 Road Graph & Deterministic Pathfinding', () => {
  it('builds and validates the complete interconnected Harare road graph', () => {
    const graph = createHarareRoadGraph();
    const validation = validateRoadGraph(graph);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(validation.nodeCount).toBeGreaterThanOrEqual(20);
    expect(validation.intersectionCount).toBeGreaterThanOrEqual(12);
    expect(validation.segmentCount).toBeGreaterThanOrEqual(25);
  });

  it('detects invalid segment references and disconnected intersections in road graph validation', () => {
    const badGraph = buildRoadGraph(
      [
        { id: 'a', name: 'Node A', x: 1, y: 1, kind: 'intersection', district: 'cbd' },
        { id: 'b', name: 'Node B', x: 4, y: 1, kind: 'terminal', district: 'mbare' },
      ],
      [
        {
          id: 'bad_seg',
          fromNodeId: 'a',
          toNodeId: 'missing_node',
          roadName: 'Broken Rd',
          roadClass: 'minor',
          speedLimitFactor: 1,
          bidirectional: true,
        },
      ]
    );

    const validation = validateRoadGraph(badGraph);
    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('finds deterministic shortest paths via preallocated BFS and weighted Dijkstra', () => {
    const bfs1 = findShortestNodePathBFS(HARARE_ROAD_GRAPH, 'cbd_bay_1', 'term_chitungwiza');
    const bfs2 = findShortestNodePathBFS(HARARE_ROAD_GRAPH, 'cbd_bay_1', 'term_chitungwiza');
    expect(bfs1.reachable).toBe(true);
    expect(bfs1.nodeIds).toEqual(bfs2.nodeIds);
    expect(bfs1.nodeIds[0]).toBe('cbd_bay_1');
    expect(bfs1.nodeIds[bfs1.nodeIds.length - 1]).toBe('term_chitungwiza');

    const w1 = findOptimalRoadPath(HARARE_ROAD_GRAPH, 'cbd_bay_2', 'term_warren_park');
    const w2 = findOptimalRoadPath(HARARE_ROAD_GRAPH, 'cbd_bay_2', 'term_warren_park');
    expect(w1.reachable).toBe(true);
    expect(w1.nodeIds).toEqual(w2.nodeIds);
    expect(w1.polyline).toEqual(w2.polyline);
    expect(w1.totalLengthTiles).toBeGreaterThan(5);
  });

  it('fails safely on unknown or unreachable disconnected road destinations', () => {
    const unknown = findOptimalRoadPath(HARARE_ROAD_GRAPH, 'cbd_bay_1', 'nonexistent_suburb');
    expect(unknown.reachable).toBe(false);
    expect(unknown.polyline).toEqual([]);
    expect(unknown.reason).toMatch(/Unknown destination/i);

    const disconnected = buildRoadGraph(
      [
        { id: 'island_a', name: 'Island A', x: 0, y: 0, kind: 'terminal', district: 'cbd' },
        { id: 'island_b', name: 'Island B', x: 10, y: 10, kind: 'terminal', district: 'avondale' },
      ],
      []
    );
    const bfsRes = findShortestNodePathBFS(disconnected, 'island_a', 'island_b');
    const dijkstraRes = findOptimalRoadPath(disconnected, 'island_a', 'island_b');
    expect(bfsRes.reachable).toBe(false);
    expect(dijkstraRes.reachable).toBe(false);
  });

  it('resolves valid outbound and return intersection paths for all 14 Greater Harare routes', () => {
    expect(HARARE_ROUTES).toHaveLength(14);
    for (const route of HARARE_ROUTES) {
      const outbound = resolveRouteDirectionalPath(route, 'outbound', HARARE_ROAD_GRAPH);
      const ret = resolveRouteDirectionalPath(route, 'return', HARARE_ROAD_GRAPH);

      expect(outbound.reachable).toBe(true);
      expect(ret.reachable).toBe(true);
      expect(outbound.nodeIds[0]).toBe(route.originNodeId);
      expect(outbound.nodeIds[outbound.nodeIds.length - 1]).toBe(route.destinationNodeId);
      expect(ret.nodeIds[0]).toBe(route.destinationNodeId);
      expect(ret.nodeIds[ret.nodeIds.length - 1]).toBe(route.originNodeId);
      expect(outbound.intersectionPointIndices.length).toBeGreaterThan(0);
      expect(ret.intersectionPointIndices.length).toBeGreaterThan(0);
    }
  });

  it('advances deterministically along road polylines and slows cleanly through intersections', () => {
    const chitungwiza = getRouteById('chitungwiza-cbd')!;
    const outPath = resolveRouteDirectionalPath(chitungwiza, 'outbound', HARARE_ROAD_GRAPH);

    // Identical inputs yield identical outputs
    const s1 = advanceAlongRoadPolyline(outPath.polyline, outPath.intersectionPointIndices, 0, 0, 2.5);
    const s2 = advanceAlongRoadPolyline(outPath.polyline, outPath.intersectionPointIndices, 0, 0, 2.5);
    expect(s1).toEqual(s2);

    // Intersection point moves slower than cruise point for same requested distance
    const intIdx = outPath.intersectionPointIndices[0];
    const cruiseStep = advanceAlongRoadPolyline(outPath.polyline, [], 0, 0, 0.5);
    const turnStep = advanceAlongRoadPolyline(
      outPath.polyline,
      outPath.intersectionPointIndices,
      intIdx,
      0,
      0.5
    );
    expect(turnStep.approachingIntersection).toBe(true);
    expect(turnStep.distanceTilesMoved).toBeLessThan(cruiseStep.distanceTilesMoved);
  });
});

describe('KE-D2 Route Acquisition, Fleet Assignment & Dispatch Rules', () => {
  it('enforces route acquisition affordability, ownership updates, and duplicate prevention', () => {
    const states = createInitialRouteStates(['mbare-cbd']);

    // Unaffordable Chitungwiza ($2,800)
    const tooPoor = attemptAcquireRoute({
      routeId: 'chitungwiza-cbd',
      routeStates: states,
      availableCash: 1000,
      currentDay: 1,
    });
    expect(tooPoor.ok).toBe(false);
    expect(tooPoor.error).toMatch(/Insufficient funds/i);

    // Affordable Warren Park ($1,600)
    const bought = attemptAcquireRoute({
      routeId: 'warren-park-cbd',
      routeStates: states,
      availableCash: 5000,
      currentDay: 2,
    });
    expect(bought.ok).toBe(true);
    expect(bought.cost).toBe(1600);
    expect(states.find((s) => s.routeId === 'warren-park-cbd')?.owned).toBe(true);
    expect(states.find((s) => s.routeId === 'warren-park-cbd')?.acquiredOnDay).toBe(2);

    // Duplicate acquisition prevented
    const dup = attemptAcquireRoute({
      routeId: 'warren-park-cbd',
      routeStates: states,
      availableCash: 5000,
      currentDay: 2,
    });
    expect(dup.ok).toBe(false);
  });

  it('enforces fleet assignment rules, maintenance blocks, reassignment, and dispatch eligibility', () => {
    const states = createInitialRouteStates(['mbare-cbd', 'warren-park-cbd']);
    const fleet = createInitialFleet();
    const kombi = fleet[0]; // assigned to mbare-cbd, in_transit

    // Cannot assign to unowned route
    const unowned = assignVehicleToOwnedRoute({
      vehicle: kombi,
      routeId: 'chitungwiza-cbd',
      routeStates: states,
    });
    expect(unowned.ok).toBe(false);
    expect(unowned.error).toMatch(/acquire/i);

    // Prevent redundant duplicate assignment to same active route
    const dupAssign = assignVehicleToOwnedRoute({
      vehicle: kombi,
      routeId: 'mbare-cbd',
      routeStates: states,
    });
    expect(dupAssign.ok).toBe(false);

    // Reassign to owned warren-park-cbd (staged awaiting dispatch)
    const reassign = assignVehicleToOwnedRoute({
      vehicle: kombi,
      routeId: 'warren-park-cbd',
      routeStates: states,
      dispatchImmediately: false,
    });
    expect(reassign.ok).toBe(true);
    expect(kombi.assignedRouteId).toBe('warren-park-cbd');
    expect(kombi.awaitingDispatch).toBe(true);
    expect(kombi.status).toBe('idle');

    // Coverage summary accurately reflects awaiting dispatch & total capacity
    const coverage = computeRouteCoverageSummary(fleet, states);
    expect(coverage.perRoute['warren-park-cbd'].assignedVehicleIds).toContain(kombi.id);
    expect(coverage.awaitingDispatchVehicles).toBe(1);

    // Dispatch transitions cleanly to in_transit
    const disp = dispatchAssignedVehicle({ vehicle: kombi, routeStates: states });
    expect(disp.ok).toBe(true);
    expect(kombi.status).toBe('in_transit');
    expect(kombi.awaitingDispatch).toBe(false);

    // Maintenance vehicle cannot be reassigned or dispatched
    kombi.status = 'maintenance';
    expect(
      assignVehicleToOwnedRoute({ vehicle: kombi, routeId: 'mbare-cbd', routeStates: states }).ok
    ).toBe(false);
    expect(dispatchAssignedVehicle({ vehicle: kombi, routeStates: states }).ok).toBe(false);
  });
});
