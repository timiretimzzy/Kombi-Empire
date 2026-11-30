import fs from 'node:fs';
import path from 'node:path';
import {
  createInitialDrivingState,
  KOMBI_HANDLING_SPECS,
  stepVehiclePhysics,
  type DrivingAssistSettings,
  type DrivingControlInput,
  type PhysicsStepContext,
  type VehicleArchetypeId,
} from '../../../src/game/driving/vehiclePhysics';
import {
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../../src/game/world/harareOpenWorldMap';

/**
 * KE-LIFE1 closeout high-speed harness.
 *
 * Uses the real integrated pure-TS physics and the real hydrated OSM road
 * surface. A rolling-road pose reset is used for acceleration/braking so the
 * measurement is the vehicle's attainable speed on a suitable open arterial,
 * not an artifact of leaving a finite OSM segment. All positions are restored
 * to the same real Harare road point each step.
 */

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const DT = 0.05;
const ASSIST: DrivingAssistSettings = { assistMode: 'standard', steeringSensitivity: 1.0 };
const FULL_THROTTLE: DrivingControlInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false };
const FULL_BRAKE: DrivingControlInput = { throttle: 0, brake: 1, steer: 0, handbrake: false, horn: false };

const manifest = JSON.parse(
  fs.readFileSync(path.join(HARARE_DATA_DIR, 'harare-manifest.json'), 'utf8')
) as RawOsmManifest;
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
      ingestHarareOsmSector(
        JSON.parse(fs.readFileSync(sectorPath, 'utf8')) as RawOsmSectorFile
      );
    }
  }
}

const candidates = getHarareRoadSegmentsInRect(-1800, 1800, -1800, 1800)
  .filter((segment) => {
    if (segment.isRoundabout || segment.points.length < 2) return false;
    const paved = !/unpaved|dirt|gravel/i.test(segment.surfaceType);
    return paved && segment.widthMeters >= 9 && segment.lengthMeters >= 150;
  })
  .sort((a, b) => b.lengthMeters - a.lengthMeters);
const segment = candidates.find((candidate) => !candidate.oneway) ?? candidates[0];
if (!segment) throw new Error('No suitable paved Harare arterial found for high-speed closeout');

const first = segment.points[0]!;
const second = segment.points[1]!;
const headingRad = Math.atan2(second.x - first.x, second.z - first.z);

interface Scenario {
  id: string;
  archetypeId: VehicleArchetypeId;
  passengersOnBoard: number;
  conditionPct: number;
  isRaining: boolean;
  fuelLiters: number;
}

interface AccelResult {
  scenario: string;
  nominalMaxKmh: number;
  seconds: number;
  finalKmh: number;
  maxKmh: number;
  distanceMeters: number;
  finalGear: string;
  finalRpm: number;
  crossingSec: Record<string, number | null>;
  sampleKmh: Record<string, number>;
  speedometerFormulaHolds: boolean;
}

const scenarios: Scenario[] = [
  { id: 'h100_empty_dry', archetypeId: 'old_hiace', passengersOnBoard: 0, conditionPct: 100, isRaining: false, fuelLiters: 60 },
  { id: 'h100_loaded_dry', archetypeId: 'old_hiace', passengersOnBoard: 12, conditionPct: 72, isRaining: false, fuelLiters: 60 },
  { id: 'h100_empty_wet', archetypeId: 'old_hiace', passengersOnBoard: 0, conditionPct: 100, isRaining: true, fuelLiters: 60 },
  { id: 'h100_loaded_wet', archetypeId: 'old_hiace', passengersOnBoard: 12, conditionPct: 72, isRaining: true, fuelLiters: 60 },
  { id: 'h100_worn_loaded', archetypeId: 'old_hiace', passengersOnBoard: 12, conditionPct: 45, isRaining: true, fuelLiters: 60 },
  { id: 'h200_empty_dry', archetypeId: 'standard_hiace', passengersOnBoard: 0, conditionPct: 100, isRaining: false, fuelLiters: 60 },
  { id: 'h200_loaded_wet', archetypeId: 'standard_hiace', passengersOnBoard: 10, conditionPct: 70, isRaining: true, fuelLiters: 60 },
  { id: 'quantum_empty_dry', archetypeId: 'newer_hiace', passengersOnBoard: 0, conditionPct: 100, isRaining: false, fuelLiters: 60 },
  { id: 'quantum_loaded_wet', archetypeId: 'newer_hiace', passengersOnBoard: 10, conditionPct: 70, isRaining: true, fuelLiters: 60 },
];

