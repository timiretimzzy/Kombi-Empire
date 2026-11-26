import { roundCurrency } from '../economy/finance';
import type { Employee } from '../employees/types';
import { SeededRng, type SeededRngState } from '../simulation/prng';
import type { FleetVehicle } from '../vehicles/types';

export type ComplianceItemKey =
  | 'vid_cof'
  | 'zinara'
  | 'psv_insurance'
  | 'route_permit'
  | 'tyres'
  | 'brakes'
  | 'lights';

export type DriverComplianceItemKey = 'tscz_ddc' | 'medical' | 'psv_licence';

export type EnforcementActivityLevel = 'low' | 'normal' | 'blitz';

export type EncounterOutcome =
  | 'routine_pass'
  | 'warning'
  | 'spot_fine'
  | 'vehicle_restricted'
  | 'impounded'
  | 'driver_detained';

export interface ComplianceViolation {
  code: string;
  label: string;
  severity: 'minor' | 'major' | 'critical';
  target: 'vehicle' | 'driver';
  itemKey: ComplianceItemKey | DriverComplianceItemKey;
  estimatedFixCost: number;
}

export interface VehicleComplianceProfile {
  vehicleId: string;
  vidCofExpiryDay: number;
  zinaraExpiryDay: number;
  psvInsuranceExpiryDay: number;
  routePermitExpiryDay: number;
  tyresCondition: number; // 0..100
  brakesCondition: number; // 0..100
  lightsCondition: number; // 0..100
  restricted: boolean;
  restrictionReason: string | null;
  impounded: boolean;
  impoundReleaseFee: number;
  impoundReason: string | null;
  violationCount: number;
  lastInspectedDay: number | null;
}

export interface DriverComplianceProfile {
  employeeId: string;
  psvLicenceValid: boolean;
  ddcExpiryDay: number; // TSCZ Defensive Driving Certificate
  medicalExpiryDay: number;
  violationsCount: number;
  detained: boolean;
  detentionFine: number;
  detentionReason: string | null;
}

export interface EncounterChoice {
  id: string;
  label: string;
  cashCost: number;
  reputationDelta: number;
  fixesViolations?: boolean;
  clearsRestriction?: boolean;
  releasesImpound?: boolean;
  releasesDriver?: boolean;
  outcomeNote: string;
}

export interface RoadsideEncounterRecord {
  id: string;
  day: number;
  timeText: string;
  vehicleId: string;
  vehicleName: string;
  driverId: string | null;
  driverName: string;
  routeId: string;
  routeName: string;
  outcome: EncounterOutcome;
  violations: ComplianceViolation[];
  fineAmount: number;
  summary: string;
  resolved: boolean;
  resolutionNote: string | null;
  choices: EncounterChoice[];
}

export interface ComplianceSummaryForVehicle {
  vehicleId: string;
  score: number; // 0..100
  status: 'compliant' | 'due_soon' | 'non_compliant' | 'restricted' | 'impounded';
  violations: ComplianceViolation[];
  dueSoonLabels: string[];
  estimatedTripRiskPct: number;
  riskReasons: string[];
}

export interface ComplianceSystemState {
  rngState: SeededRngState;
  nextSeq: number;
  enforcementLevel: EnforcementActivityLevel;
  vehicles: Record<string, VehicleComplianceProfile>;
  drivers: Record<string, DriverComplianceProfile>;
  activeEncounter: RoadsideEncounterRecord | null;
  history: RoadsideEncounterRecord[];
  totalInspections: number;
  totalCleanPasses: number;
  totalFinesPaid: number;
  totalImpounds: number;
  totalDriverDetentions: number;
}

export const COMPLIANCE_COSTS: Record<ComplianceItemKey, { label: string; cost: number; validDays?: number }> = {
  vid_cof: { label: 'VID Certificate of Fitness', cost: 65, validDays: 30 },
  zinara: { label: 'ZINARA Licence Disc', cost: 45, validDays: 25 },
  psv_insurance: { label: 'PSV Passenger Liability Insurance', cost: 80, validDays: 30 },
  route_permit: { label: 'Route Authority & Rank Disk', cost: 50, validDays: 30 },
  tyres: { label: 'Replace Tyres & Alignment', cost: 75 },
  brakes: { label: 'Brake Pads & Suspension Service', cost: 60 },
  lights: { label: 'Headlights, Indicators & Electrics', cost: 35 },
};

