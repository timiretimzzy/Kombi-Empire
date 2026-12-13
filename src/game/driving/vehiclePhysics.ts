import type { VehicleArchetypeId } from '../vehicles/types';
import {
  checkPotholeHit,
  sampleHarareRoadSurface,
  type RoadSurfaceSample,
} from '../world/harareOpenWorldMap';
import type { MetropolitanDistrictId } from '../world/metropolitanHarare';

/**
 * Pure-TS Fixed-Timestep Arcade-Realistic Kombi Vehicle Physics Engine (ADR-013)
 * -------------------------------------------------------------------------------
 * Combines MIT-licensed lateral-slip velocity decomposition (adapted from
 * appleweiping/overdrive-city, MIT) with a dedicated 4-wheel suspension spring-damper,
 * 5-speed drivetrain/RPM curve, passenger payload mass, Zimbabwean road-surface
 * friction, pothole bump impulses, and soft collision damage.
 *
 * ZERO Three.js / DOM / Canvas imports — 100% deterministic & Vitest-testable.
 */

export interface DrivingControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1 (also engages reverse when near-stationary)
  steer: number; // -1 (right) .. +1 (left) in Three.js Y-up CCW yaw
  handbrake: boolean;
  horn: boolean;
}

export type DrivingAssistMode = 'assisted' | 'standard';

export interface DrivingAssistSettings {
  assistMode: DrivingAssistMode;
  /** Multiplier 0.60 .. 1.40 (1.0 = default) */
  steeringSensitivity: number;
}

export const DEFAULT_DRIVING_ASSIST_SETTINGS: DrivingAssistSettings = {
  assistMode: 'assisted',
  steeringSensitivity: 1.0,
};

export function sanitizeDrivingAssistSettings(
  raw?: Partial<DrivingAssistSettings> | null
): DrivingAssistSettings {
  const assistMode: DrivingAssistMode =
    raw?.assistMode === 'standard' ? 'standard' : 'assisted';
  const sensRaw = Number(raw?.steeringSensitivity);
  const steeringSensitivity = Number.isFinite(sensRaw)
    ? Math.max(0.6, Math.min(1.4, Number(sensRaw.toFixed(2))))
    : 1.0;
  return { assistMode, steeringSensitivity };
}

export interface VehicleHandlingSpec {
  archetypeId: VehicleArchetypeId;
  label: string;
  baseMassKg: number;
  /** Safety ceiling only. Achievable top speed is set by engine power vs drag. */
  maxForwardKmh: number;
  maxReverseKmh: number;
  /** Low-speed traction-limited acceleration (m/s^2). */
  engineAccelMs2: number;
  /** Rated crank power (kW) used for the high-speed power-limited force curve. */
  enginePowerKw: number;
  /** Cd x frontal area (m^2) for aerodynamic drag. */
  dragAreaCdM2: number;
  /** Constant rolling-resistance deceleration on asphalt (m/s^2). */
  rollingResistanceMs2: number;
  brakeDecelMs2: number;
  lateralGrip: number;
  handbrakeGrip: number;
  maxSteerAngleRad: number;
  wheelbaseMeters: number;
  wheelRadiusMeters: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  fuelLitersPerKm: number;
  halfWidth: number;
  halfLength: number;
}

