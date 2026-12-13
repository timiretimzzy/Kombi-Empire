import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import {
  createInitialDrivingState,
  stepVehiclePhysics,
  type DrivingAssistSettings,
  type DrivingControlInput,
  type PhysicsStepContext,
} from '../../src/game/driving/vehiclePhysics';
import { SimulationEngine } from '../../src/game/simulation/engine';
import type { SimSpeed } from '../../src/game/simulation/types';
import {
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  type OpenWorldRoadSegment,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../src/game/world/harareOpenWorldMap';

/**
 * KE-DRIVE1 — repeatable objective handling measurements.
 *
 * These are model-derived targets, not invented "feel" numbers:
 *  - The 1998 H100 is modelled as a 1850 kg, 58 kW, 2.4 diesel van (the game's
 *    own `eng_stock` component), so a 0-100 km/h time in the low 20s and a
 *    ~130-135 km/h power-limited ceiling are the physically expected results.
 *  - Braking targets follow the existing 11.2 m/s^2 service-brake spec.
 *  - Steering is expected to hold a roughly constant full-lock yaw rate once
 *    above walking pace (predictable response instead of speed-scaled twitch).
 *  - Driving physics runs on real frame time; the management 1x/2x/4x SimSpeed
 *    must not scale it.
 */

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const DT = 0.05;
const ASSIST: DrivingAssistSettings = { assistMode: 'standard', steeringSensitivity: 1.0 };

const THROTTLE: DrivingControlInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false };
const BRAKE: DrivingControlInput = { throttle: 0, brake: 1, steer: 0, handbrake: false, horn: false };
const CONFLICTING_INPUT: DrivingControlInput = { throttle: 1, brake: 1, steer: 0, handbrake: false, horn: false };
const COAST: DrivingControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false };

let fastSegment: OpenWorldRoadSegment;

beforeAll(() => {
  const manifestPath = path.join(HARARE_DATA_DIR, 'harare-manifest.json');
  expect(fs.existsSync(manifestPath)).toBe(true);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as RawOsmManifest;
  hydrateHarareOsmManifest(manifest);
  for (const [x, z] of [
    [0, 0],
    [-1100, 3200],
    [-3900, 4400],
    [-5900, 6700],
    [5500, -8000],
  ]) {
    for (const desc of getNeededHarareSectorDescriptors(x, z, 2000)) {
      const sectorPath = path.join(HARARE_DATA_DIR, 'sectors', desc.file);
      if (fs.existsSync(sectorPath)) {
        ingestHarareOsmSector(JSON.parse(fs.readFileSync(sectorPath, 'utf8')) as RawOsmSectorFile);
      }
    }
  }
  const candidates = getHarareRoadSegmentsInRect(-1800, 1800, -1800, 1800).filter((segment) => {
    const paved = !/unpaved|dirt|gravel/i.test(segment.surfaceType);
    return (
      !segment.isRoundabout &&
      segment.points.length >= 2 &&
      paved &&
      segment.widthMeters >= 9 &&
      segment.lengthMeters >= 150
    );
  });
  candidates.sort((a, b) => b.lengthMeters - a.lengthMeters);
  const found = candidates.find((candidate) => !candidate.oneway) ?? candidates[0];
  expect(found).toBeDefined();
  fastSegment = found!;
});

function segmentPose(): { x: number; z: number; headingRad: number } {
  const first = fastSegment.points[0];
  const second = fastSegment.points[1];
  return {
    x: first.x,
    z: first.z,
    headingRad: Math.atan2(second.x - first.x, second.z - first.z),
  };
}

function context(overrides: Partial<PhysicsStepContext> = {}): PhysicsStepContext {
  return {
    archetypeId: 'old_hiace',
    conditionPct: 100,
    fuelLiters: 60,
    passengersOnBoard: 0,
    isRaining: false,
    obstacles: [],
    assist: ASSIST,
    ...overrides,
  };
}

