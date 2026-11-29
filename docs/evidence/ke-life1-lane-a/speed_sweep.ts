import fs from 'node:fs';
import path from 'node:path';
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
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../../src/game/world/harareOpenWorldMap';

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const DT = 0.05;
const FULL_THROTTLE: DrivingControlInput = {
  throttle: 1,
  brake: 0,
  steer: 0,
  handbrake: false,
  horn: false,
};
const ASSIST: DrivingAssistSettings = { assistMode: 'standard', steeringSensitivity: 1.0 };

const manifestPath = path.join(HARARE_DATA_DIR, 'harare-manifest.json');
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
  if (segment.isRoundabout || segment.points.length < 2) return false;
  const paved = !/unpaved|dirt|gravel/i.test(segment.surfaceType);
  return paved && segment.widthMeters >= 9 && segment.lengthMeters >= 150;
});
candidates.sort((a, b) => b.lengthMeters - a.lengthMeters);
const segment = candidates.find((candidate) => !candidate.oneway) ?? candidates[0];
if (!segment) throw new Error('No suitable CBD arterial segment found for speed sweep');

const first = segment.points[0];
const second = segment.points[1];
const dx = second.x - first.x;
const dz = second.z - first.z;
const headingRad = Math.atan2(dx, dz);

interface Scenario {
  id: string;
  passengersOnBoard: number;
  conditionPct: number;
  isRaining: boolean;
  fuelLiters: number;
}

interface SweepResult {
  scenario: string;
  seconds: number;
  finalKmh: number;
  maxKmh: number;
  distanceMeters: number;
  finalGear: string;
  finalRpm: number;
  sampleKmh: Record<string, number>;
}

const scenarios: Scenario[] = [
  { id: 'h100_empty_dry', passengersOnBoard: 0, conditionPct: 100, isRaining: false, fuelLiters: 60 },
  { id: 'h100_loaded_dry', passengersOnBoard: 12, conditionPct: 72, isRaining: false, fuelLiters: 60 },
  { id: 'h100_empty_wet', passengersOnBoard: 0, conditionPct: 100, isRaining: true, fuelLiters: 60 },
  { id: 'h100_loaded_wet', passengersOnBoard: 12, conditionPct: 72, isRaining: true, fuelLiters: 60 },
];

function runSweep(scenario: Scenario, seconds: number): SweepResult {
  const state = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  const ctx: PhysicsStepContext = {
    archetypeId: 'old_hiace',
    conditionPct: scenario.conditionPct,
    fuelLiters: scenario.fuelLiters,
    passengersOnBoard: scenario.passengersOnBoard,
    isRaining: scenario.isRaining,
    obstacles: [],
    assist: ASSIST,
  };
  const steps = Math.round(seconds / DT);
  const sampleAt = new Set([5, 10, 20, 30, 60, 90, 120].filter((s) => s <= seconds));
  const sampleKmh: Record<string, number> = {};
  let maxKmh = 0;
  let totalDistanceKm = 0;

  for (let step = 1; step <= steps; step += 1) {
    const elapsed = step * DT;
    stepVehiclePhysics(state, FULL_THROTTLE, ctx, DT);
    maxKmh = Math.max(maxKmh, state.speedKmh);
    totalDistanceKm += state.distanceKmDelta;

    // Rolling-road harness: restore the same OSM surface pose each step so this
    // measures engine/torque/drag equilibrium rather than finite-segment exits.
    state.x = first.x;
    state.z = first.z;
    state.headingRad = headingRad;

    for (const marker of sampleAt) {
      if (Math.abs(elapsed - marker) < DT / 2) sampleKmh[`${marker}s`] = Number(state.speedKmh.toFixed(2));
    }
  }

  return {
    scenario: scenario.id,
    seconds,
    finalKmh: Number(state.speedKmh.toFixed(2)),
    maxKmh: Number(maxKmh.toFixed(2)),
    distanceMeters: Number((totalDistanceKm * 1000).toFixed(1)),
    finalGear: state.gear,
    finalRpm: Number(state.rpm.toFixed(0)),
    sampleKmh,
  };
}

const results: SweepResult[] = [];
for (const scenario of scenarios) {
  for (const seconds of [20, 120]) {
    results.push(runSweep(scenario, seconds));
  }
}

const report = {
  milestone: 'KE-LIFE1',
  baselineCommit: '337ed2387e8cab8932504e21f3a3f25f8a89a8a1',
  implementationCommit: '4b8c55a+ke-life1/lane-a working tree',
  method: 'Pure-TS stepVehiclePhysics at fixed 0.05 s steps, full throttle, rolling-road pose reset, zero obstacles, standard assist',
  segment: {
    id: segment.id,
    name: segment.name,
    districtId: segment.districtId,
    osmHighway: segment.osmHighway,
    surfaceType: segment.surfaceType,
    speedLimitKmh: segment.speedLimitKmh,
    surfaceWear: segment.surfaceWear,
    widthMeters: segment.widthMeters,
    lengthMeters: Number(segment.lengthMeters.toFixed(2)),
    start: { x: Number(first.x.toFixed(2)), z: Number(first.z.toFixed(2)) },
    headingRad: Number(headingRad.toFixed(6)),
  },
  scenarios,
  results,
};

const outputPath = process.argv[2] ?? 'docs/evidence/ke-life1-lane-a/h100_speed_sweep.json';
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
