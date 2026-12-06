import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import {
  createInitialSpeedEnforcementState,
  MOBILE_PATROL_MIN_PRESENCE,
  observeSpeedEnforcement,
  SPEED_TOLERANCE_KMH,
  type SpeedEnforcementSource,
} from '../../src/game/driving/speedEnforcement';
import {
  createInitialDrivingState,
  stepVehiclePhysics,
  type DrivingControlInput,
  type PhysicsStepContext,
} from '../../src/game/driving/vehiclePhysics';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  type OpenWorldRoadSegment,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../src/game/world/harareOpenWorldMap';

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const DT = 0.05;
const NEUTRAL: DrivingControlInput = {
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  horn: false,
};
const FULL_THROTTLE: DrivingControlInput = { ...NEUTRAL, throttle: 1 };
const FULL_BRAKE: DrivingControlInput = { ...NEUTRAL, brake: 1 };

interface SweepScenario {
  passengersOnBoard: number;
  conditionPct: number;
  isRaining: boolean;
}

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
    return !segment.isRoundabout && segment.points.length >= 2 && paved && segment.widthMeters >= 9 && segment.lengthMeters >= 150;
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

function physicsContext(scenario: SweepScenario): PhysicsStepContext {
  return {
    archetypeId: 'old_hiace',
    conditionPct: scenario.conditionPct,
    fuelLiters: 60,
    passengersOnBoard: scenario.passengersOnBoard,
    isRaining: scenario.isRaining,
    obstacles: [],
  };
}

function runThrottleSweep(seconds: number, scenario: SweepScenario): { speedAt: Record<string, number>; finalKmh: number; gear: string } {
  const pose = segmentPose();
  const state = createInitialDrivingState(pose);
  const ctx = physicsContext(scenario);
  const speedAt: Record<string, number> = {};
  const steps = Math.round(seconds / DT);
  const markers = [5, 10, 20, 30, 60, 90, 120].filter((s) => s <= seconds);

  for (let step = 1; step <= steps; step += 1) {
    stepVehiclePhysics(state, FULL_THROTTLE, ctx, DT);
    // Rolling-road rig: restore the same road surface so the test measures
    // engine/torque/drag equilibrium instead of a finite segment exit.
    state.x = pose.x;
    state.z = pose.z;
    state.headingRad = pose.headingRad;
    const elapsed = step * DT;
    for (const marker of markers) {
      if (Math.abs(elapsed - marker) < DT / 2) speedAt[`${marker}s`] = state.speedKmh;
    }
  }
  return { speedAt, finalKmh: state.speedKmh, gear: state.gear };
}

function setSpeed(state: ReturnType<typeof createInitialDrivingState>, speedKmh: number): void {
  const speedMs = speedKmh / 3.6;
  state.vx = Math.sin(state.headingRad) * speedMs;
  state.vz = Math.cos(state.headingRad) * speedMs;
  state.speedMs = speedMs;
  state.speedKmh = speedKmh;
  state.forwardSpeedMs = speedMs;
  state.distanceKmDelta = 0;
  state.conditionDamageDelta = 0;
  state.collisionImpactsDelta = 0;
  state.potholeCooldownSec = 999;
}

const EMPTY_DRY: SweepScenario = { passengersOnBoard: 0, conditionPct: 100, isRaining: false };
const LOADED_DRY: SweepScenario = { passengersOnBoard: 12, conditionPct: 72, isRaining: false };
const EMPTY_WET: SweepScenario = { passengersOnBoard: 0, conditionPct: 100, isRaining: true };
const LOADED_WET: SweepScenario = { passengersOnBoard: 12, conditionPct: 72, isRaining: true };

