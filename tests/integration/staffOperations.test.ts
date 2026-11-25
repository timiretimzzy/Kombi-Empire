import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D4 Staff Operations Integration Tests', () => {
  it('hires a depot mechanic who measurably lowers vehicle repair costs in SimulationEngine', () => {
    const baseEngine = new SimulationEngine({ seed: 3030 });
    const mechEngine = new SimulationEngine({ seed: 3030 });

    // Damage kombi-1 identically in both engines
    baseEngine.getVehicleById('kombi-1')!.condition = 60;
    mechEngine.getVehicleById('kombi-1')!.condition = 60;

    // Hire the mechanic candidate in mechEngine
    const mechCand = mechEngine
      .getStaffState()
      .candidates.find((c) => c.role === 'mechanic')!;
    const hireRes = mechEngine.hireStaffCandidate(mechCand.candidateId);
    expect(hireRes.ok).toBe(true);

    const repairBase = baseEngine.repairVehicle('kombi-1');
    const repairWithMech = mechEngine.repairVehicle('kombi-1');

    expect(repairBase.ok).toBe(true);
    expect(repairWithMech.ok).toBe(true);
    if (repairBase.ok && repairWithMech.ok) {
      expect(repairWithMech.cost).toBeLessThan(repairBase.cost);
    }
  });

  it('halts a kombi when its driver is unassigned and resumes cleanly once reassigned', () => {
    const engine = new SimulationEngine({ seed: 4040 });
    const kombi1 = engine.getVehicleById('kombi-1')!;
    const initialPos = { ...kombi1.position };

    // Unassign driver -> kombi cannot move in transit
    const unassign = engine.assignStaffToVehicle('emp-drv-1', null);
    expect(unassign.ok).toBe(true);
    expect(kombi1.driverId).toBeNull();

    engine.setSpeed(4);
    for (let i = 0; i < 20; i += 1) {
      engine.tick(0.1);
    }
    expect(kombi1.position).toEqual(initialPos);

    // Reassign driver -> kombi immediately resumes transit
    const reassign = engine.assignStaffToVehicle('emp-drv-1', 'kombi-1');
    expect(reassign.ok).toBe(true);
    for (let i = 0; i < 20; i += 1) {
      engine.tick(0.1);
    }
    expect(
      Math.hypot(kombi1.position.x - initialPos.x, kombi1.position.y - initialPos.y)
    ).toBeGreaterThan(0.05);
  });

  it('settles full company payroll on day rollover, refreshes recruitment pool, and persists cleanly in Save V5', () => {
    const engine = new SimulationEngine({ seed: 5050 });
    const cand = engine.getStaffState().candidates[0];
    const hireRes = engine.hireStaffCandidate(cand.candidateId);
    expect(hireRes.ok).toBe(true);

    const hiredId = hireRes.data!.employee.id;
    engine.setStaffShift(hiredId, 'night');

    // Advance across midnight rollover (from 07:15 Day 1 to Day 2)
    engine.setSpeed(4);
    for (let i = 0; i < 3600 && engine.getClock().getDay() === 1; i += 1) {
      engine.tick(0.2);
    }

    expect(engine.getClock().getDay()).toBe(2);
    const snap = engine.getSnapshot();
    expect(snap.company.finances.dailyWageCost).toBeGreaterThan(140);
    expect(snap.staffState.lastDailyPayrollTotal).toBe(snap.company.finances.dailyWageCost);
    expect(snap.staffState.lastCandidateRefreshDay).toBe(2);
    expect(engine.verifyPassengerConservation().valid).toBe(true);

    // Round-trip through Save V5
    const savedJson = serializeSnapshot(createSaveSnapshot(engine, 'ke-d4-test'));
    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(savedJson));

    const rSnap = restored.getSnapshot();
    expect(rSnap.employees).toHaveLength(snap.employees.length);
    expect(rSnap.employees.find((e) => e.id === hiredId)?.shift).toBe('night');
    expect(rSnap.staffState.lastDailyPayrollTotal).toBe(snap.staffState.lastDailyPayrollTotal);
    expect(restored.verifyPassengerConservation().valid).toBe(true);
  });
});
