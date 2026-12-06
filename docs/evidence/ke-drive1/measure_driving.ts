/**
 * KE-DRIVE1 reproducible handling measurement.
 *
 * Run:
 *   npx vite-node docs/evidence/ke-drive1/measure_driving.ts
 *
 * Writes h100_driving_sweep.json next to this file. The harness calls the real
 * pure-TS `stepVehiclePhysics` against a real hydrated Harare OSM arterial and
 * resets the pose to the same road point each step ("rolling road") so the
 * result measures the vehicle model, not the length of one OSM segment.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  createInitialDrivingState,
  stepVehiclePhysics,
  type DrivingAssistSettings,
  type DrivingControlInput,
  type PhysicsStepContext,
} from '../../../src/game/driving/vehiclePhysics';
import {
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  type OpenWorldRoadSegment,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../../src/game/world/harareOpenWorldMap';

const DATA = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const DT = 0.05;
const THROTTLE: DrivingControlInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false };
const BRAKE: DrivingControlInput = { throttle: 0, brake: 1, steer: 0, handbrake: false, horn: false };
const COAST: DrivingControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false };
const ASSISTED: DrivingAssistSettings = { assistMode: 'assisted', steeringSensitivity: 1 };
const STANDARD: DrivingAssistSettings = { assistMode: 'standard', steeringSensitivity: 1 };

const manifest = JSON.parse(fs.readFileSync(path.join(DATA, 'harare-manifest.json'), 'utf8')) as RawOsmManifest;
hydrateHarareOsmManifest(manifest);
for (const [x, z] of [[0, 0], [-1100, 3200], [-3900, 4400], [-5900, 6700], [5500, -8000]]) {
  for (const desc of getNeededHarareSectorDescriptors(x, z, 2000)) {
    const sectorPath = path.join(DATA, 'sectors', desc.file);
    if (fs.existsSync(sectorPath)) {
      ingestHarareOsmSector(JSON.parse(fs.readFileSync(sectorPath, 'utf8')) as RawOsmSectorFile);
    }
  }
}
const candidates = getHarareRoadSegmentsInRect(-1800, 1800, -1800, 1800).filter((s) => {
  const paved = !/unpaved|dirt|gravel/i.test(s.surfaceType);
  return !s.isRoundabout && s.points.length >= 2 && paved && s.widthMeters >= 9 && s.lengthMeters >= 150;
});
candidates.sort((a, b) => b.lengthMeters - a.lengthMeters);
const segment = (candidates.find((s) => !s.oneway) ?? candidates[0]) as OpenWorldRoadSegment;
const first = segment.points[0];
const second = segment.points[1];
const headingRad = Math.atan2(second.x - first.x, second.z - first.z);
const POSE = { x: first.x, z: first.z, headingRad };

function context(
  archetypeId: PhysicsStepContext['archetypeId'],
  pax = 0,
  conditionPct = 100,
  isRaining = false,
  assist: DrivingAssistSettings = ASSISTED
): PhysicsStepContext {
  return { archetypeId, conditionPct, fuelLiters: 60, passengersOnBoard: pax, isRaining, obstacles: [], assist };
}

function holdRoad(state: ReturnType<typeof createInitialDrivingState>): void {
  state.x = POSE.x;
  state.z = POSE.z;
  state.headingRad = POSE.headingRad;
}

function acceleration(ctx: PhysicsStepContext, seconds = 180, dt = DT) {
  const state = createInitialDrivingState(POSE);
  const marks: Record<string, number | null> = { t40: null, t60: null, t100: null, t120: null, t140: null, t160: null };
  const samples: Record<string, number> = {};
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i += 1) {
    stepVehiclePhysics(state, THROTTLE, ctx, dt);
    holdRoad(state);
    const t = i * dt;
    for (const [key, target] of [['t40', 40], ['t60', 60], ['t100', 100], ['t120', 120], ['t140', 140], ['t160', 160]] as const) {
      if (marks[key] === null && state.speedKmh >= target) marks[key] = Number(t.toFixed(2));
    }
    for (const marker of [5, 10, 20, 30, 45, 60, 90, 120, 180]) {
      if (Math.abs(t - marker) < dt / 2) samples[`${marker}s`] = Number(state.speedKmh.toFixed(1));
    }
  }
  return {
    ...marks,
    finalKmh: Number(state.speedKmh.toFixed(1)),
    finalGear: state.gear,
    finalRpm: Math.round(state.rpm),
    samples,
  };
}

function braking(fromKmh: number, dt = DT) {
  const state = createInitialDrivingState(POSE);
  const speedMs = fromKmh / 3.6;
  state.vx = Math.sin(headingRad) * speedMs;
  state.vz = Math.cos(headingRad) * speedMs;
  state.speedMs = speedMs;
  state.speedKmh = fromKmh;
  state.forwardSpeedMs = speedMs;
  state.potholeCooldownSec = 999;
  let distanceM = 0;
  let seconds = 0;
  for (let i = 0; i < 4000 && state.speedKmh > 0.5; i += 1) {
    stepVehiclePhysics(state, BRAKE, context('old_hiace'), dt);
    holdRoad(state);
    distanceM += state.distanceKmDelta * 1000;
    seconds += dt;
  }
  return { fromKmh, seconds: Number(seconds.toFixed(2)), distanceM: Math.round(distanceM) };
}

function steering(kmh: number, assist: DrivingAssistSettings) {
  const state = createInitialDrivingState(POSE);
  const speedMs = kmh / 3.6;
  state.vx = Math.sin(headingRad) * speedMs;
  state.vz = Math.cos(headingRad) * speedMs;
  state.speedMs = speedMs;
  state.speedKmh = kmh;
  state.forwardSpeedMs = speedMs;
  state.potholeCooldownSec = 999;
  const before = state.headingRad;
  for (let i = 0; i < Math.round(1 / DT); i += 1) {
    stepVehiclePhysics(state, { ...COAST, steer: 1 }, context('old_hiace', 0, 100, false, assist), DT);
  }
  return {
    entryKmh: kmh,
    mode: assist.assistMode,
    headingDegIn1s: Number((((state.headingRad - before) * 180) / Math.PI).toFixed(1)),
    exitKmh: Number(state.speedKmh.toFixed(1)),
  };
}

const h100 = {
  emptyDry: acceleration(context('old_hiace')),
  loadedDry: acceleration(context('old_hiace', 12, 72, false)),
  emptyWet: acceleration(context('old_hiace', 0, 100, true)),
  loadedWet: acceleration(context('old_hiace', 12, 72, true)),
};

const archetypes = Object.fromEntries(
  (['old_hiace', 'standard_hiace', 'newer_hiace', 'nissan_caravan', 'coaster_bus'] as const).map((id) => [
    id,
    acceleration(context(id)),
  ])
);

const report = {
  milestone: 'KE-DRIVE1',
  generatedAtIso: new Date().toISOString(),
  commit: execSync('git rev-parse HEAD', { cwd: process.cwd() }).toString().trim(),
  method:
    'Pure-TS stepVehiclePhysics at fixed 0.05 s steps, full throttle/brake, full-lock steering, rolling-road pose reset, zero obstacles, real hydrated Harare OSM surface.',
  assumptions: {
    airDensityKgM3: 1.2,
    drivetrainEfficiency: 0.82,
    passengerMassKg: 70,
    enginePowerKw: {
      old_hiace: 58,
      standard_hiace: 75,
      newer_hiace: 120,
      nissan_caravan: 80,
      coaster_bus: 96,
    },
    note:
      'The 1998 H100 stock engine is the game catalog\'s 2.4L diesel. 58 kW is a documented factory rating, so the achievable ceiling is about 130-135 km/h rather than the previous artificial ~164 km/h.',
  },
  segment: {
    id: segment.id,
    name: segment.name,
    districtId: segment.districtId,
    osmHighway: segment.osmHighway,
    surfaceType: segment.surfaceType,
    speedLimitKmh: segment.speedLimitKmh,
    surfaceWear: segment.surfaceWear,
    widthMeters: segment.widthMeters,
    lengthMeters: Number(segment.lengthMeters.toFixed(1)),
    start: { x: Number(first.x.toFixed(2)), z: Number(first.z.toFixed(2)) },
    headingRad: Number(headingRad.toFixed(6)),
  },
  h100,
  archetypes,
  braking: [40, 60, 100, 130].map((v) => braking(v)),
  steering: {
    assisted: [20, 40, 60, 90, 120, 130].map((v) => steering(v, ASSISTED)),
    standard: [20, 40, 60, 90, 120, 130].map((v) => steering(v, STANDARD)),
  },
  frameRate: {
    acceleration10s: {
      '30fps': acceleration(context('old_hiace'), 10, 1 / 30),
      '60fps': acceleration(context('old_hiace'), 10, 1 / 60),
      '144fps': acceleration(context('old_hiace'), 10, 1 / 144),
    },
    braking100: {
      '30fps': braking(100, 1 / 30),
      '60fps': braking(100, 1 / 60),
      '144fps': braking(100, 1 / 144),
    },
  },
  simulationSpeed:
    'Driving mode steps on real frame dt (src/main.ts:2116-2154). Management SimSpeed only affects SimulationEngine.tick; tests/unit/keDrive1Handling.test.ts asserts 1x and 4x produce identical physics.',
};

const outputPath = path.join(process.cwd(), 'docs', 'evidence', 'ke-drive1', 'h100_driving_sweep.json');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(`Wrote ${outputPath}`);
console.log(JSON.stringify({ h100: { emptyDry: h100.emptyDry, loadedWet: h100.loadedWet }, braking: report.braking }, null, 2));