describe('KE-LIFE1 Lane A — real high speed, controlled low speed & deterministic enforcement', () => {
  it('builds H100 speed progressively to its physical power-limited ceiling', () => {
    // KE-DRIVE1: the 3.1x overdrive band was removed. A 58 kW H100 now follows
    // min(traction, power/speed) and cannot realistically reach 160 km/h.
    const sweep = runThrottleSweep(120, EMPTY_DRY);
    // Low-speed pull-away stays close to the well-liked original (46.4 km/h @ 5 s).
    expect(sweep.speedAt['5s']!).toBeGreaterThan(44);
    expect(sweep.speedAt['5s']!).toBeLessThan(49);
    expect(sweep.speedAt['10s']!).toBeGreaterThan(65);
    expect(sweep.speedAt['10s']!).toBeLessThan(74);
    // Reaching 100 km/h must take real time, not 5-10 seconds.
    expect(sweep.speedAt['20s']!).toBeLessThan(100);
    expect(sweep.speedAt['30s']!).toBeLessThan(116);
    // Achievable ceiling is set by power vs drag, not an explosive overdrive.
    expect(sweep.finalKmh).toBeGreaterThanOrEqual(126);
    expect(sweep.finalKmh).toBeLessThanOrEqual(140);
    expect(sweep.finalKmh).toBeLessThan(160);
    expect(Number(sweep.gear)).toBe(5);
    // It must still be a usable highway vehicle, not the old ~54 km/h ceiling.
    expect(sweep.finalKmh).toBeGreaterThan(120);
  });

  it('loses speed with load, wear and rain without ever becoming explosive', () => {
    const loadedDry = runThrottleSweep(120, LOADED_DRY);
    const emptyWet = runThrottleSweep(120, EMPTY_WET);
    const loadedWet = runThrottleSweep(120, LOADED_WET);

    for (const sweep of [loadedDry, emptyWet, loadedWet]) {
      expect(sweep.finalKmh).toBeGreaterThan(105);
      expect(sweep.finalKmh).toBeLessThan(140);
      expect(Number(sweep.gear)).toBe(5);
    }
    // Mass and rain both impose real penalties, in that order.
    expect(loadedDry.finalKmh).toBeLessThan(emptyWet.finalKmh);
    expect(loadedWet.finalKmh).toBeLessThan(loadedDry.finalKmh);
    // A fully loaded wet kombi is still slow during the first five seconds.
    expect(loadedWet.speedAt['5s']!).toBeLessThan(26);
    // Even the lightest wet run never jumps straight to a highway speed.
    expect(emptyWet.speedAt['5s']!).toBeLessThan(42);
  });

  it('preserves the original low-speed pull-away band for loaded, wet and rank-like driving', () => {
    const emptyDry = runThrottleSweep(5, EMPTY_DRY);
    const loadedDry = runThrottleSweep(5, LOADED_DRY);
    const emptyWet = runThrottleSweep(5, EMPTY_WET);
    const loadedWet = runThrottleSweep(5, LOADED_WET);

    // Original (pre-KE-LIFE1) H100 sweep was 46.4 / 32.1 / 38.7 / 26.2 km/h at
    // 5 s. KE-DRIVE1 keeps that low-speed character; the differences below are
    // only the physical payload/rain penalties.
    expect(emptyDry.speedAt['5s']!).toBeGreaterThan(44);
    expect(emptyDry.speedAt['5s']!).toBeLessThan(49);
    expect(loadedDry.speedAt['5s']!).toBeGreaterThan(28);
    expect(loadedDry.speedAt['5s']!).toBeLessThan(32);
    expect(emptyWet.speedAt['5s']!).toBeGreaterThan(36);
    expect(emptyWet.speedAt['5s']!).toBeLessThan(40);
    expect(loadedWet.speedAt['5s']!).toBeGreaterThan(20);
    expect(loadedWet.speedAt['5s']!).toBeLessThan(24);
  });

  it('makes high-speed braking physically longer while keeping the stop stable', () => {
    const pose = segmentPose();
    const fast = createInitialDrivingState(pose);
    setSpeed(fast, 150);
    let fastSteps = 0;
    let fastDistanceKm = 0;
    while (fast.speedKmh > 0.5 && fastSteps < 1200) {
      stepVehiclePhysics(fast, FULL_BRAKE, physicsContext(EMPTY_DRY), DT);
      fastDistanceKm += fast.distanceKmDelta;
      fastSteps += 1;
    }
    expect(fastSteps).toBeLessThan(1200);
    expect(fastDistanceKm * 1000).toBeGreaterThan(45);
    expect(fastDistanceKm * 1000).toBeLessThan(120);

    const slow = createInitialDrivingState(pose);
    setSpeed(slow, 40);
    let slowSteps = 0;
    let slowDistanceKm = 0;
    while (slow.speedKmh > 0.5 && slowSteps < 600) {
      stepVehiclePhysics(slow, FULL_BRAKE, physicsContext(EMPTY_DRY), DT);
      slowDistanceKm += slow.distanceKmDelta;
      slowSteps += 1;
    }
    expect(slowDistanceKm * 1000).toBeLessThan(20);
    expect(fastDistanceKm).toBeGreaterThan(slowDistanceKm * 3);
  });

  it('escalates collision severity at highway speed without destabilising low-speed bumps', () => {
    const pose = segmentPose();
    const ctx = physicsContext(EMPTY_DRY);
    const obstacle = { x: pose.x, z: pose.z, radius: 2.0 };

    const fast = createInitialDrivingState(pose);
    setSpeed(fast, 140);
    stepVehiclePhysics(fast, NEUTRAL, { ...ctx, obstacles: [obstacle] }, DT);
    expect(fast.collisionImpactsDelta).toBe(1);
    expect(fast.conditionDamageDelta).toBeGreaterThan(10);

    const slow = createInitialDrivingState(pose);
    setSpeed(slow, 20);
    stepVehiclePhysics(slow, NEUTRAL, { ...ctx, obstacles: [obstacle] }, DT);
    expect(slow.collisionImpactsDelta).toBe(1);
    expect(slow.conditionDamageDelta).toBeLessThan(6);
    expect(slow.conditionDamageDelta).toBeLessThan(fast.conditionDamageDelta);
  });

  it('uses deterministic caution -> repeat citation -> cooldown observation rules', () => {
    const state = createInitialSpeedEnforcementState();
    const fixed: SpeedEnforcementSource = { id: 'zrp_test', name: 'ZRP Test Post', kind: 'fixed_zrp' };

    const caution = observeSpeedEnforcement({
      state,
      source: fixed,
      speedKmh: 60 + SPEED_TOLERANCE_KMH + 8,
      speedLimitKmh: 60,
      elapsedSeconds: 0,
    });
    expect(caution?.kind).toBe('caution');
    expect(caution?.offenceCount).toBe(0);
    expect(state.citationCount).toBe(0);

    const withinCooldown = observeSpeedEnforcement({
      state,
      source: fixed,
      speedKmh: 80,
      speedLimitKmh: 60,
      elapsedSeconds: 5,
    });
    expect(withinCooldown).toBeNull();

    const firstCitation = observeSpeedEnforcement({
      state,
      source: fixed,
      speedKmh: 82,
      speedLimitKmh: 60,
      elapsedSeconds: 13,
    });
    expect(firstCitation?.kind).toBe('citation');
    expect(firstCitation?.offenceCount).toBe(1);

    const duplicateCitation = observeSpeedEnforcement({
      state,
      source: fixed,
      speedKmh: 82,
      speedLimitKmh: 60,
      elapsedSeconds: 20,
    });
    expect(duplicateCitation).toBeNull();

    const secondCitation = observeSpeedEnforcement({
      state,
      source: fixed,
      speedKmh: 82,
      speedLimitKmh: 60,
      elapsedSeconds: 40,
    });
    expect(secondCitation?.kind).toBe('citation');
    expect(secondCitation?.offenceCount).toBe(2);
  });

  it('gates mobile patrol observations on visible enforcement presence', () => {
    const state = createInitialSpeedEnforcementState();
    const patrol: SpeedEnforcementSource = { id: 'patrol_test', name: 'ZRP Mobile Patrol', kind: 'mobile_patrol' };
    const base = {
      state,
      source: patrol,
      speedKmh: 85,
      speedLimitKmh: 60,
      elapsedSeconds: 0,
    };

    // No activity profile means no proven visible patrol -> no observation.
    expect(observeSpeedEnforcement(base)).toBeNull();
    expect(observeSpeedEnforcement({ ...base, activity: { enforcementPresence: MOBILE_PATROL_MIN_PRESENCE - 0.01 } })).toBeNull();
    expect(observeSpeedEnforcement({ ...base, activity: { enforcementPresence: MOBILE_PATROL_MIN_PRESENCE + 0.01 } })?.kind).toBe('caution');
  });

  it('charges graduated speeding fines through the cash ledger and never on a caution', () => {
    const engine = new SimulationEngine({ seed: 4242 });
    const vehicle = engine.getSnapshot().fleet[0];
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const caution = engine.evaluateDrivingZrpCheckpoint({
      vehicleId: vehicle.id,
      speedKmh: 90,
      speedLimitKmh: 60,
      checkpointName: 'ZRP Test Post',
      speedWarningOnly: true,
    });
    expect(caution.fineUsd).toBe(0);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore);
    expect(caution.message).toContain('caution');

    // A direct caller that omits speedWarningOnly still receives the first
    // observation caution instead of an automatic US$35 fine.
    const implicitCaution = engine.evaluateDrivingZrpCheckpoint({
      vehicleId: vehicle.id,
      speedKmh: 90,
      speedLimitKmh: 60,
      checkpointName: 'ZRP Test Post',
    });
    expect(implicitCaution.fineUsd).toBe(0);
    expect(implicitCaution.message).toContain('caution');
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore);

    const base = {
      vehicleId: vehicle.id,
      speedKmh: 90,
      speedLimitKmh: 60,
      checkpointName: 'ZRP Test Post',
      speedWarningOnly: false,
    };
    expect(engine.evaluateDrivingZrpCheckpoint({ ...base, speedingOffenceCount: 1 }).fineUsd).toBe(35);
    expect(engine.evaluateDrivingZrpCheckpoint({ ...base, speedingOffenceCount: 2 }).fineUsd).toBe(55);
    expect(engine.evaluateDrivingZrpCheckpoint({ ...base, speedingOffenceCount: 3 }).fineUsd).toBe(85);
    expect(engine.evaluateDrivingZrpCheckpoint({ ...base, speedingOffenceCount: 8 }).fineUsd).toBe(85);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore - 260);

    const ledger = engine.verifyLedgerReconciliation();
    expect(ledger.valid).toBe(true);
    expect(ledger.diff).toBe(0);
  });

  it('still charges the compliance fine when a first speeding observation is only a caution', () => {
    const engine = new SimulationEngine({ seed: 5252 });
    const vehicle = engine.getSnapshot().fleet[0];
    const compliance = (
      engine as unknown as {
        complianceState: { vehicles: Record<string, { vidCofExpiryDay: number }> };
      }
    ).complianceState;
    compliance.vehicles[vehicle.id].vidCofExpiryDay = 0;
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const result = engine.evaluateDrivingZrpCheckpoint({
      vehicleId: vehicle.id,
      speedKmh: 90,
      speedLimitKmh: 60,
      checkpointName: 'ZRP Test Post',
      speedWarningOnly: true,
    });
    expect(result.fineUsd).toBe(45);
    expect(result.message).toContain('expired/defective VID/ZINARA compliance');
    expect(result.message).not.toContain('speeding');
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore - 45);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);
  });

  it('does not fine a speeding player unless a patrol observation is explicitly made', () => {
    const engine = new SimulationEngine({ seed: 8181 });
    const vehicle = engine.getSnapshot().fleet[0];
    const session = new HarareDrivingSession(engine, vehicle.id);
    const pose = segmentPose();
    session.physics.x = pose.x;
    session.physics.z = pose.z;
    session.physics.headingRad = pose.headingRad;
    setSpeed(session.physics, 95);
    session.physics.speedLimitKmh = 60;

    for (let i = 0; i < 20; i += 1) {
      session.step(NEUTRAL, DT);
      setSpeed(session.physics, 95);
      session.physics.speedLimitKmh = 60;
    }
    expect(session.getSummary().finesIncurredThisSession).toBe(0);
    expect(session.getSummary().speedingCautionsThisSession).toBe(0);

    const observed = session.observeMobilePatrolSpeeding({
      sourceId: 'patrol_live_test',
      sourceName: 'ZRP Patrol — Nelson Mandela Avenue',
      activity: { enforcementPresence: 0.9 },
    });
    expect(observed?.kind).toBe('caution');
    expect(observed?.fineUsd).toBe(0);
    expect(session.getSummary().speedingCautionsThisSession).toBe(1);
    expect(session.getSummary().finesIncurredThisSession).toBe(0);
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);
  });

  it('books a session-level repeat citation through the cash ledger exactly once', () => {
    const engine = new SimulationEngine({ seed: 9191 });
    const vehicle = engine.getSnapshot().fleet[0];
    const session = new HarareDrivingSession(engine, vehicle.id);
    const pose = segmentPose();
    const cashBefore = engine.getSnapshot().company.finances.cash;
    const keepSpeedingPose = (): void => {
      session.physics.x = pose.x;
      session.physics.z = pose.z;
      session.physics.headingRad = pose.headingRad;
      setSpeed(session.physics, 95);
      session.physics.speedLimitKmh = 60;
    };

    keepSpeedingPose();
    const caution = session.observeMobilePatrolSpeeding({
      sourceId: 'patrol_ledger_test',
      sourceName: 'ZRP Patrol — Prince Edward Street',
      activity: { enforcementPresence: 0.9 },
    });
    expect(caution?.kind).toBe('caution');
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore);

    // 14 s of deterministic session time clears the 12 s caution cooldown.
    for (let i = 0; i < 280; i += 1) {
      session.step(NEUTRAL, DT);
      keepSpeedingPose();
    }
    const citation = session.observeMobilePatrolSpeeding({
      sourceId: 'patrol_ledger_test',
      sourceName: 'ZRP Patrol — Prince Edward Street',
      activity: { enforcementPresence: 0.9 },
    });
    expect(citation?.kind).toBe('citation');
    expect(citation?.offenceCount).toBe(1);
    expect(citation?.fineUsd).toBe(35);
    expect(session.getSummary().finesIncurredThisSession).toBe(35);
    expect(session.getSummary().speedingCitationsThisSession).toBe(1);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore - 35);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);
  });

  it('pulses a patrol alert once whether observed inside or outside step()', () => {
    const engine = new SimulationEngine({ seed: 3131 });
    const vehicle = engine.getSnapshot().fleet[0];
    const session = new HarareDrivingSession(engine, vehicle.id);
    const pose = segmentPose();
    session.physics.x = pose.x;
    session.physics.z = pose.z;
    session.physics.headingRad = pose.headingRad;
    setSpeed(session.physics, 95);
    session.physics.speedLimitKmh = 60;

    // Outside step(): consumed by main.ts on the same frame, never repeated.
    session.observeMobilePatrolSpeeding({ sourceId: 'pulse_outside', activity: { enforcementPresence: 0.9 } });
    expect(session.lastAudioPulses.wrongWayAlert).toBe(true);
    session.step(NEUTRAL, DT);
    expect(session.lastAudioPulses.wrongWayAlert).toBe(false);

    // Inside step(): deferred to the next frame and consumed exactly once.
    const innerEngine = new SimulationEngine({ seed: 3232 });
    const innerVehicle = innerEngine.getSnapshot().fleet[0];
    const innerSession = new HarareDrivingSession(innerEngine, innerVehicle.id);
    innerSession.physics.x = pose.x;
    innerSession.physics.z = pose.z;
    innerSession.physics.headingRad = pose.headingRad;
    setSpeed(innerSession.physics, 95);
    innerSession.physics.speedLimitKmh = 60;
    const internal = innerSession as unknown as {
      isStepping: boolean;
      observeMobilePatrolSpeeding: (params: {
        sourceId: string;
        activity: { enforcementPresence: number };
      }) => unknown;
    };
    internal.isStepping = true;
    internal.observeMobilePatrolSpeeding({ sourceId: 'pulse_inside', activity: { enforcementPresence: 0.9 } });
    expect(innerSession.lastAudioPulses.wrongWayAlert).toBe(false);
    innerSession.step(NEUTRAL, DT);
    expect(innerSession.lastAudioPulses.wrongWayAlert).toBe(true);
    innerSession.step(NEUTRAL, DT);
    expect(innerSession.lastAudioPulses.wrongWayAlert).toBe(false);
  });
});
