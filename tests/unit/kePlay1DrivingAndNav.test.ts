import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import {
  computeSignedLeftTurnRad,
  computeTurnByTurnGuidance,
  formatNavDistance,
  OFF_ROUTE_THRESHOLD_METERS,
  type TurnByTurnGuidance,
} from '../../src/game/driving/navigationGuidance';
import {
  createInitialDrivingState,
  sanitizeDrivingAssistSettings,
  stepVehiclePhysics,
} from '../../src/game/driving/vehiclePhysics';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  getCentralRankSpawnPose,
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  type HarareNavRoute,
  type RawOsmManifest,
} from '../../src/game/world/harareOpenWorldMap';

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const DRIVING_INPUT = { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false };

function straightRoute(): HarareNavRoute {
  return {
    reachable: true,
    distanceMeters: 200,
    points: Array.from({ length: 21 }, (_, i) => ({ x: 0, z: i * 10 })),
    segmentIds: ['test-seg'],
    roadNames: ['Nelson Mandela Avenue'],
  };
}

function cornerRoute(): HarareNavRoute {
  return {
    reachable: true,
    distanceMeters: 200,
    points: [
      ...Array.from({ length: 11 }, (_, i) => ({ x: 0, z: i * 10 })),
      ...Array.from({ length: 11 }, (_, i) => ({ x: (i + 1) * 10, z: 100 })),
    ],
    segmentIds: ['test-seg-a', 'test-seg-b'],
    roadNames: ['Nelson Mandela Avenue', 'Samora Machel Avenue'],
  };
}

function guidanceAt(x: number, z: number, headingRad: number, route = straightRoute()): TurnByTurnGuidance {
  return computeTurnByTurnGuidance({
    route,
    x,
    z,
    headingRad,
    destinationName: 'Harare Central Rank',
    destinationX: 0,
    destinationZ: 230,
  });
}

