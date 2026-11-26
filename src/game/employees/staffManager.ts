import { roundCurrency } from '../economy/finance';
import { SeededRng } from '../simulation/prng';
import type { TimePeriod } from '../simulation/types';
import type { FleetVehicle } from '../vehicles/types';
import type {
  Employee,
  EmployeeAttributes,
  EmployeePersonality,
  EmployeeRole,
  EmployeeTrait,
  ShiftPattern,
  StaffCandidate,
  StaffIncident,
  StaffSystemState,
  VehicleCrewEffects,
} from './types';

export interface StaffActionResult<T = undefined> {
  ok: boolean;
  cost: number;
  message: string;
  error?: string;
  data?: T;
}

export const STAFF_CONFIG = {
  candidatePoolSize: 5,
  candidateRefreshCost: 40,
  normalShiftHoursThreshold: 8.5,
  overtimeHourlyRateRatio: 0.14, // 14% of dailyWage per overtime hour
  fatigueGainPerWorkHour: 4.4,
  overtimeFatigueGainPerWorkHour: 7.2,
  fatigueRecoveryPerRestHour: 11.5,
  fatigueWarningThreshold: 76,
  severeFatigueThreshold: 90,
  maxOpenIncidents: 3,
} as const;

export const SHIFT_WINDOWS: Record<
  ShiftPattern,
  { label: string; startMinute: number; endMinute: number; wrapsMidnight: boolean }
> = {
  morning: {
    label: 'Morning (05:00–13:30)',
    startMinute: 5 * 60,
    endMinute: 13 * 60 + 30,
    wrapsMidnight: false,
  },
  afternoon: {
    label: 'Afternoon (12:30–21:00)',
    startMinute: 12 * 60 + 30,
    endMinute: 21 * 60,
    wrapsMidnight: false,
  },
  full_day: {
    label: 'Full Day (05:30–19:30)',
    startMinute: 5 * 60 + 30,
    endMinute: 19 * 60 + 30,
    wrapsMidnight: false,
  },
  night: {
    label: 'Night (18:00–05:30)',
    startMinute: 18 * 60,
    endMinute: 5 * 60 + 30,
    wrapsMidnight: true,
  },
};

export const TRAIT_LABELS: Record<EmployeeTrait, string> = {
  veteran: 'Veteran',
  hustler: 'Hustler',
  careful_driver: 'Careful Driver',
  reckless: 'Reckless',
  punctual: 'Punctual',
  lazy: 'Lazy',
  mechanic_ace: 'Mechanic Ace',
  passenger_favorite: 'Passenger Fav',
  fuel_efficient: 'Fuel Efficient',
  unreliable: 'Unreliable',
  night_owl: 'Night Owl',
  peak_performer: 'Peak Performer',
};

const ZIM_FIRST_NAMES = [
  'Tinashe',
  'Kudzai',
  'Simbarashe',
  'Chipo',
  'Tapiwa',
  'Tariro',
  'Munyaradzi',
  'Rutendo',
  'Tafadzwa',
  'Vimbai',
  'Nkosilathi',
  'Sikhulile',
  'Takudzwa',
  'Chiedza',
  'Munashe',
  'Anesu',
];

const ZIM_SURNAMES = [
  'Chikomo',
  'Mupfumi',
  'Dube',
  'Ncube',
  'Mutasa',
  'Zvinavashe',
  'Mhlanga',
  'Marowa',
  'Chiweshe',
  'Mawere',
  'Gumbo',
  'Chidzonga',
  'Nyathi',
  'Mashingaidze',
  'Khumalo',
  'Banda',
];

export function isMinuteWithinShift(shift: ShiftPattern, minuteOfDay: number): boolean {
  const win = SHIFT_WINDOWS[shift];
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  if (!win.wrapsMidnight) {
    return m >= win.startMinute && m < win.endMinute;
  }
  return m >= win.startMinute || m < win.endMinute;
}

export function createInitialStaffSystemState(
  seed: number = 20260404,
  companyReputation: number = 64
): StaffSystemState {
  const rng = new SeededRng(seed);
  const state: StaffSystemState = {
    rngState: rng.getState(),
    nextEmployeeSeq: 10,
    nextCandidateSeq: 1,
    nextIncidentSeq: 1,
    candidates: [],
    incidents: [],
    lastCandidateRefreshDay: 1,
    overtimePayAccruedToday: 0,
    unpaidWageLiability: 0,
    lastDailyPayrollTotal: 146,
  };
  refreshCandidatePool(state, 1, companyReputation);
  return state;
}