export const KOMBI_HANDLING_SPECS: Record<VehicleArchetypeId, VehicleHandlingSpec> = {
  old_hiace: {
    archetypeId: 'old_hiace',
    label: '1998 Toyota HiAce H100',
    baseMassKg: 1850,
    maxForwardKmh: 140,
    maxReverseKmh: 24,
    // 1998 H100 2.4 diesel: ~58 kW, tall body, modest low-speed traction.
    engineAccelMs2: 3.2,
    enginePowerKw: 58,
    dragAreaCdM2: 1.1,
    rollingResistanceMs2: 0.2,
    brakeDecelMs2: 11.2,
    lateralGrip: 5.4,
    handbrakeGrip: 1.65,
    maxSteerAngleRad: 0.58,
    wheelbaseMeters: 2.70,
    wheelRadiusMeters: 0.34,
    suspensionStiffness: 24,
    suspensionDamping: 5.6,
    fuelLitersPerKm: 0.145,
    halfWidth: 0.92,
    halfLength: 2.45,
  },
  standard_hiace: {
    archetypeId: 'standard_hiace',
    label: '2007 Toyota HiAce H200 Siyaya',
    baseMassKg: 2050,
    maxForwardKmh: 155,
    maxReverseKmh: 28,
    // 2007 H200 2.5 D-4D: ~75 kW.
    engineAccelMs2: 3.6,
    enginePowerKw: 75,
    dragAreaCdM2: 1.15,
    rollingResistanceMs2: 0.19,
    brakeDecelMs2: 12.8,
    lateralGrip: 6.2,
    handbrakeGrip: 1.85,
    maxSteerAngleRad: 0.56,
    wheelbaseMeters: 2.92,
    wheelRadiusMeters: 0.34,
    suspensionStiffness: 28,
    suspensionDamping: 6.4,
    fuelLitersPerKm: 0.128,
    halfWidth: 0.96,
    halfLength: 2.66,
  },
  newer_hiace: {
    archetypeId: 'newer_hiace',
    label: '2018+ Toyota Quantum H300',
    baseMassKg: 2220,
    maxForwardKmh: 175,
    maxReverseKmh: 30,
    // 2018+ Quantum 2.8 GD: ~120 kW.
    engineAccelMs2: 4.4,
    enginePowerKw: 120,
    dragAreaCdM2: 1.1,
    rollingResistanceMs2: 0.17,
    brakeDecelMs2: 14.5,
    lateralGrip: 7.1,
    handbrakeGrip: 2.1,
    maxSteerAngleRad: 0.55,
    wheelbaseMeters: 3.02,
    wheelRadiusMeters: 0.35,
    suspensionStiffness: 33,
    suspensionDamping: 7.4,
    fuelLitersPerKm: 0.112,
    halfWidth: 1.0,
    halfLength: 2.68,
  },
  nissan_caravan: {
    archetypeId: 'nissan_caravan',
    label: 'Nissan Caravan E25 Commuter',
    baseMassKg: 2020,
    maxForwardKmh: 150,
    maxReverseKmh: 26,
    // Nissan Caravan E25 2.5 diesel: ~80 kW.
    engineAccelMs2: 3.5,
    enginePowerKw: 80,
    dragAreaCdM2: 1.15,
    rollingResistanceMs2: 0.19,
    brakeDecelMs2: 12.4,
    lateralGrip: 6.0,
    handbrakeGrip: 1.8,
    maxSteerAngleRad: 0.56,
    wheelbaseMeters: 2.88,
    wheelRadiusMeters: 0.34,
    suspensionStiffness: 27,
    suspensionDamping: 6.2,
    fuelLitersPerKm: 0.132,
    halfWidth: 0.95,
    halfLength: 2.62,
  },
  coaster_bus: {
    archetypeId: 'coaster_bus',
    label: 'Toyota Coaster 30-Seater',
    baseMassKg: 4300,
    maxForwardKmh: 130,
    maxReverseKmh: 20,
    // Coaster 4.2 1HZ: ~96 kW and a large frontal area.
    engineAccelMs2: 2.0,
    enginePowerKw: 96,
    dragAreaCdM2: 2.5,
    rollingResistanceMs2: 0.24,
    brakeDecelMs2: 10.4,
    lateralGrip: 4.9,
    handbrakeGrip: 1.5,
    maxSteerAngleRad: 0.50,
    wheelbaseMeters: 3.92,
    wheelRadiusMeters: 0.42,
    suspensionStiffness: 34,
    suspensionDamping: 7.8,
    fuelLitersPerKm: 0.215,
    halfWidth: 1.08,
    halfLength: 3.45,
  },
};

