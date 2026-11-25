import { describe, expect, it } from 'vitest';
import { createInitialEmployees } from '../../src/game/employees/roster';
import {
  assignStaffToVehicle,
  calculateCompanyDailyPayroll,
  computeVehicleCrewEffects,
  createInitialStaffSystemState,
  dismissStaffMember,
  hireStaffCandidate,
  isMinuteWithinShift,
  refreshCandidatePool,
  rejectStaffCandidate,
  resetDailyStaffCounters,
  resolveStaffIncident,
  sendEmployeeToRest,
  setEmployeeShift,
  STAFF_CONFIG,
  tickStaffOperations,
} from '../../src/game/employees/staffManager';
import { createInitialFleet } from '../../src/game/vehicles/catalog';

describe('KE-D4 Staff Management Unit Tests', () => {
  it('generates deterministic candidate pools from SeededRng with balanced roles', () => {
    const a = createInitialStaffSystemState(9911, 64);
    const b = createInitialStaffSystemState(9911, 64);
    expect(a.candidates).toEqual(b.candidates);
    expect(a.candidates).toHaveLength(STAFF_CONFIG.candidatePoolSize);

    const drivers = a.candidates.filter((c) => c.role === 'driver').length;
    const conductors = a.candidates.filter((c) => c.role === 'conductor').length;
    const mechanics = a.candidates.filter((c) => c.role === 'mechanic').length;
    expect(drivers).toBe(2);
    expect(conductors).toBe(2);
    expect(mechanics).toBe(1);
  });

  it('hires, rejects, refreshes candidates and enforces recruitment fee affordability', () => {
    const state = createInitialStaffSystemState(1234, 70);
    const employees = createInitialEmployees();
    const first = state.candidates[0];

    const tooPoor = hireStaffCandidate({
      state,
      employees,
      candidateId: first.candidateId,
      availableCash: first.recruitmentFee - 1,
      currentDay: 1,
    });
    expect(tooPoor.ok).toBe(false);
    expect(employees).toHaveLength(6);

    const hired = hireStaffCandidate({
      state,
      employees,
      candidateId: first.candidateId,
      availableCash: 5000,
      currentDay: 2,
    });
    expect(hired.ok).toBe(true);
    expect(hired.cost).toBe(first.recruitmentFee);
    expect(employees).toHaveLength(7);
    expect(hired.data?.employee.hiredOnDay).toBe(2);
    expect(state.candidates).toHaveLength(4);

    const rejected = rejectStaffCandidate(state, state.candidates[0].candidateId);
    expect(rejected.ok).toBe(true);
    expect(state.candidates).toHaveLength(3);

    refreshCandidatePool(state, 3, 75);
    expect(state.candidates).toHaveLength(5);
    expect(state.lastCandidateRefreshDay).toBe(3);
  });

  it('enforces single-vehicle assignment, role rules, suspension blocks, and last-driver dismissal protection', () => {
    const employees = createInitialEmployees();
    const fleet = createInitialFleet();

    // Add a depot mechanic and verify mechanics cannot be assigned to a kombi
    const state = createInitialStaffSystemState(2026, 65);
    const mechCand = state.candidates.find((c) => c.role === 'mechanic')!;
    const hiredMech = hireStaffCandidate({
      state,
      employees,
      candidateId: mechCand.candidateId,
      availableCash: 2000,
      currentDay: 1,
    });
    expect(hiredMech.ok).toBe(true);
    const mechId = hiredMech.data!.employee.id;

    const mechAssign = assignStaffToVehicle({
      employees,
      fleet,
      employeeId: mechId,
      vehicleId: 'kombi-1',
    });
    expect(mechAssign.ok).toBe(false);

    // Reassign emp-drv-1 from kombi-1 to kombi-2: releases kombi-1 driverId & previous kombi-2 driver
    const reassign = assignStaffToVehicle({
      employees,
      fleet,
      employeeId: 'emp-drv-1',
      vehicleId: 'kombi-2',
    });
    expect(reassign.ok).toBe(true);
    expect(fleet.find((v) => v.id === 'kombi-1')?.driverId).toBeNull();
    expect(fleet.find((v) => v.id === 'kombi-2')?.driverId).toBe('emp-drv-1');
    expect(employees.find((e) => e.id === 'emp-drv-2')?.assignedVehicleId).toBeNull();

    // Suspended employee cannot be assigned
    const drv2 = employees.find((e) => e.id === 'emp-drv-2')!;
    drv2.status = 'suspended';
    const blockedAssign = assignStaffToVehicle({
      employees,
      fleet,
      employeeId: drv2.id,
      vehicleId: 'kombi-1',
    });
    expect(blockedAssign.ok).toBe(false);

    // Cannot dismiss last remaining driver
    expect(dismissStaffMember({ employees, fleet, employeeId: 'emp-drv-2' }).ok).toBe(true);
    expect(dismissStaffMember({ employees, fleet, employeeId: 'emp-drv-3' }).ok).toBe(true);
    const lastDrv = dismissStaffMember({ employees, fleet, employeeId: 'emp-drv-1' });
    expect(lastDrv.ok).toBe(false);
  });

  it('validates shift windows including midnight wrap and accumulates/recovers fatigue & overtime', () => {
    expect(isMinuteWithinShift('morning', 8 * 60)).toBe(true);
    expect(isMinuteWithinShift('morning', 15 * 60)).toBe(false);
    expect(isMinuteWithinShift('night', 22 * 60)).toBe(true);
    expect(isMinuteWithinShift('night', 2 * 60)).toBe(true);
    expect(isMinuteWithinShift('night', 12 * 60)).toBe(false);

    const state = createInitialStaffSystemState(7777, 64);
    const employees = createInitialEmployees();
    const fleet = createInitialFleet();
    setEmployeeShift(employees, 'emp-drv-1', 'full_day');

    // Run 10 hours of daytime operation (triggers > 8.5h overtime + fatigue climb)
    for (let h = 0; h < 10; h += 1) {
      tickStaffOperations({
        state,
        employees,
        fleet,
        dtSimMinutes: 60,
        minuteOfDay: (7 + h) * 60,
        currentDay: 1,
        formattedTime: `${String(7 + h).padStart(2, '0')}:00`,
      });
    }

    const drv1 = employees.find((e) => e.id === 'emp-drv-1')!;
    expect(drv1.hoursWorkedToday).toBeGreaterThan(9.5);
    expect(drv1.overtimeHoursToday).toBeGreaterThan(1.0);
    expect(drv1.fatigue).toBeGreaterThan(35);
    expect(state.overtimePayAccruedToday).toBeGreaterThan(0);

    const payroll = calculateCompanyDailyPayroll(employees, state);
    expect(payroll.overtimePay).toBeGreaterThan(0);
    expect(payroll.totalPayroll).toBeGreaterThan(payroll.baseWages);

    // Manual rest break reduces fatigue & boosts morale
    const beforeRest = drv1.fatigue;
    const restRes = sendEmployeeToRest(employees, drv1.id);
    expect(restRes.ok).toBe(true);
    expect(drv1.fatigue).toBeLessThan(beforeRest);

    resetDailyStaffCounters(employees, state);
    expect(drv1.hoursWorkedToday).toBe(0);
    expect(state.overtimePayAccruedToday).toBe(0);
  });

  it('computes real gameplay crew effects for drivers, conductors, fatigue, and depot mechanics', () => {
    const employees = createInitialEmployees();
    const fleet = createInitialFleet();
    const kombi1 = fleet[0];

    const healthy = computeVehicleCrewEffects({
      vehicle: kombi1,
      employees,
      period: 'morning_peak',
    });
    expect(healthy.hasActiveDriver).toBe(true);
    expect(healthy.hasActiveConductor).toBe(true);
    expect(healthy.speedMultiplier).toBeGreaterThan(0.95);
    expect(healthy.boardingSpeedMultiplier).toBeGreaterThan(1.0);

    // Severe fatigue reduces speed and increases wear
    const drv1 = employees.find((e) => e.id === kombi1.driverId)!;
    drv1.fatigue = 88;
    const fatigued = computeVehicleCrewEffects({
      vehicle: kombi1,
      employees,
      period: 'morning_peak',
    });
    expect(fatigued.driverFatigued).toBe(true);
    expect(fatigued.speedMultiplier).toBeLessThan(healthy.speedMultiplier);
    expect(fatigued.wearMultiplier).toBeGreaterThan(healthy.wearMultiplier);

    // Missing conductor slows boarding & slightly reduces fare collection efficiency
    kombi1.conductorId = null;
    const noCond = computeVehicleCrewEffects({
      vehicle: kombi1,
      employees,
      period: 'morning_peak',
    });
    expect(noCond.boardingSpeedMultiplier).toBeLessThan(healthy.boardingSpeedMultiplier);
    expect(noCond.fareCollectionMultiplier).toBeLessThan(1.0);

    // Adding an active depot mechanic reduces wear & grants repair discount
    const state = createInitialStaffSystemState(555, 70);
    const mech = state.candidates.find((c) => c.role === 'mechanic')!;
    hireStaffCandidate({
      state,
      employees,
      candidateId: mech.candidateId,
      availableCash: 5000,
      currentDay: 1,
    });
    const withMech = computeVehicleCrewEffects({
      vehicle: kombi1,
      employees,
      period: 'morning_peak',
    });
    expect(withMech.depotRepairDiscountBonus).toBeGreaterThan(0);
    expect(withMech.wearMultiplier).toBeLessThan(noCond.wearMultiplier);
  });

  it('generates condition-driven incidents for severely fatigued staff and resolves them cleanly', () => {
    const state = createInitialStaffSystemState(4242, 64);
    const employees = createInitialEmployees();
    const fleet = createInitialFleet();

    const drv1 = employees.find((e) => e.id === 'emp-drv-1')!;
    drv1.fatigue = 92;

    let generated = 0;
    for (let i = 0; i < 12; i += 1) {
      const res = tickStaffOperations({
        state,
        employees,
        fleet,
        dtSimMinutes: 60,
        minuteOfDay: 10 * 60,
        currentDay: 1,
        formattedTime: '10:00',
      });
      generated += res.newIncidents.length;
    }

    expect(generated).toBeGreaterThanOrEqual(1);
    const openInc = state.incidents.find((i) => i.status === 'open')!;
    expect(openInc).toBeDefined();
    expect(openInc.kind).toBe('overtime_burnout');

    const resolve = resolveStaffIncident({
      state,
      employees,
      incidentId: openInc.id,
      optionId: 'grant_rest',
      availableCash: 500,
    });
    expect(resolve.ok).toBe(true);
    expect(resolve.cost).toBe(15);
    expect(openInc.status).toBe('resolved');
    expect(drv1.fatigue).toBeLessThan(65);
  });
});