export function cloneStaffSystemState(state: StaffSystemState): StaffSystemState {
  return {
    rngState: { ...state.rngState },
    nextEmployeeSeq: state.nextEmployeeSeq,
    nextCandidateSeq: state.nextCandidateSeq,
    nextIncidentSeq: state.nextIncidentSeq,
    candidates: state.candidates.map((c) => ({
      ...c,
      traits: [...c.traits],
      attributes: { ...c.attributes },
    })),
    incidents: state.incidents.map((inc) => ({
      ...inc,
      options: inc.options.map((o) => ({ ...o })),
    })),
    lastCandidateRefreshDay: state.lastCandidateRefreshDay,
    overtimePayAccruedToday: state.overtimePayAccruedToday,
    unpaidWageLiability: state.unpaidWageLiability,
    lastDailyPayrollTotal: state.lastDailyPayrollTotal,
  };
}

export function refreshCandidatePool(
  state: StaffSystemState,
  currentDay: number,
  companyReputation: number
): StaffCandidate[] {
  const rng = new SeededRng(state.rngState);
  const repBonus = Math.round(((Math.max(0, Math.min(100, companyReputation)) - 50) / 50) * 10);

  // Deterministic balanced mix: 2 drivers, 2 conductors, 1 depot mechanic
  const rolePlan: EmployeeRole[] = ['driver', 'driver', 'conductor', 'conductor', 'mechanic'];
  const pool: StaffCandidate[] = [];

  for (const role of rolePlan) {
    const first = ZIM_FIRST_NAMES[rng.nextInt(0, ZIM_FIRST_NAMES.length - 1)];
    const last = ZIM_SURNAMES[rng.nextInt(0, ZIM_SURNAMES.length - 1)];
    const tierRoll = rng.nextFloat();
    const isExperienced = tierRoll > 0.52;
    const isBudgetRisky = tierRoll < 0.24;

    const baseAttr = isExperienced ? 72 + repBonus : isBudgetRisky ? 48 : 60 + Math.floor(repBonus * 0.5);
    const clampAttr = (n: number) => Math.max(20, Math.min(96, Math.round(n)));

    const attributes: EmployeeAttributes = {
      experience: clampAttr(baseAttr + rng.nextInt(-10, 12)),
      reliability: clampAttr(baseAttr + rng.nextInt(-12, 14)),
      drivingSkill:
        role === 'driver'
          ? clampAttr(baseAttr + rng.nextInt(-8, 15))
          : role === 'mechanic'
            ? clampAttr(50 + rng.nextInt(-10, 15))
            : clampAttr(18 + rng.nextInt(0, 15)),
      discipline: clampAttr(baseAttr + rng.nextInt(-14, 14)),
      customerService:
        role === 'conductor'
          ? clampAttr(baseAttr + rng.nextInt(-6, 16))
          : clampAttr(baseAttr - 6 + rng.nextInt(-10, 12)),
      loyalty: clampAttr(62 + rng.nextInt(-15, 22)),
    };

    const traits: EmployeeTrait[] = [];
    let personality: EmployeePersonality = 'newcomer';

    if (role === 'driver') {
      if (isExperienced) {
        personality = rng.nextFloat() > 0.45 ? 'veteran' : 'loyal';
        traits.push(personality === 'veteran' ? 'veteran' : 'careful_driver');
        traits.push(rng.nextFloat() > 0.5 ? 'fuel_efficient' : 'punctual');
      } else if (isBudgetRisky) {
        personality = 'reckless';
        traits.push('reckless');
        if (rng.nextFloat() > 0.5) traits.push('unreliable');
      } else {
        personality = rng.nextFloat() > 0.5 ? 'hustler' : 'newcomer';
        traits.push(rng.nextFloat() > 0.5 ? 'peak_performer' : 'night_owl');
      }
    } else if (role === 'conductor') {
      if (isExperienced) {
        personality = rng.nextFloat() > 0.45 ? 'hustler' : 'loyal';
        traits.push(personality === 'hustler' ? 'hustler' : 'passenger_favorite');
        traits.push('peak_performer');
      } else if (isBudgetRisky) {
        personality = 'newcomer';
        traits.push(rng.nextFloat() > 0.5 ? 'lazy' : 'unreliable');
      } else {
        personality = 'loyal';
        traits.push('punctual');
      }
    } else {
      personality = isExperienced ? 'veteran' : 'loyal';
      traits.push('mechanic_ace');
      if (isExperienced) traits.push('punctual');
    }

    const avgSkill =
      role === 'driver'
        ? (attributes.drivingSkill + attributes.reliability + attributes.experience) / 3
        : role === 'conductor'
          ? (attributes.customerService + attributes.reliability + attributes.discipline) / 3
          : (attributes.experience + attributes.discipline + attributes.reliability) / 3;

    const baseRoleWage = role === 'driver' ? 20 : role === 'mechanic' ? 24 : 14;
    const dailyWage = Math.max(14, Math.round(baseRoleWage + (avgSkill - 45) * 0.42));
    const recruitmentFee = Math.round(dailyWage * (isExperienced ? 3.2 : 2.0));

    const shiftChoices: ShiftPattern[] = ['morning', 'afternoon', 'full_day', 'night'];
    const preferredShift = traits.includes('night_owl')
      ? 'night'
      : shiftChoices[rng.nextInt(0, 2)];

    pool.push({
      candidateId: `cand-${state.nextCandidateSeq++}`,
      fullName: `${first} ${last}`,
      role,
      personality,
      traits,
      dailyWage,
      recruitmentFee,
      preferredShift,
      attributes,
    });
  }

  state.candidates = pool;
  state.lastCandidateRefreshDay = currentDay;
  state.rngState = rng.getState();
  return pool;
}