export const DRIVER_COMPLIANCE_COSTS: Record<
  DriverComplianceItemKey,
  { label: string; cost: number; validDays?: number }
> = {
  tscz_ddc: { label: 'TSCZ Defensive Driving Cert (DDC)', cost: 55, validDays: 45 },
  medical: { label: 'PSV Medical Endorsement', cost: 30, validDays: 45 },
  psv_licence: { label: 'Class 1/2 PSV Licence Revalidation', cost: 85 },
};

export function createDefaultVehicleCompliance(
  vehicleId: string,
  currentDay: number = 1,
  staggerOffset: number = 0
): VehicleComplianceProfile {
  return {
    vehicleId,
    vidCofExpiryDay: currentDay + 18 + (staggerOffset % 10),
    zinaraExpiryDay: currentDay + 14 + (staggerOffset % 9),
    psvInsuranceExpiryDay: currentDay + 22 + (staggerOffset % 8),
    routePermitExpiryDay: currentDay + 20 + (staggerOffset % 10),
    tyresCondition: 90,
    brakesCondition: 92,
    lightsCondition: 95,
    restricted: false,
    restrictionReason: null,
    impounded: false,
    impoundReleaseFee: 0,
    impoundReason: null,
    violationCount: 0,
    lastInspectedDay: null,
  };
}

export function createDefaultDriverCompliance(
  employeeId: string,
  currentDay: number = 1,
  staggerOffset: number = 0
): DriverComplianceProfile {
  return {
    employeeId,
    psvLicenceValid: true,
    ddcExpiryDay: currentDay + 25 + (staggerOffset % 14),
    medicalExpiryDay: currentDay + 28 + (staggerOffset % 12),
    violationsCount: 0,
    detained: false,
    detentionFine: 0,
    detentionReason: null,
  };
}

export function createInitialComplianceState(
  fleet: readonly FleetVehicle[],
  employees: readonly Employee[],
  seed: number = 20262222
): ComplianceSystemState {
  const rng = new SeededRng(seed);
  const vehicles: Record<string, VehicleComplianceProfile> = {};
  fleet.forEach((v, idx) => {
    vehicles[v.id] = createDefaultVehicleCompliance(v.id, 1, idx * 3);
  });
  const drivers: Record<string, DriverComplianceProfile> = {};
  employees
    .filter((e) => e.role === 'driver')
    .forEach((d, idx) => {
      drivers[d.id] = createDefaultDriverCompliance(d.id, 1, idx * 4);
    });

  return {
    rngState: rng.getState(),
    nextSeq: 1,
    enforcementLevel: 'normal',
    vehicles,
    drivers,
    activeEncounter: null,
    history: [],
    totalInspections: 0,
    totalCleanPasses: 0,
    totalFinesPaid: 0,
    totalImpounds: 0,
    totalDriverDetentions: 0,
  };
}

export function cloneComplianceState(state: ComplianceSystemState): ComplianceSystemState {
  const vehicles: Record<string, VehicleComplianceProfile> = {};
  for (const [k, v] of Object.entries(state.vehicles)) {
    vehicles[k] = { ...v };
  }
  const drivers: Record<string, DriverComplianceProfile> = {};
  for (const [k, d] of Object.entries(state.drivers)) {
    drivers[k] = { ...d };
  }
  const cloneRec = (r: RoadsideEncounterRecord): RoadsideEncounterRecord => ({
    ...r,
    violations: r.violations.map((v) => ({ ...v })),
    choices: r.choices.map((c) => ({ ...c })),
  });
  return {
    rngState: { ...state.rngState },
    nextSeq: state.nextSeq,
    enforcementLevel: state.enforcementLevel,
    vehicles,
    drivers,
    activeEncounter: state.activeEncounter ? cloneRec(state.activeEncounter) : null,
    history: state.history.map(cloneRec),
    totalInspections: state.totalInspections,
    totalCleanPasses: state.totalCleanPasses,
    totalFinesPaid: state.totalFinesPaid,
    totalImpounds: state.totalImpounds,
    totalDriverDetentions: state.totalDriverDetentions,
  };
}

