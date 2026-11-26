import { describe, expect, it } from 'vitest';
import {
  computeRouteLoopLengthTiles,
  getRouteById,
  HARARE_ROUTES,
} from '../../src/game/routes/harareRoutes';
import {
  advanceAlongRouteLoop,
  vectorToHeading,
} from '../../src/game/vehicles/catalog';

describe('Vehicle movement and Harare route traversal', () => {
  it('defines all 14 Greater Harare routes with valid closed waypoint loops', () => {
    expect(HARARE_ROUTES).toHaveLength(14);
    for (const route of HARARE_ROUTES) {
      expect(route.waypoints.length).toBeGreaterThanOrEqual(4);
      expect(computeRouteLoopLengthTiles(route.waypoints)).toBeGreaterThan(15);
    }
  });

  it('maps grid velocity vectors to proper isometric cardinal headings', () => {
    expect(vectorToHeading(1, 0)).toBe('SE');
    expect(vectorToHeading(-1, 0)).toBe('NW');
    expect(vectorToHeading(0, 1)).toBe('SW');
    expect(vectorToHeading(0, -1)).toBe('NE');
  });

  it('interpolates position smoothly along a route segment and updates heading on turns', () => {
    const squareLoop = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 4 },
      { x: 0, y: 4 },
    ];

    // Move 2 tiles along first edge (0,0) -> (4,0) => SE
    const step1 = advanceAlongRouteLoop(squareLoop, 0, 0, 2, 0);
    expect(step1.position.x).toBeCloseTo(2, 5);
    expect(step1.position.y).toBeCloseTo(0, 5);
    expect(step1.heading).toBe('SE');
    expect(step1.completedLoop).toBe(false);

    // Move 3 more tiles: passes corner (4,0) and travels 1 tile along (4,0) -> (4,4) => SW
    const step2 = advanceAlongRouteLoop(
      squareLoop,
      step1.waypointIndex,
      step1.segmentProgress,
      3,
      0
    );
    expect(step2.position.x).toBeCloseTo(4, 5);
    expect(step2.position.y).toBeCloseTo(1, 5);
    expect(step2.heading).toBe('SW');
  });

  it('completes a full Mbare-CBD route loop and signals arrival at the rank stop', () => {
    const mbareRoute = getRouteById('mbare-cbd')!;
    const loopLen = computeRouteLoopLengthTiles(mbareRoute.waypoints);

    let wpIdx = 0;
    let segProg = 0;
    let reachedRank = false;
    let totalMoved = 0;

    // Step in small increments until loop completes
    for (let i = 0; i < 200; i += 1) {
      const res = advanceAlongRouteLoop(
        mbareRoute.waypoints,
        wpIdx,
        segProg,
        0.5,
        mbareRoute.rankStopWaypointIndex
      );
      wpIdx = res.waypointIndex;
      segProg = res.segmentProgress;
      totalMoved += res.distanceTilesMoved;
      if (res.reachedRankStop || res.completedLoop) {
        reachedRank = true;
        break;
      }
    }

    expect(reachedRank).toBe(true);
    expect(totalMoved).toBeCloseTo(loopLen, 2);
  });
});