function contextFor(scenario: Scenario): PhysicsStepContext {
  return {
    archetypeId: scenario.archetypeId,
    conditionPct: scenario.conditionPct,
    fuelLiters: scenario.fuelLiters,
    passengersOnBoard: scenario.passengersOnBoard,
    isRaining: scenario.isRaining,
    obstacles: [],
    assist: ASSIST,
  };
}

function runAcceleration(scenario: Scenario, seconds: number): AccelResult {
  const state = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  const ctx = contextFor(scenario);
  const steps = Math.round(seconds / DT);
  const markerSeconds = [5, 10, 20, 30, 60, 90, 120].filter((s) => s <= seconds);
  const sampleKmh: Record<string, number> = {};
  const crossingSec: Record<string, number | null> = {
    '60': null,
    '100': null,
    '140': null,
    '160': null,
  };
  let maxKmh = 0;
  let distanceKm = 0;
  let speedometerFormulaHolds = true;

  for (let step = 1; step <= steps; step += 1) {
    const elapsed = Number((step * DT).toFixed(2));
    stepVehiclePhysics(state, FULL_THROTTLE, ctx, DT);
    maxKmh = Math.max(maxKmh, state.speedKmh);
    distanceKm += state.distanceKmDelta;
    if (Number(state.speedKmh.toFixed(1)) !== Number((state.speedMs * 3.6).toFixed(1))) {
      speedometerFormulaHolds = false;
    }
    for (const threshold of [60, 100, 140, 160]) {
      if (crossingSec[String(threshold)] === null && state.speedKmh >= threshold) {
        crossingSec[String(threshold)] = elapsed;
      }
    }
    for (const marker of markerSeconds) {
      if (Math.abs(elapsed - marker) < DT / 2) {
        sampleKmh[`${marker}s`] = Number(state.speedKmh.toFixed(2));
      }
    }
    state.x = first.x;
    state.z = first.z;
    state.headingRad = headingRad;
  }

  return {
    scenario: scenario.id,
    nominalMaxKmh: KOMBI_HANDLING_SPECS[scenario.archetypeId].maxForwardKmh,
    seconds,
    finalKmh: Number(state.speedKmh.toFixed(2)),
    maxKmh: Number(maxKmh.toFixed(2)),
    distanceMeters: Number((distanceKm * 1000).toFixed(1)),
    finalGear: state.gear,
    finalRpm: Number(state.rpm.toFixed(0)),
    crossingSec,
    sampleKmh,
    speedometerFormulaHolds,
  };
}