export function ensureVehicleComplianceProfile(
  state: ComplianceSystemState,
  vehicleId: string,
  currentDay: number
): VehicleComplianceProfile {
  let prof = state.vehicles[vehicleId];
  if (!prof) {
    prof = createDefaultVehicleCompliance(vehicleId, currentDay, Object.keys(state.vehicles).length * 2);
    state.vehicles[vehicleId] = prof;
  }
  return prof;
}

export function ensureDriverComplianceProfile(
  state: ComplianceSystemState,
  employeeId: string,
  currentDay: number
): DriverComplianceProfile {
  let prof = state.drivers[employeeId];
  if (!prof) {
    prof = createDefaultDriverCompliance(employeeId, currentDay, Object.keys(state.drivers).length * 3);
    state.drivers[employeeId] = prof;
  }
  return prof;
}

export function applyTripComplianceWear(
  state: ComplianceSystemState,
  vehicleId: string,
  currentDay: number,
  roadHazardMultiplier: number = 1.0,
  vehicleConditionPct: number = 90
): void {
  const prof = ensureVehicleComplianceProfile(state, vehicleId, currentDay);
  const mult = Math.max(0.6, Math.min(2.4, roadHazardMultiplier));
  const condFactor = vehicleConditionPct < 50 ? 1.35 : 1.0;
  prof.tyresCondition = roundCurrency(Math.max(0, prof.tyresCondition - 0.38 * mult * condFactor));
  prof.brakesCondition = roundCurrency(Math.max(0, prof.brakesCondition - 0.30 * mult * condFactor));
  prof.lightsCondition = roundCurrency(Math.max(0, prof.lightsCondition - 0.14 * condFactor));
}