function holdRoad(state: ReturnType<typeof createInitialDrivingState>): void {
  const pose = segmentPose();
  state.x = pose.x;
  state.z = pose.z;
  state.headingRad = pose.headingRad;
}

interface AccelResult {
  t40: number | null;
  t60: number | null;
  t100: number | null;
  speedAt5s: number;
  speedAt10s: number;
  speedAt20s: number;
  finalKmh: number;
  gear: string;
}

function runAcceleration(
  ctx: PhysicsStepContext,
  seconds = 120,
  dt = DT
): AccelResult {
  const state = createInitialDrivingState(segmentPose());
  let t40: number | null = null;
  let t60: number | null = null;
  let t100: number | null = null;
  let speedAt5s = 0;
  let speedAt10s = 0;
  let speedAt20s = 0;
  const steps = Math.round(seconds / dt);
  for (let step = 1; step <= steps; step += 1) {
    stepVehiclePhysics(state, THROTTLE, ctx, dt);
    holdRoad(state);
    const elapsed = step * dt;
    if (t40 === null && state.speedKmh >= 40) t40 = elapsed;
    if (t60 === null && state.speedKmh >= 60) t60 = elapsed;
    if (t100 === null && state.speedKmh >= 100) t100 = elapsed;
    if (Math.abs(elapsed - 5) < dt / 2) speedAt5s = state.speedKmh;
    if (Math.abs(elapsed - 10) < dt / 2) speedAt10s = state.speedKmh;
    if (Math.abs(elapsed - 20) < dt / 2) speedAt20s = state.speedKmh;
  }
  return {
    t40,
    t60,
    t100,
    speedAt5s: Number(speedAt5s.toFixed(1)),
    speedAt10s: Number(speedAt10s.toFixed(1)),
    speedAt20s: Number(speedAt20s.toFixed(1)),
    finalKmh: Number(state.speedKmh.toFixed(1)),
    gear: state.gear,
  };
}

function setSpeed(state: ReturnType<typeof createInitialDrivingState>, speedKmh: number): void {
  const pose = segmentPose();
  const speedMs = speedKmh / 3.6;
  state.vx = Math.sin(pose.headingRad) * speedMs;
  state.vz = Math.cos(pose.headingRad) * speedMs;
  state.speedMs = speedMs;
  state.speedKmh = speedKmh;
  state.forwardSpeedMs = speedMs;
  state.potholeCooldownSec = 999;
}

function runBraking(fromKmh: number, dt = DT): { seconds: number; distanceM: number } {
  const state = createInitialDrivingState(segmentPose());
  setSpeed(state, fromKmh);
  let distanceM = 0;
  let seconds = 0;
  for (let i = 0; i < 4000 && state.speedKmh > 0.5; i += 1) {
    stepVehiclePhysics(state, BRAKE, context(), dt);
    holdRoad(state);
    distanceM += state.distanceKmDelta * 1000;
    seconds += dt;
  }
  return { seconds: Number(seconds.toFixed(2)), distanceM: Math.round(distanceM) };
}

function runSteering(kmh: number): number {
  const state = createInitialDrivingState(segmentPose());
  setSpeed(state, kmh);
  const headingBefore = state.headingRad;
  for (let i = 0; i < Math.round(1 / DT); i += 1) {
    stepVehiclePhysics(state, { ...COAST, steer: 1 }, context(), DT);
  }
  return Number((((state.headingRad - headingBefore) * 180) / Math.PI).toFixed(1));
}