export type GearLabel = 'R' | 'N' | '1' | '2' | '3' | '4' | '5';

export interface DrivingPhysicsState {
  x: number;
  y: number;
  z: number;
  /** Heading in radians (Three.js Y-up: fwd = (sin(h), cos(h)), +Y CCW) */
  headingRad: number;
  vx: number;
  vz: number;
  speedMs: number;
  speedKmh: number;
  forwardSpeedMs: number;
  lateralSpeedMs: number;
  steerAngleRad: number;
  wheelSpinRad: number;
  engineRunning: boolean;
  rpm: number;
  gear: GearLabel;
  headlightsOn: boolean;
  indicatorLeft: boolean;
  indicatorRight: boolean;
  hazardsOn: boolean;
  braking: boolean;
  reversing: boolean;
  handbrakeEngaged: boolean;
  // 4-wheel suspension visual dynamics
  chassisPitchRad: number;
  chassisRollRad: number;
  chassisBounceY: number;
  chassisBounceVel: number;
  // Road & environment telemetry
  onRoad: boolean;
  roadName: string;
  osmHighway: string;
  oneway: boolean;
  wrongWay: boolean;
  districtId: MetropolitanDistrictId;
  speedLimitKmh: number;
  surfaceFriction: number;
  // Counters accumulated per physics step (consumed by DrivingSession -> SimulationEngine!)
  distanceKmDelta: number;
  fuelLitersBurnedDelta: number;
  conditionDamageDelta: number;
  potholeHitsDelta: number;
  collisionImpactsDelta: number;
  lastPotholeId: string | null;
  potholeCooldownSec: number;
  /** Prevents accidental instant reverse when braking cleanly to a stop at a bus bay */
  reverseHoldSec: number;
}

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export function createInitialDrivingState(params: {
  x: number;
  z: number;
  headingRad: number;
}): DrivingPhysicsState {
  const surface = sampleHarareRoadSurface(params.x, params.z, false);
  return {
    x: params.x,
    y: 0,
    z: params.z,
    headingRad: params.headingRad,
    vx: 0,
    vz: 0,
    speedMs: 0,
    speedKmh: 0,
    forwardSpeedMs: 0,
    lateralSpeedMs: 0,
    steerAngleRad: 0,
    wheelSpinRad: 0,
    engineRunning: true,
    rpm: 820,
    gear: 'N',
    headlightsOn: false,
    indicatorLeft: false,
    indicatorRight: false,
    hazardsOn: false,
    braking: false,
    reversing: false,
    handbrakeEngaged: false,
    chassisPitchRad: 0,
    chassisRollRad: 0,
    chassisBounceY: 0,
    chassisBounceVel: 0,
    onRoad: surface.onRoad,
    roadName: surface.segment.name,
    osmHighway: surface.segment.osmHighway,
    oneway: surface.oneway,
    wrongWay: false,
    districtId: surface.districtId,
    speedLimitKmh: surface.speedLimitKmh,
    surfaceFriction: surface.surfaceFriction,
    distanceKmDelta: 0,
    fuelLitersBurnedDelta: 0,
    conditionDamageDelta: 0,
    potholeHitsDelta: 0,
    collisionImpactsDelta: 0,
    lastPotholeId: null,
    potholeCooldownSec: 0,
    reverseHoldSec: 0,
  };
}

export interface PhysicsStepContext {
  archetypeId: VehicleArchetypeId;
  conditionPct: number; // 0..100 (low condition reduces torque & braking)
  fuelLiters: number;
  passengersOnBoard: number;
  isRaining: boolean;
  obstacles?: readonly ObstacleCircle[];
  assist?: DrivingAssistSettings;
}

const FIXED_DT_MAX = 0.05;