export function hireStaffCandidate(params: {
  state: StaffSystemState;
  employees: Employee[];
  candidateId: string;
  availableCash: number;
  currentDay: number;
}): StaffActionResult<{ employee: Employee }> {
  const { state, employees, candidateId, availableCash, currentDay } = params;
  const idx = state.candidates.findIndex((c) => c.candidateId === candidateId);
  if (idx === -1) {
    return { ok: false, cost: 0, message: '', error: 'Candidate is no longer available.' };
  }
  const cand = state.candidates[idx];
  if (availableCash < cand.recruitmentFee) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Insufficient funds to recruit ${cand.fullName}: need US$${cand.recruitmentFee}, have US$${availableCash.toFixed(0)}.`,
    };
  }

  const employee: Employee = {
    id: `emp-${cand.role.slice(0, 3)}-${state.nextEmployeeSeq++}`,
    fullName: cand.fullName,
    role: cand.role,
    personality: cand.personality,
    traits: [...cand.traits],
    dailyWage: cand.dailyWage,
    assignedVehicleId: null,
    shift: cand.preferredShift,
    status: 'available',
    fatigue: 0,
    morale: 82,
    hoursWorkedToday: 0,
    overtimeHoursToday: 0,
    hiredOnDay: currentDay,
    attributes: { ...cand.attributes },
  };

  state.candidates.splice(idx, 1);
  employees.push(employee);

  return {
    ok: true,
    cost: cand.recruitmentFee,
    message: `Hired ${employee.fullName} (${employee.role}, US$${employee.dailyWage}/day, hiring fee -US$${cand.recruitmentFee}).`,
    data: { employee },
  };
}

export function rejectStaffCandidate(
  state: StaffSystemState,
  candidateId: string
): StaffActionResult {
  const idx = state.candidates.findIndex((c) => c.candidateId === candidateId);
  if (idx === -1) {
    return { ok: false, cost: 0, message: '', error: 'Candidate not found.' };
  }
  const [removed] = state.candidates.splice(idx, 1);
  return {
    ok: true,
    cost: 0,
    message: `Passed on candidate ${removed.fullName}.`,
  };
}

export function dismissStaffMember(params: {
  employees: Employee[];
  fleet: FleetVehicle[];
  employeeId: string;
}): StaffActionResult {
  const { employees, fleet, employeeId } = params;
  const idx = employees.findIndex((e) => e.id === employeeId);
  if (idx === -1) {
    return { ok: false, cost: 0, message: '', error: 'Employee not found.' };
  }
  const emp = employees[idx];
  const driversCount = employees.filter((e) => e.role === 'driver').length;
  if (emp.role === 'driver' && driversCount <= 1) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: 'Cannot dismiss your last remaining driver.',
    };
  }

  for (const v of fleet) {
    if (v.driverId === emp.id) v.driverId = null;
    if (v.conductorId === emp.id) v.conductorId = null;
  }
  employees.splice(idx, 1);
  return {
    ok: true,
    cost: 0,
    message: `Dismissed ${emp.fullName} (${emp.role}) from roster.`,
  };
}

/**
 * Assigns or unassigns a driver or conductor to a kombi, enforcing:
 *  - Mechanics stay assigned to depot operations (cannot drive kombis)
 *  - Suspended staff cannot be assigned
 *  - One active vehicle assignment per employee (automatically releases prior vehicle slot)
 *  - Replaces any existing occupant of that role slot cleanly on the target vehicle
 */
export function assignStaffToVehicle(params: {
  employees: Employee[];
  fleet: FleetVehicle[];
  employeeId: string;
  vehicleId: string | null;
}): StaffActionResult<{ employeeId: string; vehicleId: string | null }> {
  const { employees, fleet, employeeId, vehicleId } = params;
  const emp = employees.find((e) => e.id === employeeId);
  if (!emp) {
    return { ok: false, cost: 0, message: '', error: 'Employee not found.' };
  }
  if (emp.role === 'mechanic') {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: 'Mechanics automatically support the entire fleet from the Harare depot.',
    };
  }
  if (emp.status === 'suspended') {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `${emp.fullName} is currently suspended and cannot be assigned.`,
    };
  }

  // Clear employee's previous vehicle link
  if (emp.assignedVehicleId) {
    const prevVeh = fleet.find((v) => v.id === emp.assignedVehicleId);
    if (prevVeh) {
      if (prevVeh.driverId === emp.id) prevVeh.driverId = null;
      if (prevVeh.conductorId === emp.id) prevVeh.conductorId = null;
    }
    emp.assignedVehicleId = null;
  }

  if (vehicleId === null) {
    emp.status = emp.fatigue >= STAFF_CONFIG.fatigueWarningThreshold ? 'fatigued' : 'available';
    return {
      ok: true,
      cost: 0,
      message: `Unassigned ${emp.fullName} to standby pool.`,
      data: { employeeId: emp.id, vehicleId: null },
    };
  }

  const targetVeh = fleet.find((v) => v.id === vehicleId);
  if (!targetVeh) {
    return { ok: false, cost: 0, message: '', error: 'Target kombi not found.' };
  }

  // Release whoever previously held this role slot on targetVeh
  const prevSlotHolderId = emp.role === 'driver' ? targetVeh.driverId : targetVeh.conductorId;
  if (prevSlotHolderId && prevSlotHolderId !== emp.id) {
    const prevHolder = employees.find((e) => e.id === prevSlotHolderId);
    if (prevHolder) {
      prevHolder.assignedVehicleId = null;
      prevHolder.status = 'available';
    }
  }

  if (emp.role === 'driver') {
    targetVeh.driverId = emp.id;
  } else {
    targetVeh.conductorId = emp.id;
  }
  emp.assignedVehicleId = targetVeh.id;

  return {
    ok: true,
    cost: 0,
    message: `Assigned ${emp.fullName} (${emp.role}) to ${targetVeh.name}.`,
    data: { employeeId: emp.id, vehicleId: targetVeh.id },
  };
}

export function setEmployeeShift(
  employees: Employee[],
  employeeId: string,
  shift: ShiftPattern
): StaffActionResult {
  const emp = employees.find((e) => e.id === employeeId);
  if (!emp) {
    return { ok: false, cost: 0, message: '', error: 'Employee not found.' };
  }
  emp.shift = shift;
  return {
    ok: true,
    cost: 0,
    message: `Updated ${emp.fullName}'s shift to ${SHIFT_WINDOWS[shift].label}.`,
  };
}