export function inspectComplianceViolations(params: {
  vehicleProfile: VehicleComplianceProfile;
  driverProfile?: DriverComplianceProfile | null;
  driver?: Employee | null;
  currentDay: number;
  vehicleConditionPct?: number;
}): { violations: ComplianceViolation[]; dueSoonLabels: string[] } {
  const { vehicleProfile: vp, driverProfile: dp, driver, currentDay, vehicleConditionPct = 100 } = params;
  const violations: ComplianceViolation[] = [];
  const dueSoonLabels: string[] = [];

  const checkDoc = (
    key: 'vid_cof' | 'zinara' | 'psv_insurance' | 'route_permit',
    expiryDay: number,
    severity: 'minor' | 'major' | 'critical'
  ) => {
    const spec = COMPLIANCE_COSTS[key];
    if (currentDay > expiryDay) {
      violations.push({
        code: `expired_${key}`,
        label: `Expired ${spec.label} (Day ${expiryDay})`,
        severity,
        target: 'vehicle',
        itemKey: key,
        estimatedFixCost: spec.cost,
      });
    } else if (expiryDay - currentDay <= 4) {
      dueSoonLabels.push(`${spec.label} expires in ${expiryDay - currentDay}d`);
    }
  };

  checkDoc('vid_cof', vp.vidCofExpiryDay, 'critical');
  checkDoc('psv_insurance', vp.psvInsuranceExpiryDay, 'critical');
  checkDoc('zinara', vp.zinaraExpiryDay, 'major');
  checkDoc('route_permit', vp.routePermitExpiryDay, 'major');

  if (vp.tyresCondition < 30) {
    violations.push({
      code: 'bald_tyres',
      label: `Bald tyres (${Math.round(vp.tyresCondition)}% tread)`,
      severity: vp.tyresCondition < 16 ? 'critical' : 'major',
      target: 'vehicle',
      itemKey: 'tyres',
      estimatedFixCost: COMPLIANCE_COSTS.tyres.cost,
    });
  } else if (vp.tyresCondition < 45) {
    dueSoonLabels.push(`Tyres wearing thin (${Math.round(vp.tyresCondition)}%)`);
  }

  if (vp.brakesCondition < 30) {
    violations.push({
      code: 'faulty_brakes',
      label: `Defective brakes (${Math.round(vp.brakesCondition)}%)`,
      severity: 'critical',
      target: 'vehicle',
      itemKey: 'brakes',
      estimatedFixCost: COMPLIANCE_COSTS.brakes.cost,
    });
  } else if (vp.brakesCondition < 45) {
    dueSoonLabels.push(`Brakes need service (${Math.round(vp.brakesCondition)}%)`);
  }

  if (vp.lightsCondition < 35) {
    violations.push({
      code: 'faulty_lights',
      label: `Faulty lights/indicators (${Math.round(vp.lightsCondition)}%)`,
      severity: 'minor',
      target: 'vehicle',
      itemKey: 'lights',
      estimatedFixCost: COMPLIANCE_COSTS.lights.cost,
    });
  }

  if (vehicleConditionPct < 30) {
    violations.push({
      code: 'unroadworthy_body',
      label: `Visible roadworthiness defect (${Math.round(vehicleConditionPct)}% condition)`,
      severity: 'major',
      target: 'vehicle',
      itemKey: 'vid_cof',
      estimatedFixCost: 65,
    });
  }

  if (dp) {
    if (!dp.psvLicenceValid) {
      violations.push({
        code: 'invalid_psv_licence',
        label: 'Driver lacks valid Class 1/2 PSV licence',
        severity: 'critical',
        target: 'driver',
        itemKey: 'psv_licence',
        estimatedFixCost: DRIVER_COMPLIANCE_COSTS.psv_licence.cost,
      });
    }
    if (currentDay > dp.ddcExpiryDay) {
      violations.push({
        code: 'expired_tscz_ddc',
        label: `Expired TSCZ Defensive Driving Cert (Day ${dp.ddcExpiryDay})`,
        severity: 'major',
        target: 'driver',
        itemKey: 'tscz_ddc',
        estimatedFixCost: DRIVER_COMPLIANCE_COSTS.tscz_ddc.cost,
      });
    } else if (dp.ddcExpiryDay - currentDay <= 4) {
      dueSoonLabels.push(`Driver TSCZ DDC expires in ${dp.ddcExpiryDay - currentDay}d`);
    }
    if (currentDay > dp.medicalExpiryDay) {
      violations.push({
        code: 'expired_medical',
        label: `Expired PSV medical endorsement (Day ${dp.medicalExpiryDay})`,
        severity: 'minor',
        target: 'driver',
        itemKey: 'medical',
        estimatedFixCost: DRIVER_COMPLIANCE_COSTS.medical.cost,
      });
    }
  }

  if (driver) {
    const reckless = driver.traits.includes('reckless') || driver.personality === 'reckless';
    if (reckless && driver.fatigue >= 78) {
      violations.push({
        code: 'reckless_fatigued_driving',
        label: `${driver.fullName} flagged for reckless fatigued driving`,
        severity: 'major',
        target: 'driver',
        itemKey: 'tscz_ddc',
        estimatedFixCost: DRIVER_COMPLIANCE_COSTS.tscz_ddc.cost,
      });
    }
  }

  return { violations, dueSoonLabels };
}

/**
 * Calibrated encounter probability around ~1-in-20 to 1-in-50 trips (2%..5% baseline),
 * transparently influenced by corridor, time of day, enforcement blitz, prior violations,
 * and HCOA safety audit certification.
 */