/**
 * KE-DRIVE1 longitudinal model.
 *
 * The KE-LIFE1 "overdrive" band multiplied torque by 3.1x above 58 km/h, cut
 * rolling/aero drag and then taxed lateral grip above 90 km/h. That produced
 * 100-160 km/h in roughly 7 seconds and an unstable top end.
 *
 * The corrected model is physical instead of piecewise:
 *   drive force  = min(low-speed traction limit, engine power / speed)
 *   resistance   = constant rolling resistance + quadratic aerodynamic drag
 *
 * `engineAccelMs2` therefore remains the low-speed traction limit (preserving
 * the well-liked rank/parking feel), while `enginePowerKw` sets how quickly the
 * van can keep accelerating at road speed. A 58 kW H100 naturally tops out
 * around 130-135 km/h after a long open-road run; the Quantum's 120 kW reaches
 * a higher ceiling. No arbitrary mid-range torque boost is used.
 *
 * Air density is folded into the 0.6 coefficient below:
 *   aero decel = 0.5 * rho * CdA / mass * v^2, with rho = 1.2 kg/m^3.
 */
const DRIVETRAIN_EFFICIENCY = 0.82;
const AIR_DENSITY_HALF = 0.6;
/**
 * Full-lock yaw rates. The old speed-damping reduced steer angle linearly with
 * speed, which still let yaw rate grow without bound once the kombi could pass
 * ~90 km/h. Capping yaw explicitly keeps the same low-speed steering feel but
 * makes a full-lock input behave the same at 40 and 130 km/h instead of
 * spinning the van. Standard mode remains slightly more direct than Assisted.
 */
const ASSISTED_MAX_YAW_RATE = 1.15;
const STANDARD_MAX_YAW_RATE = 1.35;