export function sendEmployeeToRest(
  employees: Employee[],
  employeeId: string
): StaffActionResult {
  const emp = employees.find((e) => e.id === employeeId);
  if (!emp) {
    return { ok: false, cost: 0, message: '', error: 'Employee not found.' };
  }
  emp.status = 'resting';
  emp.fatigue = Math.max(0, roundCurrency(emp.fatigue - 28));
  emp.morale = Math.min(100, roundCurrency(emp.morale + 6));
  return {
    ok: true,
    cost: 0,
    message: `${emp.fullName} took a scheduled rest break (fatigue now ${Math.round(emp.fatigue)}%).`,
  };
}

/**
 * Pure calculation of real gameplay multipliers produced by a kombi's assigned crew
 * and active depot mechanics.
 */
export function computeVehicleCrewEffects(params: {
  vehicle: FleetVehicle;
  employees: readonly Employee[];
  period: TimePeriod;
  employeeById?: ReadonlyMap<string, Employee>;
  activeMechanicsOverride?: readonly Employee[];
}): VehicleCrewEffects {
  const { vehicle, employees, period, employeeById, activeMechanicsOverride } = params;
  const driver = vehicle.driverId
    ? employeeById
      ? employeeById.get(vehicle.driverId)
      : employees.find((e) => e.id === vehicle.driverId)
    : undefined;
  const conductor = vehicle.conductorId
    ? employeeById
      ? employeeById.get(vehicle.conductorId)
      : employees.find((e) => e.id === vehicle.conductorId)
    : undefined;
  const activeMechanics =
    activeMechanicsOverride ??
    employees.filter(
      (e) => e.role === 'mechanic' && e.status !== 'suspended' && e.status !== 'off_shift'
    );

  const hasActiveDriver = Boolean(
    driver && driver.status !== 'suspended'
  );
  const hasActiveConductor = Boolean(
    conductor && conductor.status !== 'suspended'
  );
  const driverFatigued = Boolean(
    driver && driver.fatigue >= STAFF_CONFIG.fatigueWarningThreshold
  );

  let speedMultiplier = 1.0;
  let fuelMultiplier = 1.0;
  let wearMultiplier = 1.0;
  let boardingSpeedMultiplier = 1.0;
  let fareCollectionMultiplier = 1.0;
  let statusWarning: string | null = null;

  if (!hasActiveDriver || !driver) {
    speedMultiplier = 0;
    statusWarning = 'No active driver assigned';
  } else {
    const skillDelta = (driver.attributes.drivingSkill - 65) / 100;
    speedMultiplier += skillDelta * 0.14;
    fuelMultiplier -= skillDelta * 0.16;
    wearMultiplier -= skillDelta * 0.22;

    if (driver.traits.includes('veteran')) {
      fuelMultiplier -= 0.05;
      wearMultiplier -= 0.08;
    }
    if (driver.traits.includes('careful_driver')) {
      speedMultiplier -= 0.03;
      wearMultiplier -= 0.14;
    }
    if (driver.traits.includes('fuel_efficient')) {
      fuelMultiplier -= 0.10;
    }
    if (driver.traits.includes('reckless')) {
      speedMultiplier += 0.08;
      fuelMultiplier += 0.09;
      wearMultiplier += 0.22;
    }
    if (
      driver.traits.includes('peak_performer') &&
      (period === 'morning_peak' || period === 'evening_peak')
    ) {
      speedMultiplier += 0.05;
    }
    if (driver.traits.includes('night_owl') && (period === 'night' || period === 'dawn')) {
      speedMultiplier += 0.05;
    }
    if (driverFatigued) {
      const fatPenalty = (driver.fatigue - STAFF_CONFIG.fatigueWarningThreshold) / 100;
      speedMultiplier -= 0.10 + fatPenalty * 0.2;
      wearMultiplier += 0.20 + fatPenalty * 0.3;
      statusWarning = `Driver ${driver.fullName} fatigued (${Math.round(driver.fatigue)}%)`;
    }
  }

  if (!hasActiveConductor || !conductor) {
    boardingSpeedMultiplier = 0.78;
    fareCollectionMultiplier = 0.95; // Minor leakage when driver collects fares solo
    if (!statusWarning) {
      statusWarning = 'No conductor (slower boarding)';
    }
  } else {
    const csDelta = (conductor.attributes.customerService - 65) / 100;
    const discDelta = (conductor.attributes.discipline - 65) / 100;
    boardingSpeedMultiplier += csDelta * 0.35;
    fareCollectionMultiplier += discDelta * 0.06;

    if (conductor.traits.includes('hustler')) {
      boardingSpeedMultiplier += 0.16;
    }
    if (conductor.traits.includes('passenger_favorite')) {
      boardingSpeedMultiplier += 0.08;
      fareCollectionMultiplier += 0.03;
    }
    if (conductor.traits.includes('lazy')) {
      boardingSpeedMultiplier -= 0.14;
    }
    if (
      conductor.traits.includes('peak_performer') &&
      (period === 'morning_peak' || period === 'evening_peak')
    ) {
      boardingSpeedMultiplier += 0.10;
    }
    if (conductor.fatigue >= STAFF_CONFIG.fatigueWarningThreshold) {
      boardingSpeedMultiplier -= 0.12;
    }
  }

  // Depot mechanics provide real fleet-wide wear reduction & repair cost savings!
  let depotRepairDiscountBonus = 0;
  if (activeMechanics.length > 0) {
    const mechScore = Math.min(
      2,
      activeMechanics.reduce((s, m) => s + (m.traits.includes('mechanic_ace') ? 1.0 : 0.7), 0)
    );
    wearMultiplier -= mechScore * 0.08;
    depotRepairDiscountBonus = Math.min(0.22, mechScore * 0.11);
  }

  return {
    hasActiveDriver,
    hasActiveConductor,
    driverFatigued,
    speedMultiplier: Number(Math.max(0, Math.min(1.18, speedMultiplier)).toFixed(3)),
    fuelMultiplier: Number(Math.max(0.74, Math.min(1.28, fuelMultiplier)).toFixed(3)),
    wearMultiplier: Number(Math.max(0.62, Math.min(1.55, wearMultiplier)).toFixed(3)),
    boardingSpeedMultiplier: Number(
      Math.max(0.62, Math.min(1.55, boardingSpeedMultiplier)).toFixed(3)
    ),
    fareCollectionMultiplier: Number(
      Math.max(0.88, Math.min(1.10, fareCollectionMultiplier)).toFixed(3)
    ),
    depotRepairDiscountBonus: Number(depotRepairDiscountBonus.toFixed(3)),
    statusWarning,
  };
}

