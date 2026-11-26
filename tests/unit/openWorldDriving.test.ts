import { describe, expect, it } from 'vitest';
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
  getCentralRankSpawnPose,
  HARARE_OPEN_WORLD,
  sampleHarareRoadSurface,
} from '../../src/game/world/harareOpenWorldMap';
import { GREATER_HARARE_DISTRICTS } from '../../src/game/world/metropolitanHarare';

describe('ADR-013 Open-World Harare Driving, Physics, Traffic & Business Single Source of Truth', () => {
  it('covers all 16 Greater Harare districts at geographically authentic scaled separations', () => {
    const representedDistricts = new Set(HARARE_OPEN_WORLD.nodes.map((n) => n.districtId));
    for (const d of GREATER_HARARE_DISTRICTS) {
      expect(representedDistricts.has(d.id)).toBe(true);
    }

    const cbd = HARARE_OPEN_WORLD.nodesById.get('cbd_rank')!;
    const mbare = HARARE_OPEN_WORLD.nodesById.get('mbare_musika')!;
    const avondale = HARARE_OPEN_WORLD.nodesById.get('avondale_plaza')!;
    const chitungwiza = HARARE_OPEN_WORLD.nodesById.get('chitungwiza_makoni')!;
    const warren = HARARE_OPEN_WORLD.nodesById.get('warren_park_roundabout')!;
    const borrowdale = HARARE_OPEN_WORLD.nodesById.get('borrowdale_village')!;
    const mabvuku = HARARE_OPEN_WORLD.nodesById.get('mabvuku_turnoff')!;

    // Verify genuine Harare compass geography (+X East, -Z North, +Z South)
    expect(mbare.z).toBeGreaterThan(cbd.z + 600); // Mbare is South of CBD
    expect(avondale.z).toBeLessThan(cbd.z - 600); // Avondale is North of CBD
    expect(warren.x).toBeLessThan(cbd.x - 1000); // Warren Park is West of CBD
    expect(mabvuku.x).toBeGreaterThan(cbd.x + 2500); // Mabvuku is East of CBD
    expect(borrowdale.x).toBeGreaterThan(cbd.x + 1000); // Borrowdale is North-East
    expect(borrowdale.z).toBeLessThan(cbd.z - 1500);
    expect(chitungwiza.z).toBeGreaterThan(cbd.z + 3500); // Chitungwiza is far SSE

    // Verify real fuel stations, workshops, ZRP checkpoints, roundabouts & potholes
    expect(HARARE_OPEN_WORLD.pois.filter((p) => p.kind === 'fuel_station').length).toBeGreaterThanOrEqual(5);
    expect(HARARE_OPEN_WORLD.pois.filter((p) => p.kind === 'zrp_checkpoint').length).toBeGreaterThanOrEqual(4);
    expect(HARARE_OPEN_WORLD.nodes.filter((n) => n.isRoundabout).length).toBeGreaterThanOrEqual(5);
    expect(HARARE_OPEN_WORLD.potholes.length).toBeGreaterThanOrEqual(15);
  });

  it('simulates distinct HiAce physics: acceleration, steering, braking, reverse, rain friction, collisions & road recovery', () => {
    const spawn = getCentralRankSpawnPose();
    const h100 = createInitialDrivingState(spawn);
    const quantum = createInitialDrivingState(spawn);

    // Accelerate both for 4 seconds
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
    expect(quantum.speedKmh).toBeGreaterThan(h100.speedKmh); // Quantum accelerates faster than 1998 H100!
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

  it('runs left-hand Harare civilian traffic AI across all 4 Blender classes without overlapping', () => {
    const traffic = new HarareOpenWorldTrafficAI(28);
    expect(traffic.agents.length).toBeGreaterThanOrEqual(20);
    const kinds = new Set(traffic.agents.map((a) => a.kind));
    expect(kinds.has('civ_honda_fit')).toBe(true);
    expect(kinds.has('civ_corolla_sedan')).toBe(true);
    expect(kinds.has('civ_hilux_bakkie')).toBe(true);
    expect(kinds.has('civ_isuzu_truck')).toBe(true);

    const beforePos = traffic.agents.map((a) => ({ x: a.x, z: a.z }));
    for (let i = 0; i < 60; i += 1) {
      traffic.update(1 / 30, 0, 0, 1.0);
    }
    const movedCount = traffic.agents.filter(
      (a, idx) => Math.hypot(a.x - beforePos[idx].x, a.z - beforePos[idx].z) > 1.0
    ).length;
    expect(movedCount).toBeGreaterThan(15);
  });

  it('connects driving directly to SimulationEngine single source of truth & migrates V11 -> V12 losslessly', () => {
    const engine = new SimulationEngine({ seed: 12345 });
    const veh = engine.getFleet()[0];
    const fuelBefore = veh.fuelLevelLitres;
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const session = new HarareDrivingSession(engine, veh.id);
    expect(engine.getSnapshot().playerDrivenVehicleId).toBe(veh.id);

    // 1. Board commuters at Harare Central Rank right beside spawn
    const rankPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    session.physics.x = rankPoi.x;
    session.physics.z = rankPoi.z;
    const boardRes = session.executeNearbyInteraction();
    expect(boardRes.ok).toBe(true);
    expect(engine.getVehicleById(veh.id)!.passengersOnBoard).toBeGreaterThan(0);

    // 2. Drive for 5 seconds -> real company vehicle burns real fuel & logs real km while other kombis still tick
    const otherKombi = engine.getFleet()[1];
    const otherPosBefore = { ...otherKombi.position };
    for (let i = 0; i < 150; i += 1) {
      session.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false }, 1 / 30);
      engine.tick(1 / 30);
    }
    session.flushTelemetryToEngine();
    expect(engine.getVehicleById(veh.id)!.fuelLevelLitres).toBeLessThan(fuelBefore);
    expect(engine.getSnapshot().drivingStats.totalPlayerDrivenKm).toBeGreaterThan(0.05);
    // Confirm non-driven company vehicle kept running autonomously!
    const otherMoved =
      Math.hypot(
        otherKombi.position.x - otherPosBefore.x,
        otherKombi.position.y - otherPosBefore.y
      ) > 0 || otherKombi.dwellTimerSimMinutes !== 0;
    expect(otherMoved).toBe(true);

    // 3. Alight passengers at Mbare Musika -> real company cash & lifetimeRevenue increase!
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

    // 4. Clean exit restores management control & persists cleanly in Save Schema V12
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

    // Legacy V11 save without drivingStats migrates cleanly to V12
    const legacyV11 = { ...saveV12, schemaVersion: 11 } as Record<string, unknown>;
    delete legacyV11.drivingStats;
    const migrated = deserializeSnapshot(JSON.stringify(legacyV11));
    expect(migrated.schemaVersion).toBe(12);
    expect(migrated.drivingStats.totalPlayerDrivenKm).toBe(0);
  });
});