describe('KE-PLAY1 Lane B — turn-by-turn navigation, assist physics & passenger destinations', () => {
  beforeAll(() => {
    const manifestPath = path.join(HARARE_DATA_DIR, 'harare-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    hydrateHarareOsmManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as RawOsmManifest);
  });

  it('classifies left/right/straight turns with correct Zimbabwe left-hand-traffic chirality', () => {
    // Facing +Z (South): +X (East) is the driver's left, -X (West) is the right.
    expect(computeSignedLeftTurnRad(0, 1, 1, 0)).toBeCloseTo(Math.PI / 2, 6);
    expect(computeSignedLeftTurnRad(0, 1, -1, 0)).toBeCloseTo(-Math.PI / 2, 6);
    expect(computeSignedLeftTurnRad(0, 1, 0, 1)).toBeCloseTo(0, 6);
    expect(formatNavDistance(2300)).toBe('2.3 km');
    expect(formatNavDistance(140)).toBe('140 m');
    expect(formatNavDistance(12)).toBe('10 m');
  });

  it('gives straight, left-turn and arrival instructions with road names and distances', () => {
    const straight = guidanceAt(0, 10, 0);
    expect(straight.maneuver).toBe('straight');
    expect(straight.headline).toContain('Continue straight');
    expect(straight.totalRemainingMeters).toBeGreaterThan(190);
    expect(straight.nextRoadName).toBe('Nelson Mandela Avenue');

    const corner = guidanceAt(0, 10, 0, cornerRoute());
    expect(corner.maneuver).toBe('turn_left');
    expect(corner.icon).toBe('↰');
    expect(corner.headline.toLowerCase()).toContain('left');
    expect(corner.distanceToTurnMeters).toBeGreaterThan(60);

    const arriving = guidanceAt(0, 220, 0);
    expect(arriving.maneuver).toBe('arrive');
    expect(arriving.headline).toContain('Arriving');
  });

  it('flags off-route deviation past 38 m and computes a safe U-turn when facing backwards', () => {
    const off = guidanceAt(OFF_ROUTE_THRESHOLD_METERS + 12, 40, 0);
    expect(off.offRoute).toBe(true);
    expect(off.deviationMeters).toBeGreaterThan(OFF_ROUTE_THRESHOLD_METERS);

    const back = guidanceAt(0, 60, Math.PI);
    expect(back.maneuver).toBe('u_turn');
    expect(back.headline.toLowerCase()).toContain('u-turn');
  });

  it('sanitizes assist mode and steering sensitivity into the contracted bounds', () => {
    expect(sanitizeDrivingAssistSettings()).toEqual({ assistMode: 'assisted', steeringSensitivity: 1 });
    expect(sanitizeDrivingAssistSettings({ assistMode: 'standard', steeringSensitivity: 99 }).steeringSensitivity).toBe(1.4);
    expect(sanitizeDrivingAssistSettings({ assistMode: 'standard', steeringSensitivity: -5 }).steeringSensitivity).toBe(0.6);
    expect(sanitizeDrivingAssistSettings({ assistMode: 'standard' }).assistMode).toBe('standard');
  });

  it('holds at a clean stop for a brief cushion before engaging reverse', () => {
    const state = createInitialDrivingState(getCentralRankSpawnPose());
    const ctx = {
      archetypeId: 'old_hiace' as const,
      conditionPct: 95,
      fuelLiters: 50,
      passengersOnBoard: 0,
      isRaining: false,
      assist: sanitizeDrivingAssistSettings(),
    };
    for (let i = 0; i < 150; i += 1) {
      stepVehiclePhysics(state, { ...DRIVING_INPUT, throttle: 1 }, ctx, 1 / 60);
    }
    expect(state.forwardSpeedMs).toBeGreaterThan(2);

    let cushionObserved = false;
    for (let i = 0; i < 600; i += 1) {
      stepVehiclePhysics(state, { ...DRIVING_INPUT, brake: 1 }, ctx, 1 / 60);
      if (state.forwardSpeedMs <= 0.35) {
        expect(state.forwardSpeedMs).toBeGreaterThanOrEqual(0);
        expect(state.reverseHoldSec).toBeGreaterThan(0);
        expect(state.reversing).toBe(false);
        cushionObserved = true;
        break;
      }
    }
    expect(cushionObserved).toBe(true);
    for (let i = 0; i < 30; i += 1) {
      stepVehiclePhysics(state, { ...DRIVING_INPUT, brake: 1 }, ctx, 1 / 60);
    }
    expect(state.forwardSpeedMs).toBeLessThan(0);
    expect(state.reversing).toBe(true);
  });

  it('scales keyboard steering sensitivity while preserving H100 vs Coaster handling differences', () => {
    const spawn = getCentralRankSpawnPose();
    const low = createInitialDrivingState(spawn);
    const high = createInitialDrivingState(spawn);
    const baseCtx = {
      conditionPct: 92,
      fuelLiters: 50,
      passengersOnBoard: 0,
      isRaining: false,
      assist: sanitizeDrivingAssistSettings({ assistMode: 'standard', steeringSensitivity: 0.6 }),
    };
    for (let i = 0; i < 18; i += 1) {
      stepVehiclePhysics(low, { ...DRIVING_INPUT, steer: 1 }, { ...baseCtx, archetypeId: 'old_hiace' }, 1 / 60);
      stepVehiclePhysics(
        high,
        { ...DRIVING_INPUT, steer: 1 },
        { ...baseCtx, archetypeId: 'old_hiace', assist: sanitizeDrivingAssistSettings({ assistMode: 'standard', steeringSensitivity: 1.4 }) },
        1 / 60
      );
    }
    expect(Math.abs(high.steerAngleRad)).toBeGreaterThan(Math.abs(low.steerAngleRad) * 1.5);

    const h100 = createInitialDrivingState(spawn);
    const coaster = createInitialDrivingState(spawn);
    for (let i = 0; i < 90; i += 1) {
      stepVehiclePhysics(h100, { ...DRIVING_INPUT, throttle: 1 }, { ...baseCtx, archetypeId: 'old_hiace' }, 1 / 60);
      stepVehiclePhysics(coaster, { ...DRIVING_INPUT, throttle: 1 }, { ...baseCtx, archetypeId: 'coaster_bus' }, 1 / 60);
    }
    expect(Math.abs(h100.forwardSpeedMs - coaster.forwardSpeedMs)).toBeGreaterThan(0.2);
  });

  it('binds onboard passengers to a destination and refuses unloading at the wrong stop', () => {
    const engine = new SimulationEngine({ seed: 4242 });
    const vehicle = engine.getFleet()[0];
    const session = new HarareDrivingSession(engine, vehicle.id);
    const cbd = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    const mbare = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;

    session.activePassengerTrip = {
      originPoiId: cbd.id,
      originName: cbd.name,
      destinationPoiId: cbd.id,
      destinationName: cbd.name,
      routeId: 'mbare-cbd',
      passengerCount: 6,
      farePerPassenger: 0.5,
      estimatedFareUsd: 3,
    };
    expect(session.getNavigationTarget().id).toBe(cbd.id);

    session.physics.x = mbare.x;
    session.physics.z = mbare.z;
    session.physics.vx = 0;
    session.physics.vz = 0;
    const wrong = session.getNearbyPrompt();
    expect(wrong?.kind).toBe('wrong_stop');
    expect(wrong?.canExecute).toBe(false);
    expect(wrong?.label).toContain(cbd.name);
    expect(wrong?.detail).toContain('GPS route');

    const blocked = session.executeNearbyInteraction();
    expect(blocked.ok).toBe(false);
    expect(engine.getVehicleById(vehicle.id)!.passengersOnBoard).toBeGreaterThan(0);
  });

  it('contains zero internal developer or meta strings in driving session copy', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/game/driving/drivingSession.ts'), 'utf8');
    const leaks = [
      /Route Recon/,
      /Story Contract/,
      /STORY UNLOCK/,
      /Emergency Honest Work/,
      /TERTIARY/,
      /Local 3D/,
      /Sim Tier/,
      /Schema V12/,
      /zero PII/,
      /NO HANDOUTS/,
    ].filter((re) => re.test(source));
    expect(leaks.map(String)).toEqual([]);
  });
});