function runHighSpeedManoeuvres(scenario: Scenario): Record<string, unknown> {
  const accel = runAcceleration(scenario, 90);
  const prepared = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  const ctx = contextFor(scenario);
  for (let step = 0; step < Math.round(90 / DT); step += 1) {
    stepVehiclePhysics(prepared, FULL_THROTTLE, ctx, DT);
    prepared.x = first.x;
    prepared.z = first.z;
    prepared.headingRad = headingRad;
  }
  const entryKmh = Number(prepared.speedKmh.toFixed(2));

  // High-speed braking on the same real road surface.
  const brakeState = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  brakeState.vx = prepared.vx;
  brakeState.vz = prepared.vz;
  brakeState.speedMs = prepared.speedMs;
  brakeState.speedKmh = prepared.speedKmh;
  let brakeDistanceKm = 0;
  let brakeSteps = 0;
  while (brakeState.speedKmh > 1 && brakeSteps < Math.round(12 / DT)) {
    stepVehiclePhysics(brakeState, FULL_BRAKE, ctx, DT);
    brakeDistanceKm += brakeState.distanceKmDelta;
    brakeSteps += 1;
    brakeState.x = first.x;
    brakeState.z = first.z;
    brakeState.headingRad = headingRad;
  }

  // High-speed steering: real physics, no pose reset during the manoeuvre.
  const steerState = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  steerState.vx = prepared.vx;
  steerState.vz = prepared.vz;
  steerState.speedMs = prepared.speedMs;
  steerState.speedKmh = prepared.speedKmh;
  const startHeading = steerState.headingRad;
  for (let step = 0; step < Math.round(1.5 / DT); step += 1) {
    stepVehiclePhysics(
      steerState,
      { throttle: 0.25, brake: 0, steer: 0.35, handbrake: false, horn: false },
      ctx,
      DT
    );
  }
  const headingDeltaDeg = Number((Math.abs(steerState.headingRad - startHeading) * 180 / Math.PI).toFixed(2));
  const lateralOffsetM = Number(
    Math.hypot(steerState.x - first.x, steerState.z - first.z).toFixed(2)
  );

  // High-speed dynamic obstacle impact.
  const impactState = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  impactState.vx = prepared.vx;
  impactState.vz = prepared.vz;
  impactState.speedMs = prepared.speedMs;
  impactState.speedKmh = prepared.speedKmh;
  const impactCtx: PhysicsStepContext = {
    ...ctx,
    obstacles: [{ x: first.x + Math.sin(headingRad) * 12, z: first.z + Math.cos(headingRad) * 12, radius: 1.4 }],
  };
  let impacts = 0;
  let damage = 0;
  for (let step = 0; step < Math.round(2 / DT); step += 1) {
    stepVehiclePhysics(impactState, FULL_THROTTLE, impactCtx, DT);
    impacts += impactState.collisionImpactsDelta;
    damage += impactState.conditionDamageDelta;
  }

  // Road-boundary detection: leave the centreline and confirm the physics clamps to the verge.
  const boundaryState = createInitialDrivingState({ x: first.x, z: first.z, headingRad });
  boundaryState.x = first.x - Math.cos(headingRad) * 45;
  boundaryState.z = first.z + Math.sin(headingRad) * 45;
  const boundarySurface = stepVehiclePhysics(boundaryState, FULL_THROTTLE, ctx, DT);

  return {
    scenario: scenario.id,
    entryKmh,
    braking: {
      finalKmh: Number(brakeState.speedKmh.toFixed(2)),
      stopDistanceMeters: Number((brakeDistanceKm * 1000).toFixed(1)),
      stopTimeSec: Number((brakeSteps * DT).toFixed(2)),
    },
    steering: {
      headingDeltaDeg,
      lateralOffsetM,
      finalKmh: Number(steerState.speedKmh.toFixed(2)),
      finite: Number.isFinite(steerState.x) && Number.isFinite(steerState.z) && Number.isFinite(steerState.speedKmh),
    },
    dynamicObstacle: {
      impacts,
      conditionDamagePct: Number(damage.toFixed(2)),
      finalKmh: Number(impactState.speedKmh.toFixed(2)),
    },
    roadBoundary: {
      onRoadAt45mOffset: boundarySurface.onRoad,
      clampedDistanceFromInitialM: Number(Math.hypot(boundaryState.x - first.x, boundaryState.z - first.z).toFixed(2)),
      roadName: boundaryState.roadName,
    },
  };
}

const acceleration: AccelResult[] = [];
for (const scenario of scenarios) {
  for (const seconds of [20, 120]) {
    acceleration.push(runAcceleration(scenario, seconds));
  }
}

const report = {
  milestone: 'KE-LIFE1 closeout',
  generatedAtIso: new Date().toISOString(),
  sourceCommit: process.env.CLOSEOUT_COMMIT ?? 'working tree',
  method: 'Real integrated stepVehiclePhysics, real hydrated Harare OSM surface, fixed 0.05 s steps, rolling-road pose reset for acceleration/braking, standard assist, zero traffic obstacles unless explicitly injected.',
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
  acceleration,
  manoeuvres: {
    h100EmptyDry: runHighSpeedManoeuvres(scenarios[0]!),
    h100LoadedWet: runHighSpeedManoeuvres(scenarios[3]!),
  },
};

const outputPath = path.resolve(
  process.cwd(),
  'docs/evidence/ke-life1-closeout/high_speed_validation.json'
);
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