/**
 * Advances shift states, fatigue accumulation/recovery, overtime accrual, and condition-driven
 * staff incidents deterministically per simulation substep.
 */
export function tickStaffOperations(params: {
  state: StaffSystemState;
  employees: Employee[];
  fleet: readonly FleetVehicle[];
  dtSimMinutes: number;
  minuteOfDay: number;
  currentDay: number;
  formattedTime: string;
}): {
  newIncidents: StaffIncident[];
} {
  const {
    state,
    employees,
    fleet,
    dtSimMinutes,
    minuteOfDay,
    currentDay,
    formattedTime,
  } = params;
  if (dtSimMinutes <= 0) return { newIncidents: [] };

  const dtHours = dtSimMinutes / 60;
  const openCount = state.incidents.filter((i) => i.status === 'open').length;
  let currentOpenCount = openCount;
  const newIncidents: StaffIncident[] = [];
  const rng = new SeededRng(state.rngState);

  for (const emp of employees) {
    if (emp.status === 'suspended') {
      emp.fatigue = Math.max(0, Number((emp.fatigue - dtHours * STAFF_CONFIG.fatigueRecoveryPerRestHour).toFixed(2)));
      continue;
    }

    const inShift = isMinuteWithinShift(emp.shift, minuteOfDay);
    const assignedVeh = emp.assignedVehicleId
      ? fleet.find((v) => v.id === emp.assignedVehicleId)
      : undefined;
    const isActivelyOperating =
      emp.role === 'mechanic'
        ? inShift
        : Boolean(
            inShift &&
              assignedVeh &&
              assignedVeh.status !== 'maintenance' &&
              assignedVeh.status !== 'broken_down' &&
              !assignedVeh.awaitingDispatch
          );

    if (emp.status === 'resting' && emp.fatigue > 25) {
      emp.fatigue = Math.max(
        0,
        Number((emp.fatigue - dtHours * STAFF_CONFIG.fatigueRecoveryPerRestHour * 1.25).toFixed(2))
      );
      if (emp.fatigue <= 25) {
        emp.status = isActivelyOperating ? 'working' : inShift ? 'available' : 'off_shift';
      }
      continue;
    }

    if (isActivelyOperating) {
      emp.hoursWorkedToday = Number((emp.hoursWorkedToday + dtHours).toFixed(3));
      const inOvertime = emp.hoursWorkedToday > STAFF_CONFIG.normalShiftHoursThreshold;
      if (inOvertime) {
        emp.overtimeHoursToday = Number((emp.overtimeHoursToday + dtHours).toFixed(3));
        const overtimeCost = dtHours * emp.dailyWage * STAFF_CONFIG.overtimeHourlyRateRatio;
        state.overtimePayAccruedToday = roundCurrency(
          state.overtimePayAccruedToday + overtimeCost
        );
      }

      let fatigueRate = inOvertime
        ? STAFF_CONFIG.overtimeFatigueGainPerWorkHour
        : STAFF_CONFIG.fatigueGainPerWorkHour;
      if (emp.traits.includes('veteran') || emp.traits.includes('night_owl')) {
        fatigueRate *= 0.84;
      }
      if (emp.traits.includes('lazy')) {
        fatigueRate *= 1.15;
      }

      emp.fatigue = Math.min(100, Number((emp.fatigue + dtHours * fatigueRate).toFixed(2)));
      if (emp.fatigue >= STAFF_CONFIG.fatigueWarningThreshold) {
        emp.status = 'fatigued';
        emp.morale = Math.max(20, Number((emp.morale - dtHours * 1.8).toFixed(2)));
      } else {
        emp.status = 'working';
      }
    } else {
      emp.fatigue = Math.max(
        0,
        Number((emp.fatigue - dtHours * STAFF_CONFIG.fatigueRecoveryPerRestHour).toFixed(2))
      );
      emp.status = inShift ? 'available' : 'off_shift';
      if (emp.fatigue < 35) {
        emp.morale = Math.min(98, Number((emp.morale + dtHours * 0.9).toFixed(2)));
      }
    }

    // Condition-driven staff incident evaluation (never arbitrary spam)
    if (
      currentOpenCount < STAFF_CONFIG.maxOpenIncidents &&
      !state.incidents.some((inc) => inc.status === 'open' && inc.employeeId === emp.id)
    ) {
      let triggered: StaffIncident | null = null;

      if (emp.fatigue >= 84 && rng.nextFloat() < dtHours * 0.55) {
        triggered = {
          id: `inc-${state.nextIncidentSeq++}`,
          employeeId: emp.id,
          employeeName: emp.fullName,
          vehicleId: emp.assignedVehicleId,
          kind: 'overtime_burnout',
          severity: 'high',
          title: 'Severe Crew Fatigue Alert',
          description: `${emp.fullName} reached ${Math.round(emp.fatigue)}% fatigue after ${emp.hoursWorkedToday.toFixed(1)}h on duty. Safety & reliability are degraded.`,
          createdDay: currentDay,
          createdTimeText: formattedTime,
          status: 'open',
          options: [
            {
              id: 'grant_rest',
              label: 'Grant Paid Rest Break (-$15)',
              cashCost: 15,
              moraleDelta: 12,
              fatigueDelta: -42,
              reputationDelta: 1,
            },
            {
              id: 'push_shift',
              label: 'Finish Current Shift (Risk Morale)',
              cashCost: 0,
              moraleDelta: -10,
              fatigueDelta: 0,
              reputationDelta: -1.5,
            },
          ],
        };
      } else if (
        emp.traits.includes('reckless') &&
        emp.attributes.discipline < 60 &&
        isActivelyOperating &&
        rng.nextFloat() < dtHours * 0.08
      ) {
        triggered = {
          id: `inc-${state.nextIncidentSeq++}`,
          employeeId: emp.id,
          employeeName: emp.fullName,
          vehicleId: emp.assignedVehicleId,
          kind: 'reckless_driving',
          severity: 'medium',
          title: 'Reckless Driving Complaint',
          description: `Commuters reported aggressive overtaking by ${emp.fullName} near Julius Nyerere Way.`,
          createdDay: currentDay,
          createdTimeText: formattedTime,
          status: 'open',
          options: [
            {
              id: 'coach_warn',
              label: 'Coaching & Safety Warning (-$20)',
              cashCost: 20,
              moraleDelta: -2,
              fatigueDelta: -8,
              reputationDelta: 1.5,
            },
            {
              id: 'suspend_shift',
              label: 'Suspend for Shift (Strict)',
              cashCost: 0,
              moraleDelta: -12,
              fatigueDelta: -30,
              reputationDelta: 2,
              suspendShift: true,
            },
          ],
        };
      } else if (emp.morale <= 48 && rng.nextFloat() < dtHours * 0.25) {
        triggered = {
          id: `inc-${state.nextIncidentSeq++}`,
          employeeId: emp.id,
          employeeName: emp.fullName,
          vehicleId: emp.assignedVehicleId,
          kind: 'wage_dispute',
          severity: 'medium',
          title: 'Wage & Overtime Dispute',
          description: `${emp.fullName} is requesting a +US$3/day wage adjustment citing busy rush-hour shifts.`,
          createdDay: currentDay,
          createdTimeText: formattedTime,
          status: 'open',
          options: [
            {
              id: 'approve_raise',
              label: 'Approve +US$3/day Raise',
              cashCost: 0,
              moraleDelta: 18,
              fatigueDelta: 0,
              reputationDelta: 0.5,
              wageRaiseDelta: 3,
            },
            {
              id: 'spot_bonus',
              label: 'One-Off Appreciation Bonus (-$25)',
              cashCost: 25,
              moraleDelta: 14,
              fatigueDelta: -5,
              reputationDelta: 0.5,
            },
            {
              id: 'decline_raise',
              label: 'Hold Current Wage',
              cashCost: 0,
              moraleDelta: -8,
              fatigueDelta: 0,
              reputationDelta: 0,
            },
          ],
        };
      }

      if (triggered) {
        state.incidents.unshift(triggered);
        if (state.incidents.length > 20) state.incidents.length = 20;
        newIncidents.push(triggered);
        currentOpenCount += 1;
      }
    }
  }

  state.rngState = rng.getState();
  return { newIncidents };
}