describe('KE-DRIVE1 — deliberate, physical kombi handling', () => {
  it('accelerates progressively instead of exploding to highway speed', () => {
    const run = runAcceleration(context());
    // Physical low-speed character: brisk but deliberate pull-away.
    expect(run.t40).not.toBeNull();
    expect(run.t40!).toBeGreaterThan(3.2);
    expect(run.t40!).toBeLessThan(6);
    expect(run.t60).not.toBeNull();
    expect(run.t60!).toBeGreaterThan(6);
    expect(run.t60!).toBeLessThan(11);
    // A 58 kW/1850 kg diesel needs real time and distance to reach 100 km/h.
    expect(run.t100).not.toBeNull();
    expect(run.t100!).toBeGreaterThan(17);
    expect(run.t100!).toBeLessThan(32);
    // The old regression hit 100 km/h at ~14.5 s after already being at ~62
    // km/h by 10 s. These bounds forbid that explosive mid-range.
    expect(run.speedAt10s).toBeLessThan(80);
    expect(run.speedAt20s).toBeLessThan(105);
    // Top speed is produced by power vs drag, not a hidden torque multiplier.
    expect(run.finalKmh).toBeGreaterThan(124);
    expect(run.finalKmh).toBeLessThan(141);
    expect(run.finalKmh).toBeLessThan(160);
    expect(run.gear).toBe('5');
  });

  it('communicates mass: payload, low condition and rain all reduce performance', () => {
    const emptyDry = runAcceleration(context());
    const loadedDry = runAcceleration(context({ passengersOnBoard: 12 }));
    const wornWet = runAcceleration(context({ passengersOnBoard: 12, conditionPct: 60, isRaining: true }));

    expect(loadedDry.finalKmh).toBeLessThan(emptyDry.finalKmh - 5);
    expect(wornWet.finalKmh).toBeLessThan(loadedDry.finalKmh - 5);
    expect(loadedDry.speedAt10s).toBeLessThan(emptyDry.speedAt10s);
    // Even the worst realistic case is not immobile.
    expect(wornWet.finalKmh).toBeGreaterThan(85);
  });

  it('brakes progressively with mass-scaled stopping distances and no abrupt reverse', () => {
    const b60 = runBraking(60);
    const b100 = runBraking(100);
    const b130 = runBraking(130);

    // Distances grow with the square of speed (kinetic energy), not linearly.
    expect(b60.distanceM).toBeGreaterThan(7);
    expect(b60.distanceM).toBeLessThan(18);
    expect(b100.distanceM).toBeGreaterThan(23);
    expect(b100.distanceM).toBeLessThan(48);
    expect(b130.distanceM).toBeGreaterThan(b100.distanceM + 10);
    expect(b100.seconds).toBeLessThan(b130.seconds);

    // Holding the brake at speed must decelerate, never instantly select reverse.
    const state = createInitialDrivingState(segmentPose());
    setSpeed(state, 60);
    stepVehiclePhysics(state, BRAKE, context(), DT);
    expect(state.forwardSpeedMs).toBeGreaterThan(10);
    expect(state.gear).not.toBe('R');
    let guard = 0;
    while (state.speedKmh > 0.5 && guard < 400) {
      stepVehiclePhysics(state, BRAKE, context(), DT);
      expect(state.gear).not.toBe('R');
      guard += 1;
    }
    // The stop cushion delays reverse until the van has actually settled.
    stepVehiclePhysics(state, BRAKE, context(), DT);
    expect(state.gear).not.toBe('R');
    for (let i = 0; i < 10; i += 1) stepVehiclePhysics(state, BRAKE, context(), DT);
    expect(state.gear).toBe('R');
    expect(state.reversing).toBe(true);
  });

  it('brake input wins over throttle and holds at a stop until the conflict clears', () => {
    const state = createInitialDrivingState(segmentPose());
    const brakeOnly = createInitialDrivingState(segmentPose());
    setSpeed(state, 60);
    setSpeed(brakeOnly, 60);
    stepVehiclePhysics(state, CONFLICTING_INPUT, context(), DT);
    stepVehiclePhysics(brakeOnly, BRAKE, context(), DT);
    expect(state.forwardSpeedMs).toBeLessThan(60 / 3.6);
    expect(state.forwardSpeedMs).toBe(brakeOnly.forwardSpeedMs);
    expect(state.braking).toBe(true);

    let guard = 0;
    while (state.speedKmh > 0.5 && guard < 400) {
      stepVehiclePhysics(state, CONFLICTING_INPUT, context(), DT);
      guard += 1;
    }
    for (let i = 0; i < 20; i += 1) {
      stepVehiclePhysics(state, CONFLICTING_INPUT, context(), DT);
      expect(state.gear).not.toBe('R');
      expect(state.forwardSpeedMs).toBe(0);
    }
  });

  it('holds a predictable full-lock yaw rate from 40 to 130 km/h', () => {
    const low = runSteering(40);
    const mid = runSteering(90);
    const high = runSteering(130);
    for (const yaw of [low, mid, high]) {
      // Standard (less-assisted) mode is deliberately a little more direct.
      expect(yaw).toBeGreaterThan(55);
      expect(yaw).toBeLessThan(85);
    }
    // No runaway twitch as speed rises: high-speed yaw stays close to mid-speed.
    expect(Math.abs(high - mid)).toBeLessThan(10);
    expect(Math.abs(mid - low)).toBeLessThan(12);
  });

  it('coasts down smoothly rather than stopping dead or accelerating', () => {
    const state = createInitialDrivingState(segmentPose());
    setSpeed(state, 60);
    const samples: number[] = [];
    for (let i = 0; i < 40; i += 1) {
      stepVehiclePhysics(state, COAST, context(), DT);
      holdRoad(state);
      samples.push(state.speedKmh);
    }
    // Slow, monotonic deceleration over two seconds; never reverses direction.
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i]).toBeLessThanOrEqual(samples[i - 1] + 0.01);
    }
    expect(samples[samples.length - 1]).toBeGreaterThan(30);
    expect(samples[samples.length - 1]).toBeLessThan(59);
  });

  it('is stable across 30, 60 and 144 fps', () => {
    const at30 = runAcceleration(context(), 10, 1 / 30);
    const at60 = runAcceleration(context(), 10, 1 / 60);
    const at144 = runAcceleration(context(), 10, 1 / 144);
    const speeds = [at30.speedAt10s, at60.speedAt10s, at144.speedAt10s];
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeLessThan(0.6);

    const brake30 = runBraking(100, 1 / 30);
    const brake60 = runBraking(100, 1 / 60);
    const brake144 = runBraking(100, 1 / 144);
    const distances = [brake30.distanceM, brake60.distanceM, brake144.distanceM];
    expect(Math.max(...distances) - Math.min(...distances)).toBeLessThanOrEqual(2);
  });

  it('is not scaled by the management 1x/2x/4x simulation speed', () => {
    const engineOne = new SimulationEngine({ seed: 7711 });
    const engineFour = new SimulationEngine({ seed: 7711 });
    const sessionOne = new HarareDrivingSession(engineOne, engineOne.getFleet()[0].id);
    const sessionFour = new HarareDrivingSession(engineFour, engineFour.getFleet()[0].id);
    expect(sessionOne.getVehicle().id).toBe(sessionFour.getVehicle().id);

    const pose = segmentPose();
    for (const session of [sessionOne, sessionFour]) {
      session.physics.x = pose.x;
      session.physics.z = pose.z;
      session.physics.headingRad = pose.headingRad;
    }
    engineOne.setSpeed(1 as SimSpeed);
    engineFour.setSpeed(4 as SimSpeed);
    expect(engineOne.getSpeed()).toBe(1);
    expect(engineFour.getSpeed()).toBe(4);

    for (let i = 0; i < 40; i += 1) {
      sessionOne.step(THROTTLE, 1 / 30);
      sessionFour.step(THROTTLE, 1 / 30);
      engineOne.tick(1 / 30);
      engineFour.tick(1 / 30);
    }
    expect(sessionFour.physics.speedKmh).toBeCloseTo(sessionOne.physics.speedKmh, 5);
    expect(sessionFour.physics.forwardSpeedMs).toBeCloseTo(sessionOne.physics.forwardSpeedMs, 5);
  });
});