export function stepVehiclePhysics(
  state: DrivingPhysicsState,
  input: DrivingControlInput,
  ctx: PhysicsStepContext,
  dtRaw: number
): RoadSurfaceSample {
  const dt = Math.max(0.001, Math.min(FIXED_DT_MAX, dtRaw));
  const spec = KOMBI_HANDLING_SPECS[ctx.archetypeId];

  // Clear per-step deltas before accumulating
  state.distanceKmDelta = 0;
  state.fuelLitersBurnedDelta = 0;
  state.conditionDamageDelta = 0;
  state.potholeHitsDelta = 0;
  state.collisionImpactsDelta = 0;
  if (state.potholeCooldownSec > 0) {
    state.potholeCooldownSec = Math.max(0, state.potholeCooldownSec - dt);
  }

  const surface = sampleHarareRoadSurface(state.x, state.z, ctx.isRaining, state.headingRad);
  state.onRoad = surface.onRoad;
  state.roadName = surface.segment.name;
  state.osmHighway = surface.segment.osmHighway;
  state.oneway = surface.oneway;
  state.wrongWay = surface.wrongWay && state.speedKmh > 8;
  state.districtId = surface.districtId;
  state.speedLimitKmh = surface.speedLimitKmh;
  state.surfaceFriction = surface.surfaceFriction;

  // Payload weight & mechanical condition scaling
  const payloadRatio = spec.baseMassKg / (spec.baseMassKg + ctx.passengersOnBoard * 70);
  const conditionFactor = 0.62 + 0.38 * Math.max(0.1, Math.min(1, ctx.conditionPct / 100));
  const hasFuel = ctx.fuelLiters > 0.05;
  const canDrive = state.engineRunning && hasFuel && ctx.conditionPct > 4;

  // Forward (+Z local) and Right (-Z cross Y) unit vectors in Three.js Y-up
  const fx = Math.sin(state.headingRad);
  const fz = Math.cos(state.headingRad);
  const rx = -fz;
  const rz = fx;

  let vF = state.vx * fx + state.vz * fz;
  let vL = state.vx * rx + state.vz * rz;

  const maxF = (spec.maxForwardKmh / 3.6) * (0.78 + 0.22 * conditionFactor);
  const maxR = spec.maxReverseKmh / 3.6;
  const prevVF = vF;

  // Total moving mass includes passengers, so a full kombi is genuinely slower.
  const totalMassKg = spec.baseMassKg + Math.max(0, ctx.passengersOnBoard) * 70;
  // Wheel force is limited by traction at low speed and by engine power at road
  // speed. `Math.max(2, |vF|)` avoids a divide-by-zero spike while pulling away.
  const tractionAccel =
    spec.engineAccelMs2 * payloadRatio * conditionFactor * surface.surfaceFriction;
  // Power is a drivetrain limit, not a tyre-friction limit: rain reduces the
  // low-speed traction ceiling (above) but does not cut engine power at speed.
  const powerAccel =
    (spec.enginePowerKw * 1000 * DRIVETRAIN_EFFICIENCY) /
    (totalMassKg * Math.max(2, Math.abs(vF))) *
    conditionFactor;
  const driveAccel = Math.min(tractionAccel, powerAccel);

  const throttle = canDrive ? Math.max(0, Math.min(1, input.throttle)) : 0;
  const brake = Math.max(0, Math.min(1, input.brake));
  state.handbrakeEngaged = input.handbrake;
  state.braking = false;
  state.reversing = false;

  const assist = sanitizeDrivingAssistSettings(ctx.assist);
  const isAssisted = assist.assistMode === 'assisted';

  // Longitudinal acceleration, braking, and reverse (with clean stop-pause before reverse!)
  // A held brake must win over throttle while moving forward. This covers
  // overlapping pedal/key inputs without changing the neutral or reverse path.
  if (throttle > 0.02 && (brake <= 0.02 || vF < -0.4)) {
    state.reverseHoldSec = 0;
    if (vF < -0.4) {
      vF += spec.brakeDecelMs2 * surface.surfaceFriction * dt;
      state.braking = true;
    } else {
      vF += throttle * driveAccel * dt;
    }
  } else if (brake > 0.02) {
    if (vF > 0.35) {
      const brakeBoost = isAssisted ? 1.12 : 1.0;
      vF = Math.max(0, vF - brake * spec.brakeDecelMs2 * brakeBoost * conditionFactor * surface.surfaceFriction * dt);
      state.braking = true;
      state.reverseHoldSec = 0.28; // brief stop cushion before reverse engages
    } else if (throttle > 0.02) {
      // Conflicting forward and reverse commands settle at a stop instead of
      // silently selecting reverse while both controls remain held.
      vF = 0;
      state.braking = true;
      state.reverseHoldSec = 0;
    } else if (state.reverseHoldSec > 0) {
      vF = 0;
      state.braking = true;
      state.reverseHoldSec = Math.max(0, state.reverseHoldSec - dt);
    } else if (canDrive) {
      vF -= brake * spec.engineAccelMs2 * 0.55 * payloadRatio * surface.surfaceFriction * dt;
      state.reversing = true;
    }
  } else {
    state.reverseHoldSec = 0;
  }

  if (input.handbrake) {
    const hbDecel = spec.brakeDecelMs2 * 0.92 * surface.surfaceFriction * dt;
    if (Math.abs(vF) <= hbDecel) vF = 0;
    else vF -= Math.sign(vF) * hbDecel;
    state.braking = true;
  }

  // Constant rolling resistance (not proportional to speed) plus quadratic
  // aerodynamic drag. Shoulders and verges add a real resistance penalty.
  const rollingMultiplier = surface.onRoad
    ? (ctx.isRaining ? 1.12 : 1.0)
    : surface.onShoulder
      ? 2.6
      : 5.8;
  const rollingDrag = spec.rollingResistanceMs2 * rollingMultiplier;
  if (Math.abs(vF) <= rollingDrag * dt) {
    vF = 0;
  } else {
    vF -= Math.sign(vF) * rollingDrag * dt;
  }
  const airDragCoeff = (AIR_DENSITY_HALF * spec.dragAreaCdM2) / totalMassKg;
  vF -= vF * Math.abs(vF) * airDragCoeff * dt;
  vF = Math.max(-maxR, Math.min(maxF, vF));
  if (Math.abs(vF) < 0.04 && throttle < 0.02 && brake < 0.02) {
    vF = 0;
  }

  // Speed-sensitive steering smoothing & configurable sensitivity (preserves H100/H200/Quantum feel).
  // Low-speed lock stays close to baseline; above walking pace the yaw-rate cap
  // becomes the active limit so a full-lock input cannot spin the vehicle at speed.
  const speedRatio = Math.min(1, Math.abs(vF) / 26);
  const speedDamp = isAssisted ? 0.66 : 0.54;
  const lowSpeedMaxSteer = spec.maxSteerAngleRad * (1 - speedDamp * speedRatio);
  const maxYawRate = isAssisted ? ASSISTED_MAX_YAW_RATE : STANDARD_MAX_YAW_RATE;
  const yawLimitedSteer = Math.atan(
    (maxYawRate * spec.wheelbaseMeters) / Math.max(0.5, Math.abs(vF))
  );
  const dynamicMaxSteer = Math.min(lowSpeedMaxSteer, yawLimitedSteer);
  const scaledSteerInput = Math.max(-1, Math.min(1, input.steer * assist.steeringSensitivity));
  const targetSteer = scaledSteerInput * dynamicMaxSteer;
  const isReturningToCenter = Math.abs(scaledSteerInput) < 0.04;
  const steerRate = isReturningToCenter
    ? (isAssisted ? 13.5 : 10.5)
    : (isAssisted ? 7.2 : 9.2);
  const steerLerp = Math.min(1, steerRate * dt);
  state.steerAngleRad += (targetSteer - state.steerAngleRad) * steerLerp;

  // Bicycle kinematics angular yaw rate (reverses cleanly when backing up)
  if (Math.abs(vF) > 0.08) {
    const yawRate = (vF / spec.wheelbaseMeters) * Math.tan(state.steerAngleRad);
    state.headingRad += yawRate * dt;
  }

  // Gentle Assisted lane-holding stabilization when cruising straight with no steering input
  if (isAssisted && isReturningToCenter && surface.onRoad && vF > 3.5 && !input.handbrake) {
    const segHeadingFwd = Math.atan2(surface.tangent.x, surface.tangent.z);
    const segHeadingRev = segHeadingFwd + Math.PI;
    const diffFwd = Math.atan2(Math.sin(segHeadingFwd - state.headingRad), Math.cos(segHeadingFwd - state.headingRad));
    const diffRev = Math.atan2(Math.sin(segHeadingRev - state.headingRad), Math.cos(segHeadingRev - state.headingRad));
    const bestDiff =
      surface.oneway || Math.abs(diffFwd) <= Math.abs(diffRev) ? diffFwd : diffRev;
    if (Math.abs(bestDiff) < 0.34) {
      // Subtle alignment nudge (< 19 deg): keeps straight avenues relaxed without fighting turns
      const maxCorr = 0.72 * dt;
      state.headingRad += Math.max(-maxCorr, Math.min(maxCorr, bestDiff * 1.4 * dt));
    }
  }

  // MIT-adapted lateral tyre grip decay (higher cornering stability in Assisted
  // mode). Grip stays predictable at every road speed; speed-sensitive steering
  // already reduces the available steer angle, so no artificial high-speed tax.
  const gripAssistMul = isAssisted ? 1.24 : 1.0;
  const effectiveGrip =
    (input.handbrake ? spec.handbrakeGrip : spec.lateralGrip * gripAssistMul) *
    surface.surfaceFriction;
  vL *= Math.exp(-effectiveGrip * dt);

  // Reconstruct world velocity along new heading
  const nfx = Math.sin(state.headingRad);
  const nfz = Math.cos(state.headingRad);
  const nrx = -nfz;
  const nrz = nfx;
  state.vx = nfx * vF + nrx * vL;
  state.vz = nfz * vF + nrz * vL;

  // Integrate world position
  const nextX = state.x + state.vx * dt;
  const nextZ = state.z + state.vz * dt;
  const stepDist = Math.hypot(nextX - state.x, nextZ - state.z);
  state.x = nextX;
  state.z = nextZ;

  // Forgiving corridor boundary guardrail (slides smoothly along verge instead of bouncing backwards)
  const postSurface = sampleHarareRoadSurface(state.x, state.z, ctx.isRaining);
  const maxOffRoadDist = postSurface.segment.widthMeters * 0.5 + 24;
  if (postSurface.distanceFromCenter > maxOffRoadDist) {
    const dx = state.x - postSurface.pointOnCenterline.x;
    const dz = state.z - postSurface.pointOnCenterline.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / d;
    const nz = dz / d;
    state.x = postSurface.pointOnCenterline.x + nx * maxOffRoadDist;
    state.z = postSurface.pointOnCenterline.z + nz * maxOffRoadDist;
    const impactSpeed = Math.hypot(state.vx, state.vz);
    // Remove outward velocity component so kombi slides gently along verge rather than rebounding
    const outward = state.vx * nx + state.vz * nz;
    if (outward > 0) {
      state.vx = (state.vx - nx * outward) * 0.68;
      state.vz = (state.vz - nz * outward) * 0.68;
    }
    const damageThreshold = isAssisted ? 10.5 : 7.5;
    if (impactSpeed > damageThreshold) {
      state.conditionDamageDelta += Math.min(3.5, (impactSpeed - damageThreshold + 2) * 0.18);
      state.collisionImpactsDelta += 1;
      state.chassisBounceVel += 1.0;
    }
  }

  // Dynamic obstacle / civilian traffic vehicle collision check
  if (ctx.obstacles && ctx.obstacles.length > 0) {
    const myRadius = 1.65;
    for (const obs of ctx.obstacles) {
      const dx = state.x - obs.x;
      const dz = state.z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minSep = myRadius + obs.radius;
      if (dist < minSep && dist > 0.001) {
        const push = minSep - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        state.x += nx * push;
        state.z += nz * push;
        const relSpeed = Math.hypot(state.vx, state.vz);
        state.vx = state.vx * 0.3 + nx * Math.max(2.0, relSpeed * 0.35);
        state.vz = state.vz * 0.3 + nz * Math.max(2.0, relSpeed * 0.35);
        if (relSpeed > 3.2) {
          // KE-LIFE1: a high-speed kombi impact is materially more expensive than
          // a low-speed rank bump; the low-speed multiplier is unchanged.
          const severityMultiplier = relSpeed > 25 ? 0.62 : 0.42;
          const severityCap = relSpeed > 25 ? 18.0 : 8.0;
          state.conditionDamageDelta += Math.min(severityCap, relSpeed * severityMultiplier);
          state.collisionImpactsDelta += 1;
          state.chassisBounceVel += relSpeed > 25 ? 3.2 : 1.8;
        }
      }
    }
  }

  // Pothole suspension impact & real chassis wear
  if (state.potholeCooldownSec <= 0 && Math.abs(vF) > 4.5) {
    const pothole = checkPotholeHit(state.x, state.z);
    if (pothole) {
      state.lastPotholeId = pothole.id;
      state.potholeCooldownSec = 1.6;
      state.potholeHitsDelta += 1;
      const speedSeverity = Math.min(1.8, Math.abs(vF) / 14);
      state.chassisBounceVel += 1.85 * pothole.severity * speedSeverity;
      state.conditionDamageDelta += Number((0.45 * pothole.severity * speedSeverity).toFixed(2));
    }
  }

  // Suspension spring-damper pitch (nose dive on brake / squat on accel), roll (cornering), and bounce
  const longAccel = (vF - prevVF) / dt;
  const targetPitch = Math.max(-0.075, Math.min(0.075, -longAccel * 0.0055));
  const lateralG = (vF * Math.tan(state.steerAngleRad)) / spec.wheelbaseMeters;
  const targetRoll = Math.max(-0.085, Math.min(0.085, lateralG * 0.042));
  state.chassisPitchRad += (targetPitch - state.chassisPitchRad) * Math.min(1, 8.5 * dt);
  state.chassisRollRad += (targetRoll - state.chassisRollRad) * Math.min(1, 8.5 * dt);

  const springForce = -spec.suspensionStiffness * state.chassisBounceY - spec.suspensionDamping * state.chassisBounceVel;
  state.chassisBounceVel += springForce * dt;
  state.chassisBounceY += state.chassisBounceVel * dt;
  state.chassisBounceY = Math.max(-0.18, Math.min(0.22, state.chassisBounceY));

  // Kinematics telemetry & wheel spin
  state.forwardSpeedMs = vF;
  state.lateralSpeedMs = vL;
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.speedKmh = Number((state.speedMs * 3.6).toFixed(1));
  state.wheelSpinRad += (vF * dt) / spec.wheelRadiusMeters;
  state.reversing = vF < -0.25;

  // 5-speed automatic transmission & realistic diesel RPM curve
  if (!state.engineRunning || !hasFuel) {
    state.gear = 'N';
    state.rpm = Math.max(0, state.rpm - 1800 * dt);
  } else if (vF < -0.2) {
    state.gear = 'R';
    state.rpm = 950 + Math.min(2600, Math.abs(vF) * 260);
  } else if (state.speedKmh < 1.5 && throttle < 0.05) {
    state.gear = 'N';
    state.rpm = 820;
  } else {
    // Gear bands follow the realistic ceiling of each archetype; top gear is
    // still reachable at highway speed instead of being an unreachable 168 km/h.
    const thresholds = [20, 40, 65, 95, 140];
    let gearIdx = 0;
    for (let i = 0; i < thresholds.length; i += 1) {
      if (state.speedKmh <= thresholds[i]) {
        gearIdx = i;
        break;
      }
      gearIdx = i;
    }
    state.gear = (['1', '2', '3', '4', '5'] as const)[gearIdx];
    const bandLow = gearIdx === 0 ? 0 : thresholds[gearIdx - 1];
    const bandHigh = thresholds[gearIdx];
    const bandT = Math.max(0, Math.min(1, (state.speedKmh - bandLow) / Math.max(10, bandHigh - bandLow)));
    const targetRpm = 1100 + bandT * 2900 + throttle * 650;
    state.rpm += (targetRpm - state.rpm) * Math.min(1, 9 * dt);
  }

  // Odometer & real fuel burn — TRUE 1:1 REAL-WORLD METERS (KE-VD2: 1,000 world meters = 1.00 real km!)
  const businessKm = stepDist / 1000;
  state.distanceKmDelta = businessKm;
  if (state.engineRunning && hasFuel) {
    const idleBurn = 0.00045 * dt;
    const loadBurn = businessKm * spec.fuelLitersPerKm * (0.72 + 0.55 * throttle);
    state.fuelLitersBurnedDelta = idleBurn + loadBurn;
  }

  return surface;
}

/**
 * Safely snaps the kombi back onto the nearest Harare left-hand lane centerline (R recovery key).
 */
export function recoverVehicleToNearestRoad(state: DrivingPhysicsState): void {
  const s = sampleHarareRoadSurface(state.x, state.z, false);
  // Offset to the left of forward segment direction (Zimbabwean left-hand traffic; centered on narrow oneway)
  const leftX = s.tangent.z;
  const leftZ = -s.tangent.x;
  const laneOff = s.oneway ? 0 : Math.min(2.5, s.segment.widthMeters * 0.24);
  state.x = s.pointOnCenterline.x + leftX * laneOff;
  state.z = s.pointOnCenterline.z + leftZ * laneOff;
  state.headingRad = Math.atan2(s.tangent.x, s.tangent.z);
  state.wrongWay = false;
  state.vx = 0;
  state.vz = 0;
  state.speedMs = 0;
  state.speedKmh = 0;
  state.forwardSpeedMs = 0;
  state.lateralSpeedMs = 0;
  state.steerAngleRad = 0;
  state.chassisBounceY = 0;
  state.chassisBounceVel = 0;
}