export function computeEncounterRisk(params: {
  routeId: string;
  timePeriod: string;
  enforcementLevel: EnforcementActivityLevel;
  vehicleProfile: VehicleComplianceProfile;
  driverProfile?: DriverComplianceProfile | null;
  violationsCount: number;
  safetyAuditActive?: boolean;
}): { probability: number; riskReasons: string[] } {
  const {
    routeId,
    timePeriod,
    enforcementLevel,
    vehicleProfile,
    driverProfile,
    violationsCount,
    safetyAuditActive = false,
  } = params;

  let prob = 0.032; // ~1-in-31 baseline rides
  const riskReasons: string[] = ['Harare baseline ZRP/VID roadblock check (~3.2%/trip)'];

  if (routeId === 'mbare-cbd' || routeId === 'chitungwiza-cbd' || routeId === 'highfield-cbd') {
    prob += 0.01;
    riskReasons.push('High-density arterial checkpoint corridor (+1.0%)');
  } else if (routeId === 'avondale-cbd' || routeId === 'borrowdale-cbd') {
    prob -= 0.006;
  }

  if (timePeriod === 'morning_peak' || timePeriod === 'evening_peak') {
    prob += 0.008;
    riskReasons.push('Peak-hour traffic enforcement presence (+0.8%)');
  } else if (timePeriod === 'night') {
    prob -= 0.008;
  }

  if (enforcementLevel === 'blitz') {
    prob += 0.028;
    riskReasons.push('Active Harare Joint ZRP/Municipal Compliance Blitz (+2.8%)');
  } else if (enforcementLevel === 'low') {
    prob -= 0.01;
  }

  const priorViolations =
    vehicleProfile.violationCount + (driverProfile?.violationsCount ?? 0);
  if (priorViolations > 0) {
    const add = Math.min(0.06, priorViolations * 0.012);
    prob += add;
    riskReasons.push(`Prior violation record (${priorViolations}x, +${(add * 100).toFixed(1)}%)`);
  }

  if (violationsCount > 0) {
    const visibleBoost = Math.min(0.075, violationsCount * 0.022);
    prob += visibleBoost;
    riskReasons.push(`Visible compliance gaps (${violationsCount} issue(s), +${(visibleBoost * 100).toFixed(1)}%)`);
  }

  if (safetyAuditActive) {
    prob *= 0.65;
    riskReasons.push('HCOA Municipal Safety Audit Certificate (-35% stops)');
  }

  return {
    probability: Number(Math.max(0.012, Math.min(0.24, prob)).toFixed(4)),
    riskReasons,
  };
}

export function summarizeVehicleCompliance(params: {
  state: ComplianceSystemState;
  vehicle: FleetVehicle;
  driver?: Employee | null;
  currentDay: number;
  timePeriod: string;
  safetyAuditActive?: boolean;
}): ComplianceSummaryForVehicle {
  const vp = ensureVehicleComplianceProfile(params.state, params.vehicle.id, params.currentDay);
  const dp = params.driver
    ? ensureDriverComplianceProfile(params.state, params.driver.id, params.currentDay)
    : null;
  const { violations, dueSoonLabels } = inspectComplianceViolations({
    vehicleProfile: vp,
    driverProfile: dp,
    driver: params.driver,
    currentDay: params.currentDay,
    vehicleConditionPct: params.vehicle.condition,
  });

  const risk = computeEncounterRisk({
    routeId: params.vehicle.assignedRouteId,
    timePeriod: params.timePeriod,
    enforcementLevel: params.state.enforcementLevel,
    vehicleProfile: vp,
    driverProfile: dp,
    violationsCount: violations.length,
    safetyAuditActive: params.safetyAuditActive,
  });

  let score = 100;
  for (const v of violations) {
    score -= v.severity === 'critical' ? 30 : v.severity === 'major' ? 18 : 10;
  }
  score -= dueSoonLabels.length * 4;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const status: ComplianceSummaryForVehicle['status'] = vp.impounded
    ? 'impounded'
    : vp.restricted
      ? 'restricted'
      : violations.length > 0
        ? 'non_compliant'
        : dueSoonLabels.length > 0
          ? 'due_soon'
          : 'compliant';

  return {
    vehicleId: params.vehicle.id,
    score,
    status,
    violations,
    dueSoonLabels,
    estimatedTripRiskPct: Number((risk.probability * 100).toFixed(1)),
    riskReasons: risk.riskReasons,
  };
}

/**
 * Evaluates whether a roadside inspection occurs on a trip and derives strictly
 * merit-based consequences from ACTUAL violations.
 * Guaranteed invariant: 0 violations => 'routine_pass' with zero fine, zero impound, zero arrest.
 */
