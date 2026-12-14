import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  computeHarareNavRoute,
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  sampleHarareRoadSurface,
  type RawOsmManifest,
} from '../../src/game/world/harareOpenWorldMap';
import {
  hydrateHarareRoadInfrastructure,
  type HarareRoadInfrastructureJson,
} from '../../src/game/world/harareRoadInfrastructure';
import {
  buildCleanSidewalkSpans,
  buildLaneCenteredNavPath,
  isPointInsideOtherCarriageway,
} from '../../src/game/world/harareRoadSurfaceGeometry';
import { classifyVehicleLanePosition } from '../../src/game/world/harareLaneGeometry';
import {
  evaluateJunctionSignal,
  getSignalizedJunctionsInRect,
} from '../../src/game/driving/harareJunctionControl';
import { HarareOpenWorldTrafficAI } from '../../src/game/driving/openWorldTraffic';

describe('KE-GEO3: Road Surface Integrity, Functional Traffic Signals & Lane-Centered Navigation', () => {
  beforeAll(() => {
    const manifestPath = resolve(process.cwd(), 'public/data/harare-roads/harare-manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as RawOsmManifest;
    hydrateHarareOsmManifest(manifest);

    const infraPath = resolve(process.cwd(), 'public/data/harare-roads/harare-infrastructure.json');
    const infra = JSON.parse(readFileSync(infraPath, 'utf-8')) as HarareRoadInfrastructureJson;
    hydrateHarareRoadInfrastructure(infra);
  });

  it('guarantees zero sidewalk intrusion into intersecting or parallel carriageways across Rezende & Mbare', () => {
    const testAreas = [
      { name: 'Rezende CBD', x: 0, z: 0 },
      { name: 'Mbare Musika', x: -880, z: 3439 },
    ];

    let checkedSpans = 0;
    for (const area of testAreas) {
      const segs = getHarareRoadSegmentsInRect(area.x - 320, area.x + 320, area.z - 320, area.z + 320);
      expect(segs.length).toBeGreaterThan(10);

      for (const seg of segs) {
        if (seg.isRoundabout) {
          expect(buildCleanSidewalkSpans(seg, 1.7, segs).length).toBe(0);
          continue;
        }
        if (seg.roadClass !== 'cbd_avenue' && seg.roadClass !== 'arterial' && seg.roadClass !== 'highway') {
          continue;
        }
        const swWidth = seg.roadClass === 'cbd_avenue' ? 2.6 : 1.7;
        const spans = buildCleanSidewalkSpans(seg, swWidth, segs);
        const halfW = seg.widthMeters * 0.5;
        const centerOff = halfW + 0.04 + swWidth * 0.5;

        for (const span of spans) {
          checkedSpans += 1;
          const sign = span.side === 'left' ? 1 : -1;
          for (let i = 0; i < span.points.length - 1; i += 1) {
            const a = span.points[i];
            const b = span.points[i + 1];
            const len = Math.max(0.001, Math.hypot(b.x - a.x, b.z - a.z));
            const tx = (b.x - a.x) / len;
            const tz = (b.z - a.z) / len;
            const mx = (a.x + b.x) * 0.5 + tz * sign * centerOff;
            const mz = (a.z + b.z) * 0.5 - tx * sign * centerOff;
            // Must NOT intrude into any other road's carriageway
            expect(
              isPointInsideOtherCarriageway(mx, mz, seg.id, seg.layer ?? 0, segs, 0.3)
            ).toBe(false);
          }
        }
      }
    }
    expect(checkedSpans).toBeGreaterThan(10);
  });

  it('enforces conflict-free traffic signal phases and verifies vehicles actually stop on RED and proceed on GREEN', () => {
    const signalized = getSignalizedJunctionsInRect(-4000, 4000, -4000, 4000);
    expect(signalized.length).toBeGreaterThan(0);

    // 1. Conflict-free orthogonal phase check across 120 seconds for all time buckets
    const targetJunction = signalized[0];
    for (const bucket of ['morning_peak', 'midday', 'night'] as const) {
      for (let t = 0; t <= 120; t += 1) {
        const ns = evaluateJunctionSignal(targetJunction.nodeId, 0, t, bucket);
        const ew = evaluateJunctionSignal(targetJunction.nodeId, Math.PI / 2, t, bucket);
        expect(ns.aspect === 'green' && ew.aspect === 'green').toBe(false);
        expect(ns.aspect === 'amber' && ew.aspect === 'green').toBe(false);
        expect(ns.aspect === 'green' && ew.aspect === 'amber').toBe(false);
      }
    }

    // 1b. Paired dual-carriageway nodes at Mbare (9 m apart) must stay synchronized in phase
    const mbareA = evaluateJunctionSignal('n_3950412275', 0, 12.5, 'morning_peak');
    const mbareB = evaluateJunctionSignal('n_6092826511', 0, 12.5, 'morning_peak');
    expect(mbareA.aspect).toBe(mbareB.aspect);
    // Find a drivable segment terminating at a signalized junction
    let approachSeg = null;
    for (const j of signalized) {
      const candidate = HARARE_OPEN_WORLD.segments.find(
        (s) => s.toNodeId === j.nodeId && s.lengthMeters >= 40 && !s.isRoundabout
      );
      if (candidate) {
        approachSeg = candidate;
        break;
      }
    }
    expect(approachSeg).not.toBeNull();

    const ai = new HarareOpenWorldTrafficAI(8, 20260303);
    const car = ai.agents[0];
    car.segmentId = approachSeg!.id;
    car.reverse = false;
    car.laneIndex = 0;
    car.turnCurve = null;
    car.boardingRemainingSec = 0;
    car.distanceAlongSeg = approachSeg!.lengthMeters - 14;
    car.speedMs = 9.0;

    // Step until the approach signal is RED and confirm vehicle brakes / yields
    const heading = Math.atan2(
      approachSeg!.points[approachSeg!.points.length - 1].x - approachSeg!.points[0].x,
      approachSeg!.points[approachSeg!.points.length - 1].z - approachSeg!.points[0].z
    );
    car.headingRad = heading;

    let sawRedStop = false;
    let sawGreenProceed = false;
    for (let step = 0; step < 1300; step += 1) {
      const sigNow = evaluateJunctionSignal(approachSeg!.toNodeId, heading, ai.getSimTimeSeconds());
      if (!sawRedStop && sigNow.aspect === 'red') {
        car.segmentId = approachSeg!.id;
        car.reverse = false;
        car.distanceAlongSeg = Math.min(car.distanceAlongSeg, approachSeg!.lengthMeters - 8.5);
        ai.update(0.05, car.x + 150, car.z + 150, 1.0);
        if (car.state === 'yielding_signal' && car.speedMs < 2.5) {
          sawRedStop = true;
        }
      } else if (sawRedStop && sigNow.aspect === 'green') {
        const speedBefore = car.speedMs;
        ai.update(0.05, car.x + 150, car.z + 150, 1.0);
        if (car.speedMs > speedBefore || car.state === 'cruising' || car.state === 'turning') {
          sawGreenProceed = true;
          break;
        }
      } else {
        ai.update(0.05, car.x + 150, car.z + 150, 1.0);
      }
    }
    expect(sawRedStop).toBe(true);
    expect(sawGreenProceed).toBe(true);
  });

  it('aligns the yellow navigation direction line to the exact LHT lane center in both travel directions', () => {
    const mbarePoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop');
    const cbdPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank');
    expect(mbarePoi).toBeDefined();
    expect(cbdPoi).toBeDefined();

    // Test BOTH directions: Rezende -> Mbare AND Mbare -> Rezende
    const routeSpecs = [
      { fromX: cbdPoi!.x, fromZ: cbdPoi!.z, toX: mbarePoi!.x, toZ: mbarePoi!.z },
      { fromX: mbarePoi!.x, fromZ: mbarePoi!.z, toX: cbdPoi!.x, toZ: cbdPoi!.z },
    ];

    for (const spec of routeSpecs) {
      const route = computeHarareNavRoute(spec.fromX, spec.fromZ, spec.toX, spec.toZ);
      expect(route.reachable).toBe(true);
      const lanePath = buildLaneCenteredNavPath(
        route.segmentIds,
        { x: spec.fromX, z: spec.fromZ },
        240
      );
      expect(lanePath.length).toBeGreaterThan(20);
      // Chevron ribbon must start right in front of the player (never 50 m ahead!)
      expect(Math.hypot(lanePath[0].x - spec.fromX, lanePath[0].z - spec.fromZ)).toBeLessThanOrEqual(18);

      let legalCount = 0;
      let checked = 0;
      for (let i = 1; i < lanePath.length - 1; i += 1) {
        const prev = lanePath[i - 1];
        const curr = lanePath[i];
        const next = lanePath[i + 1];
        // Skip junction Bézier fillet transitions where segment changes
        if (prev.segmentId !== curr.segmentId || next.segmentId !== curr.segmentId) continue;
        const seg = HARARE_OPEN_WORLD.segmentsById.get(curr.segmentId);
        if (!seg) continue;

        const heading = Math.atan2(next.x - prev.x, next.z - prev.z);
        const surf = sampleHarareRoadSurface(curr.x, curr.z, false, heading);
        if (surf.segment.id !== seg.id) continue;

        const cls = classifyVehicleLanePosition(
          curr.x,
          curr.z,
          heading,
          seg,
          surf.pointOnCenterline,
          surf.tangent
        );
        checked += 1;
        if (cls.status === 'legal_lane' && Math.abs(cls.lateralOffsetFromLaneCenterM) <= 0.75) {
          legalCount += 1;
        }
        // Elevation must be finite and never jump wildly between adjacent points
        expect(Number.isFinite(curr.y)).toBe(true);
        expect(Math.abs(curr.y - prev.y)).toBeLessThan(3.0);
      }

      expect(checked).toBeGreaterThan(15);
      // >= 95% of mid-segment route points must sit strictly on the exact LHT lane center
      expect(legalCount / checked).toBeGreaterThanOrEqual(0.95);
    }
  });
});