export function resolveStaffIncident(params: {
  state: StaffSystemState;
  employees: Employee[];
  incidentId: string;
  optionId: string;
  availableCash: number;
}): StaffActionResult<{
  incident: StaffIncident;
  reputationDelta: number;
}> {
  const { state, employees, incidentId, optionId, availableCash } = params;
  const incident = state.incidents.find((i) => i.id === incidentId);
  if (!incident) {
    return { ok: false, cost: 0, message: '', error: 'Incident not found.' };
  }
  if (incident.status === 'resolved') {
    return { ok: false, cost: 0, message: '', error: 'Incident is already resolved.' };
  }
  const opt = incident.options.find((o) => o.id === optionId);
  if (!opt) {
    return { ok: false, cost: 0, message: '', error: 'Invalid resolution option.' };
  }
  if (opt.cashCost > 0 && availableCash < opt.cashCost) {
    return {
      ok: false,
      cost: 0,
      message: '',
      error: `Need US$${opt.cashCost} to execute "${opt.label}".`,
    };
  }

  const emp = employees.find((e) => e.id === incident.employeeId);
  if (emp) {
    emp.morale = Math.max(10, Math.min(100, roundCurrency(emp.morale + opt.moraleDelta)));
    emp.fatigue = Math.max(0, Math.min(100, roundCurrency(emp.fatigue + opt.fatigueDelta)));
    if (opt.wageRaiseDelta) {
      emp.dailyWage = roundCurrency(emp.dailyWage + opt.wageRaiseDelta);
    }
    if (opt.suspendShift) {
      emp.status = 'suspended';
    } else if (opt.fatigueDelta <= -25) {
      emp.status = 'resting';
    }
  }

  incident.status = 'resolved';
  incident.resolutionNote = opt.label;

  return {
    ok: true,
    cost: opt.cashCost,
    message: `Resolved "${incident.title}" (${incident.employeeName}): ${opt.label}.`,
    data: { incident, reputationDelta: opt.reputationDelta },
  };
}

export function calculateCompanyDailyPayroll(
  employees: readonly Employee[],
  state: StaffSystemState
): {
  baseWages: number;
  overtimePay: number;
  totalPayroll: number;
} {
  const baseWages = roundCurrency(
    employees.reduce((sum, emp) => sum + (emp.status === 'suspended' ? emp.dailyWage * 0.5 : emp.dailyWage), 0)
  );
  const overtimePay = roundCurrency(state.overtimePayAccruedToday);
  return {
    baseWages,
    overtimePay,
    totalPayroll: roundCurrency(baseWages + overtimePay),
  };
}

export function resetDailyStaffCounters(
  employees: Employee[],
  state: StaffSystemState
): void {
  for (const emp of employees) {
    emp.hoursWorkedToday = 0;
    emp.overtimeHoursToday = 0;
    if (emp.status === 'suspended') {
      emp.status = 'available';
    }
  }
  state.overtimePayAccruedToday = 0;
}