export function evaluateRoadsideEncounterForTrip(params: {
  state: ComplianceSystemState;
  vehicle: FleetVehicle;
  driver: Employee | null;
  routeName: string;
  currentDay: number;
  timeText: string;
  timePeriod: string;
  safetyAuditActive?: boolean;
  forceEncounter?: boolean;
}): RoadsideEncounterRecord | null {
  const {
    state,
    vehicle,
    driver,
    routeName,
    currentDay,
    timeText,
    timePeriod,
    safetyAuditActive = false,
    forceEncounter = false,
  } = params;

  const vp = ensureVehicleComplianceProfile(state, vehicle.id, currentDay);
  const dp = driver ? ensureDriverComplianceProfile(state, driver.id, currentDay) : null;

  if (vp.impounded || dp?.detained) return null;

  const { violations } = inspectComplianceViolations({
    vehicleProfile: vp,
    driverProfile: dp,
    driver,
    currentDay,
    vehicleConditionPct: vehicle.condition,
  });

  const risk = computeEncounterRisk({
    routeId: vehicle.assignedRouteId,
    timePeriod,
    enforcementLevel: state.enforcementLevel,
    vehicleProfile: vp,
    driverProfile: dp,
    violationsCount: violations.length,
    safetyAuditActive,
  });

  const rng = new SeededRng(state.rngState);
  const triggered = forceEncounter || rng.nextFloat() < risk.probability;
  state.rngState = rng.getState();

  if (!triggered) return null;

  vp.lastInspectedDay = currentDay;
  state.totalInspections += 1;

  const id = `enc-${state.nextSeq++}`;
  const driverName = driver?.fullName ?? 'Unassigned Driver';

  // ZERO-ARBITRARY-PUNISHMENT INVARIANT: Compliant kombi & driver ALWAYS pass cleanly!
  if (violations.length === 0) {
    state.totalCleanPasses += 1;
    const passRec: RoadsideEncounterRecord = {
      id,
      day: currentDay,
      timeText,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      driverId: driver?.id ?? null,
      driverName,
      routeId: vehicle.assignedRouteId,
      routeName,
      outcome: 'routine_pass',
      violations: [],
      fineAmount: 0,
      summary: `ZRP & VID checkpoint on ${routeName}: ${vehicle.name} and ${driverName} passed full inspection cleanly.`,
      resolved: true,
      resolutionNote: 'Papers, tyres, brakes & PSV credentials in order (+0.5 Rep).',
      choices: [],
    };
    state.history.unshift(passRec);
    if (state.history.length > 25) state.history.length = 25;
    return passRec;
  }

  // Classify violations strictly by real severity
  const criticalCount = violations.filter((v) => v.severity === 'critical').length;
  const driverCritical = violations.some(
    (v) => v.target === 'driver' && (v.severity === 'critical' || v.severity === 'major')
  );
  const totalFixCost = violations.reduce((sum, v) => sum + v.estimatedFixCost, 0);

  let outcome: EncounterOutcome = 'spot_fine';
  let fineAmount = 45;
  let summary = '';
  const choices: EncounterChoice[] = [];

  if (driverCritical && dp && (criticalCount >= 1 || violations.length >= 2)) {
    outcome = 'driver_detained';
    fineAmount = roundCurrency(110 + violations.length * 35);
    dp.detained = true;
    dp.detentionFine = fineAmount;
    dp.detentionReason = violations.map((v) => v.label).join('; ');
    dp.violationsCount += 1;
    vp.violationCount += 1;
    state.totalDriverDetentions += 1;
    summary = `${driverName} was detained at a ${routeName} roadblock due to ${violations.map((v) => v.label).join(' & ')}. Pay fine & arrange release to return driver to duty.`;
    choices.push(
      {
        id: 'pay_bail_and_fix',
        label: `Pay Fine & Rectify All Issues ($${Math.round(fineAmount + totalFixCost)})`,
        cashCost: roundCurrency(fineAmount + totalFixCost),
        reputationDelta: -0.5,
        fixesViolations: true,
        releasesDriver: true,
        outcomeNote: 'Fine paid, driver released, and all compliance defects rectified.',
      },
      {
        id: 'pay_bail_only',
        label: `Pay Release Fine Only ($${Math.round(fineAmount)} · Defects Remain)`,
        cashCost: fineAmount,
        reputationDelta: -1.5,
        releasesDriver: true,
        outcomeNote: 'Driver released back to depot; remember to renew credentials before next roadblock.',
      }
    );
  } else if (criticalCount >= 2 || violations.length >= 3 || vp.restricted) {
    outcome = 'impounded';
    fineAmount = roundCurrency(160 + violations.length * 40);
    vp.impounded = true;
    vp.impoundReleaseFee = fineAmount;
    vp.impoundReason = violations.map((v) => v.label).join('; ');
    vp.violationCount += 1;
    state.totalImpounds += 1;
    summary = `${vehicle.name} was impounded at the Harare VID yard on ${routeName} (${violations.length} violations: ${violations.map((v) => v.label).join(', ')}).`;
    choices.push(
      {
        id: 'release_and_comply',
        label: `Pay Yard Release + Full Compliance Fix ($${Math.round(fineAmount + totalFixCost)})`,
        cashCost: roundCurrency(fineAmount + totalFixCost),
        reputationDelta: -1,
        fixesViolations: true,
        releasesImpound: true,
        clearsRestriction: true,
        outcomeNote: `${vehicle.name} cleared from VID yard fully compliant and ready for service.`,
      },
      {
        id: 'release_yard_only',
        label: `Pay Yard Release Only ($${Math.round(fineAmount)} · Kept Off Road Until Fixed)`,
        cashCost: fineAmount,
        reputationDelta: -2,
        releasesImpound: true,
        outcomeNote: `${vehicle.name} towed back to depot; still restricted until defects are repaired.`,
      }
    );
  } else if (criticalCount === 1 || violations.length === 2) {
    outcome = 'vehicle_restricted';
    fineAmount = roundCurrency(75 + violations.length * 25);
    vp.restricted = true;
    vp.restrictionReason = violations.map((v) => v.label).join('; ');
    vp.violationCount += 1;
    summary = `VID issued a Temporary Off-Road Defect Notice & $${fineAmount} fine to ${vehicle.name} on ${routeName}: ${violations.map((v) => v.label).join(', ')}.`;
    choices.push(
      {
        id: 'pay_fine_and_fix',
        label: `Pay Fine & Rectify Immediately ($${Math.round(fineAmount + totalFixCost)})`,
        cashCost: roundCurrency(fineAmount + totalFixCost),
        reputationDelta: 0,
        fixesViolations: true,
        clearsRestriction: true,
        outcomeNote: 'Fine settled and VID defect notice cleared — kombi returned to legal service.',
      },
      {
        id: 'pay_fine_only',
        label: `Pay Fine Only ($${Math.round(fineAmount)} · Keep Vehicle Parked)`,
        cashCost: fineAmount,
        reputationDelta: -1,
        outcomeNote: 'Fine paid; kombi remains parked until defects are serviced.',
      }
    );
  } else if (violations.length === 1 && violations[0].severity === 'minor' && vp.violationCount === 0) {
    outcome = 'warning';
    fineAmount = 0;
    vp.violationCount += 1;
    summary = `Traffic officer issued a formal Compliance Warning to ${vehicle.name} on ${routeName}: ${violations[0].label}. Fix promptly to avoid fines.`;
    choices.push(
      {
        id: 'fix_immediately',
        label: `Rectify Immediately ($${violations[0].estimatedFixCost})`,
        cashCost: violations[0].estimatedFixCost,
        reputationDelta: 0.5,
        fixesViolations: true,
        outcomeNote: 'Addressed minor defect immediately after warning.',
      },
      {
        id: 'acknowledge_warning',
        label: 'Acknowledge Warning (Dispatch At Your Own Risk)',
        cashCost: 0,
        reputationDelta: -0.5,
        outcomeNote: 'Warning logged; next roadblock will trigger a spot fine if unfixed.',
      }
    );
  } else {
    outcome = 'spot_fine';
    fineAmount = roundCurrency(55 + (violations[0].severity === 'major' ? 25 : 0));
    vp.violationCount += 1;
    summary = `Spot fine of US$${fineAmount} issued to ${vehicle.name} on ${routeName} for ${violations[0].label}.`;
    choices.push(
      {
        id: 'pay_fine_and_fix',
        label: `Pay Spot Fine & Fix Now ($${Math.round(fineAmount + totalFixCost)})`,
        cashCost: roundCurrency(fineAmount + totalFixCost),
        reputationDelta: 0,
        fixesViolations: true,
        outcomeNote: 'Spot fine settled and compliance restored.',
      },
      {
        id: 'pay_fine_only',
        label: `Pay Spot Fine Only ($${Math.round(fineAmount)})`,
        cashCost: fineAmount,
        reputationDelta: -1,
        outcomeNote: 'Spot fine paid; underlying compliance issue still pending.',
      }
    );
  }

  const record: RoadsideEncounterRecord = {
    id,
    day: currentDay,
    timeText,
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    driverId: driver?.id ?? null,
    driverName,
    routeId: vehicle.assignedRouteId,
    routeName,
    outcome,
    violations,
    fineAmount,
    summary,
    resolved: false,
    resolutionNote: null,
    choices,
  };

  // Only set activeEncounter if none is currently awaiting decision (otherwise log directly)
  if (!state.activeEncounter || state.activeEncounter.resolved) {
    state.activeEncounter = record;
  }
  state.history.unshift(record);
  if (state.history.length > 25) state.history.length = 25;
  return record;
}

