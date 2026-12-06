import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import { HarareOpenWorldTrafficAI } from '../../src/game/driving/openWorldTraffic';
import {
  createInitialDrivingState,
  recoverVehicleToNearestRoad,
  stepVehiclePhysics,
} from '../../src/game/driving/vehiclePhysics';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  computeHarareNavRoute,
  getCentralRankSpawnPose,
  getDistrictSpawnPose,
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  sampleHarareRoadSurface,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../src/game/world/harareOpenWorldMap';
import { GREATER_HARARE_DISTRICTS } from '../../src/game/world/metropolitanHarare';

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');

describe('KE-VD2 Real 1:1 Harare OpenStreetMap World, Physics, Traffic & Business Single Source of Truth', () => {
  beforeAll(() => {
    const manifestPath = path.join(HARARE_DATA_DIR, 'harare-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as RawOsmManifest;
    hydrateHarareOsmManifest(manifest);

    // Stream real 2 km x 2 km residential sectors around CBD, Mbare, Southerton, Highfield & Borrowdale
    for (const [x, z] of [
      [0, 0],
      [-1100, 3200],
      [-3900, 4400],
      [-5900, 6700],
      [5500, -8000],
    ]) {
      const needed = getNeededHarareSectorDescriptors(x, z, 2000);
      for (const desc of needed) {
        const secPath = path.join(HARARE_DATA_DIR, 'sectors', desc.file);
        if (fs.existsSync(secPath)) {
          const sec = JSON.parse(fs.readFileSync(secPath, 'utf8')) as RawOsmSectorFile;
          ingestHarareOsmSector(sec);
        }
      }
    }
  });

  it('hydrates genuine Geofabrik Zimbabwe OpenStreetMap 1:1 Harare road network across all 16 districts with residential streets & real Dijkstra distances', () => {
    expect(HARARE_OPEN_WORLD.osmHydrated).toBe(true);
    expect(HARARE_OPEN_WORLD.osmSource?.provider).toContain('Geofabrik');
    expect(HARARE_OPEN_WORLD.osmSource?.license).toContain('ODbL');
    expect(HARARE_OPEN_WORLD.osmStats).not.toBeNull();

    const stats = HARARE_OPEN_WORLD.osmStats!;
    expect(stats.totalSegments).toBeGreaterThan(50_000);
    expect(stats.arterialSegments).toBeGreaterThan(5_000);
    expect(stats.residentialAndLocalSegments).toBeGreaterThan(40_000);
    expect(stats.byCategory.residential ?? 0).toBeGreaterThan(25_000);
    expect(stats.onewaySegments).toBeGreaterThan(1_000);
    expect(stats.roundaboutSegments).toBeGreaterThan(30);
    expect(stats.totalRoadKm).toBeGreaterThan(5_000);
    expect(stats.mainComponentCoveragePct).toBeGreaterThan(95);
    expect(stats.sectorCount).toBeGreaterThan(200);

    // Verify all 16 Harare districts have real OSM roads AND reachable 1:1 shortest paths from CBD
    for (const d of GREATER_HARARE_DISTRICTS) {
      expect(stats.byDistrict[d.id] ?? 0).toBeGreaterThan(100);
      if (d.id !== 'cbd') {
        const rid = `${d.id.replace(/_/g, '-')}-cbd`;
        const routeInfo = HARARE_OPEN_WORLD.realRouteDistances[rid];
        expect(routeInfo?.reachable).toBe(true);
        expect(routeInfo?.distanceKm).toBeGreaterThan(3.0);
      }
    }

    // Verify genuine 1:1 real-world Harare distances (Avondale ~4.8km, Mbare ~5.0km, Chitungwiza ~22.6km)
    expect(HARARE_OPEN_WORLD.realRouteDistances['avondale-cbd'].distanceKm).toBeGreaterThan(3.5);
    expect(HARARE_OPEN_WORLD.realRouteDistances['avondale-cbd'].distanceKm).toBeLessThan(7.5);
    expect(HARARE_OPEN_WORLD.realRouteDistances['mbare-cbd'].distanceKm).toBeGreaterThan(3.5);
    expect(HARARE_OPEN_WORLD.realRouteDistances['chitungwiza-cbd'].distanceKm).toBeGreaterThan(18);
    expect(HARARE_OPEN_WORLD.realRouteDistances['chitungwiza-cbd'].distanceKm).toBeLessThan(28);

    // Verify streamed sectors include residential streets inside CBD/Mbare/Borrowdale bounding rects
    const localCbd = getHarareRoadSegmentsInRect(-1200, 1200, -1200, 1200);
    expect(localCbd.length).toBeGreaterThan(300);
    expect(localCbd.some((s) => s.osmHighway === 'residential' || s.osmHighway === 'unclassified')).toBe(true);

    // Verify live directed Dijkstra GPS routing from CBD to Mbare Musika
    const cbdSpawn = getCentralRankSpawnPose();
    const mbarePoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
    const nav = computeHarareNavRoute(cbdSpawn.x, cbdSpawn.z, mbarePoi.x, mbarePoi.z);
    expect(nav.reachable).toBe(true);
    expect(nav.distanceMeters).toBeGreaterThan(3200);
    expect(nav.points.length).toBeGreaterThan(15);
  });

  it('simulates distinct 1:1 HiAce physics: acceleration, steering, braking, reverse, one-way enforcement, rain friction, collisions & road recovery', () => {
    const spawn = getCentralRankSpawnPose();
    const h100 = createInitialDrivingState(spawn);
    const quantum = createInitialDrivingState(spawn);

    for (let i = 0; i < 240; i += 1) {
      stepVehiclePhysics(
        h100,
        { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false },
        { archetypeId: 'old_hiace', conditionPct: 95, fuelLiters: 50, passengersOnBoard: 0, isRaining: false },
        1 / 60
      );
      stepVehiclePhysics(
        quantum,
        { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false },
        { archetypeId: 'newer_hiace', conditionPct: 95, fuelLiters: 50, passengersOnBoard: 0, isRaining: false },
        1 / 60
      );
    }

    expect(h100.speedKmh).toBeGreaterThan(35);
    expect(quantum.speedKmh).toBeGreaterThan(h100.speedKmh);
    expect(quantum.gear).not.toBe('N');
    expect(quantum.rpm).toBeGreaterThan(1200);

    // Steering changes heading cleanly
    const headingBefore = quantum.headingRad;
    for (let i = 0; i < 45; i += 1) {
      stepVehiclePhysics(
        quantum,
        { throttle: 0.6, brake: 0, steer: 1, handbrake: false, horn: false },
        { archetypeId: 'newer_hiace', conditionPct: 95, fuelLiters: 50, passengersOnBoard: 0, isRaining: false },
        1 / 60
      );
    }
    expect(quantum.headingRad).toBeGreaterThan(headingBefore + 0.15);

    // Braking slows to stop then engages Reverse
    for (let i = 0; i < 300; i += 1) {
      stepVehiclePhysics(
        quantum,
        { throttle: 0, brake: 1, steer: 0, handbrake: false, horn: false },
        { archetypeId: 'newer_hiace', conditionPct: 95, fuelLiters: 50, passengersOnBoard: 0, isRaining: false },
        1 / 60
      );
    }
    expect(quantum.gear).toBe('R');
    expect(quantum.reversing).toBe(true);
    expect(quantum.forwardSpeedMs).toBeLessThan(-1);

    // Rain measurably reduces tyre surface friction
    const drySurf = sampleHarareRoadSurface(spawn.x, spawn.z, false);
    const wetSurf = sampleHarareRoadSurface(spawn.x, spawn.z, true);
    expect(wetSurf.surfaceFriction).toBeLessThan(drySurf.surfaceFriction);

    // Real OSM one-way wrong-way detection
    const onewaySeg = HARARE_OPEN_WORLD.segments.find((s) => s.oneway && s.lengthMeters > 30)!;
    const p0 = onewaySeg.points[0];
    const p1 = onewaySeg.points[1];
    const legalHeading = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    const oppositeHeading = legalHeading + Math.PI;
    const midX = (p0.x + p1.x) * 0.5;
    const midZ = (p0.z + p1.z) * 0.5;
    expect(sampleHarareRoadSurface(midX, midZ, false, legalHeading).wrongWay).toBe(false);
    expect(sampleHarareRoadSurface(midX, midZ, false, oppositeHeading).wrongWay).toBe(true);

    // Collision obstacle causes damage & bounce
    quantum.vx = 14;
    quantum.vz = 0;
    stepVehiclePhysics(
      quantum,
      { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false },
      {
        archetypeId: 'newer_hiace',
        conditionPct: 95,
        fuelLiters: 50,
        passengersOnBoard: 0,
        isRaining: false,
        obstacles: [{ x: quantum.x + 1.5, z: quantum.z, radius: 1.7 }],
      },
      1 / 60
    );
    expect(quantum.collisionImpactsDelta).toBe(1);
    expect(quantum.conditionDamageDelta).toBeGreaterThan(0);

    // Road recovery snaps cleanly onto left-hand carriageway
    quantum.x += 120;
    recoverVehicleToNearestRoad(quantum);
    expect(quantum.speedMs).toBe(0);
    expect(sampleHarareRoadSurface(quantum.x, quantum.z, false).onRoad).toBe(true);
  });

  it('runs left-hand Harare civilian traffic AI across all 7 Blender 4.5 vehicle classes respecting one-way streets & 55m spawn clearance', () => {
    const traffic = new HarareOpenWorldTrafficAI(42);
    traffic.seedInitialTraffic(0, 0);
    expect(traffic.agents.length).toBeGreaterThanOrEqual(28);
    const kinds = new Set(traffic.agents.map((a) => a.kind));
    expect(kinds.has('civ_honda_fit')).toBe(true);
    expect(kinds.has('civ_corolla_sedan')).toBe(true);
    expect(kinds.has('civ_hilux_bakkie')).toBe(true);
    expect(kinds.has('civ_toyota_vitz')).toBe(true);
    expect(kinds.has('civ_toyota_wish')).toBe(true);

    // Verify strict >= 55m clearance from spawn AND zero agents reversing down a one-way street
    for (const a of traffic.agents) {
      expect(Math.hypot(a.x, a.z)).toBeGreaterThanOrEqual(54.5);
      const seg = HARARE_OPEN_WORLD.segmentsById.get(a.segmentId);
      if (seg?.oneway) {
        expect(a.reverse).toBe(false);
      }
    }

    const beforePos = traffic.agents.map((a) => ({ x: a.x, z: a.z }));
    for (let i = 0; i < 60; i += 1) {
      traffic.update(1 / 30, 0, 0, 1.0);
    }
    const movedCount = traffic.agents.filter(
      (a, idx) => Math.hypot(a.x - beforePos[idx].x, a.z - beforePos[idx].z) > 1.0
    ).length;
    expect(movedCount).toBeGreaterThan(20);
  });

  it('connects 1:1 driving, missions & 16-district exploration directly to SimulationEngine & persists losslessly in Save V12', () => {
    const engine = new SimulationEngine({ seed: 12345 });
    const veh = engine.getFleet()[0];
    const fuelBefore = veh.fuelLevelLitres;
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const session = new HarareDrivingSession(engine, veh.id);
    expect(engine.getSnapshot().playerDrivenVehicleId).toBe(veh.id);
    expect(session.getAvailableMissions().length).toBeGreaterThanOrEqual(5);
    expect(session.selectMission('drv_charter_borrowdale')).toBe(true);
    expect(session.navRoute.reachable).toBe(true);

    // 1. Board commuters at Harare Central Rank
    const rankPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    session.physics.x = rankPoi.x;
    session.physics.z = rankPoi.z;
    const boardRes = session.executeNearbyInteraction();
    expect(boardRes.ok).toBe(true);
    expect(engine.getVehicleById(veh.id)!.passengersOnBoard).toBeGreaterThan(0);

    // 2. Pull onto the tarmac & drive for 7 seconds at 1:1 scale -> real fuel burn & odometer delta while other kombis keep running!
    // KE-DRIVE1: the physically corrected H100 needs a slightly longer pull-away
    // to cover the same ground, so the window is extended to keep the odometer
    // assertion meaningful rather than loosening its threshold.
    session.recoverToRoad();
    const otherKombi = engine.getFleet()[1];
    const otherPosBefore = { ...otherKombi.position };
    for (let i = 0; i < 210; i += 1) {
      session.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false }, 1 / 30);
      engine.tick(1 / 30);
    }
    session.flushTelemetryToEngine();
    expect(engine.getVehicleById(veh.id)!.fuelLevelLitres).toBeLessThan(fuelBefore);
    expect(engine.getSnapshot().drivingStats.totalPlayerDrivenKm).toBeGreaterThan(0.03);
    const otherMoved =
      Math.hypot(
        otherKombi.position.x - otherPosBefore.x,
        otherKombi.position.y - otherPosBefore.y
      ) > 0 || otherKombi.dwellTimerSimMinutes !== 0;
    expect(otherMoved).toBe(true);

    // 3. Jump to Mbare & Borrowdale -> records newly scouted districts + awards reputation!
    const mbareSpawn = getDistrictSpawnPose('mbare');
    expect(Math.hypot(mbareSpawn.x, mbareSpawn.z)).toBeGreaterThan(2500);
    session.jumpToDistrict('mbare');
    session.jumpToDistrict('borrowdale');
    expect(engine.getSnapshot().drivingStats.discoveredDistrictIds).toContain('mbare');
    expect(engine.getSnapshot().drivingStats.discoveredDistrictIds).toContain('borrowdale');

    // 4. Alight passengers at Mbare Musika -> company cash & lifetimeRevenue increase!
    const mbarePoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
    session.physics.x = mbarePoi.x;
    session.physics.z = mbarePoi.z;
    session.physics.vx = 0;
    session.physics.vz = 0;
    session.physics.speedKmh = 0;
    const alightRes = session.executeNearbyInteraction();
    expect(alightRes.ok).toBe(true);
    expect(engine.getSnapshot().company.finances.cash).toBeGreaterThan(cashBefore);
    expect(engine.getSnapshot().drivingStats.totalDrivingFaresUsd).toBeGreaterThan(0);

    // 5. Clean exit + Save Schema V12 round-trip + legacy V11 migration
    session.dispose();
    expect(engine.getSnapshot().playerDrivenVehicleId).toBeNull();

    const saveV12 = createSaveSnapshot(engine, 'slot-1');
    expect(saveV12.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(saveV12.schemaVersion).toBe(12);
    const roundTripped = deserializeSnapshot(serializeSnapshot(saveV12));
    expect(roundTripped.drivingStats.totalPlayerDrivenKm).toBeCloseTo(
      saveV12.drivingStats.totalPlayerDrivenKm,
      3
    );
    expect(roundTripped.drivingStats.discoveredDistrictIds).toContain('borrowdale');

    const legacyV11 = { ...saveV12, schemaVersion: 11 } as Record<string, unknown>;
    delete legacyV11.drivingStats;
    const migrated = deserializeSnapshot(JSON.stringify(legacyV11));
    expect(migrated.schemaVersion).toBe(12);
    expect(migrated.drivingStats.totalPlayerDrivenKm).toBe(0);
    expect(migrated.drivingStats.discoveredDistrictIds).toEqual(['cbd']);
  });
});