export function applyVehicleItemRenewal(
  vp: VehicleComplianceProfile,
  item: ComplianceItemKey,
  currentDay: number
): void {
  switch (item) {
    case 'vid_cof':
      vp.vidCofExpiryDay = Math.max(vp.vidCofExpiryDay, currentDay) + 30;
      break;
    case 'zinara':
      vp.zinaraExpiryDay = Math.max(vp.zinaraExpiryDay, currentDay) + 25;
      break;
    case 'psv_insurance':
      vp.psvInsuranceExpiryDay = Math.max(vp.psvInsuranceExpiryDay, currentDay) + 30;
      break;
    case 'route_permit':
      vp.routePermitExpiryDay = Math.max(vp.routePermitExpiryDay, currentDay) + 30;
      break;
    case 'tyres':
      vp.tyresCondition = 100;
      break;
    case 'brakes':
      vp.brakesCondition = 100;
      break;
    case 'lights':
      vp.lightsCondition = 100;
      break;
  }
  // Automatically lift restriction once all vehicle items are compliant
  if (
    vp.restricted &&
    currentDay <= vp.vidCofExpiryDay &&
    currentDay <= vp.zinaraExpiryDay &&
    currentDay <= vp.psvInsuranceExpiryDay &&
    currentDay <= vp.routePermitExpiryDay &&
    vp.tyresCondition >= 40 &&
    vp.brakesCondition >= 40 &&
    vp.lightsCondition >= 40
  ) {
    vp.restricted = false;
    vp.restrictionReason = null;
  }
}

export function applyDriverItemRenewal(
  dp: DriverComplianceProfile,
  item: DriverComplianceItemKey,
  currentDay: number
): void {
  switch (item) {
    case 'psv_licence':
      dp.psvLicenceValid = true;
      break;
    case 'tscz_ddc':
      dp.ddcExpiryDay = Math.max(dp.ddcExpiryDay, currentDay) + 45;
      break;
    case 'medical':
      dp.medicalExpiryDay = Math.max(dp.medicalExpiryDay, currentDay) + 45;
      break;
  }
}

export function rollDailyEnforcementLevel(state: ComplianceSystemState, currentDay: number): EnforcementActivityLevel {
  const rng = new SeededRng(state.rngState);
  const r = rng.nextFloat();
  state.rngState = rng.getState();
  // Occasional Harare compliance blitzes (~18% of days), mostly normal (~64%), quiet (~18%)
  const level: EnforcementActivityLevel =
    currentDay <= 2 ? 'normal' : r < 0.18 ? 'blitz' : r < 0.82 ? 'normal' : 'low';
  state.enforcementLevel = level;
  return level;
}
