import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

function advanceDays(engine: SimulationEngine, days: number): void {
  const targetDay = engine.getClock().getDay() + days;
  engine.setSpeed(4);
  let guard = 0;
  while (engine.getClock().getDay() < targetDay && guard < 20000) {
    engine.tick(0.2);
    guard += 1;
  }
}

describe('KE-D9 Mandatory Release Hardening Scenarios (Scenarios A–F + Invariants)', () => {
  it('Scenario A — Clean New Player Startup has valid deterministic defaults and zero stale state', () => {
    const engine = new SimulationEngine({ seed: 10001 });
    const snap = engine.getSnapshot();

    expect(snap.clock.day).toBe(1);
    expect(snap.company.finances.cash).toBe(11200);
    expect(snap.fleet.length).toBe(3);
    expect(snap.employees.length).toBe(6);
    expect(snap.rank.level).toBe(1);
    expect(snap.routeStates.filter((r) => r.owned).length).toBe(3);
    expect(snap.company.reputation).toBe(64);
    expect(snap.creditFacility.creditScore).toBe(680);
    expect(snap.creditFacility.activeLoans).toHaveLength(0);
    expect(snap.progression.currentTierId).toBe('the_operator');
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 25000);

  it('Scenario B — Sustained Multi-Day Profitable Operation across 5 full operating days', () => {
    const engine = new SimulationEngine({ seed: 10002 });
    const startCash = engine.getCompany().finances.cash;

    advanceDays(engine, 5);

    const snap = engine.getSnapshot();
    expect(snap.clock.day).toBe(6);
    expect(snap.financeLedger.dailyHistory.length).toBeGreaterThanOrEqual(5);
    expect(snap.passengerState.accounting.totalCompleted).toBeGreaterThan(200);
    expect(snap.company.finances.cash).toBeGreaterThan(startCash);
    expect(snap.company.reputation).toBeGreaterThanOrEqual(50);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 25000);

  it('Scenario C — Operational Crisis (breakdown + roadworks + fuel surge + severe fatigue + missing driver)', () => {
    const engine = new SimulationEngine({ seed: 10003 });

    engine.triggerCityEvent('ev-road-closure');
    expect(engine.respondToEvent('marshal_detour').ok).toBe(true);
    expect(engine.triggerVehicleBreakdown('kombi-1', 'Engine overheat').ok).toBe(true);
    expect(engine.assignStaffToVehicle('emp-drv-2', null).ok).toBe(true);
    engine.getEmployees().find((e) => e.id === 'emp-drv-3')!.fatigue = 92;

    // Advance during compound crisis
    engine.setSpeed(4);
    for (let i = 0; i < 120; i += 1) {
      engine.tick(0.2);
    }
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);

    // Recover operationally: repair kombi-1, reassign driver, rest fatigued driver, handle fuel surge
    expect(engine.repairVehicle('kombi-1').ok).toBe(true);
    expect(engine.setVehicleMaintenance('kombi-1', false).ok).toBe(true);
    expect(engine.dispatchVehicle('kombi-1').ok).toBe(true);
    expect(engine.assignStaffToVehicle('emp-drv-2', 'kombi-2').ok).toBe(true);
    expect(engine.restStaffMember('emp-drv-3').ok).toBe(true);

    engine.triggerCityEvent('ev-fuel-hike');
    expect(engine.respondToEvent('bulk_hedge').ok).toBe(true);

    advanceDays(engine, 1);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 25000);

  it('Scenario D — Expansion (staff recruitment, new vehicle, route acquisition, facility & rank L2)', () => {
    const engine = new SimulationEngine({ seed: 10004 });
    expect(engine.takeLoan('fleet_expansion_facility').ok).toBe(true);
    expect(engine.acquireRoute('warren-park-cbd').ok).toBe(true);
    const bought = engine.buyVehicle('old_hiace', 'warren-park-cbd');
    expect(bought.ok).toBe(true);
    expect(engine.upgradeCentralRank().ok).toBe(true);
    expect(engine.constructStructure('maintenance_workshop', 10, 10, 0).ok).toBe(true);

    const drv = engine.getStaffState().candidates.find((c) => c.role === 'driver')!;
    const mech = engine.getStaffState().candidates.find((c) => c.role === 'mechanic')!;
    const hDrv = engine.hireStaffCandidate(drv.candidateId);
    const hMech = engine.hireStaffCandidate(mech.candidateId);
    expect(hDrv.ok && hMech.ok).toBe(true);
    if (bought.ok && bought.data && hDrv.data) {
      expect(engine.assignStaffToVehicle(hDrv.data.employee.id, bought.data.id).ok).toBe(true);
    }

    advanceDays(engine, 2);
    const snap = engine.getSnapshot();
    expect(snap.fleet.length).toBe(4);
    expect(snap.rank.level).toBe(2);
    expect(snap.constructionBonuses.hasMaintenanceWorkshop).toBe(true);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 25000);

  it('Scenario E — Financial Stress, Asset Sale Recovery & Anti-Exploit Emergency Bridge Cooldown', () => {
    const engine = new SimulationEngine({ seed: 10005 });

    // Drain cash below $500 via legitimate purchases
    engine.acquireRoute('chitungwiza-cbd');
    engine.acquireRoute('warren-park-cbd');
    engine.upgradeCentralRank();
    engine.buyVehicle('old_hiace', 'chitungwiza-cbd');
    engine.constructStructure('commuter_kiosk', 9, 10, 0);
    engine.buyAndInstallVehicleComponent('kombi-1', 'roof_rack_expedition');
    engine.buyAndInstallVehicleComponent('kombi-2', 'wheel_premium_bitone');

    // If still >= 500, sell and re-check or spend remaining on upgrades
    if (engine.getCompany().finances.cash >= 500) {
      engine.buyAndInstallVehicleComponent('kombi-2', 'interior_executive');
    }
    while (engine.getCompany().finances.cash >= 500) {
      const ref = engine.refreshStaffCandidates();
      if (!ref.ok) break;
    }
    expect(engine.getCompany().finances.cash).toBeLessThan(500);

    // First Emergency Bridge succeeds & imposes credit penalty
    const scoreBefore = engine.getCreditFacility().creditScore;
    const bridge1 = engine.takeLoan('emergency_bridge_loan');
    expect(bridge1.ok).toBe(true);
    expect(engine.getCreditFacility().creditScore).toBeLessThan(scoreBefore);

    // Anti-exploit check: paying off bridge early and trying to re-take it same day MUST be blocked by 7-day cooldown!
    const loanId = bridge1.data!.loan.loanId;
    expect(engine.payOffLoan(loanId).ok).toBe(true);
    // Spend cash back under $500 if needed
    while (engine.getCompany().finances.cash >= 500) {
      const ref = engine.refreshStaffCandidates();
      if (!ref.ok) break;
    }
    const bridgeExploitAttempt = engine.takeLoan('emergency_bridge_loan');
    expect(bridgeExploitAttempt.ok).toBe(false);
    expect(bridgeExploitAttempt.error).toMatch(/cooldown/i);

    // Asset liquidation recovery still works cleanly
    const sold = engine.sellVehicle(engine.getFleet()[engine.getFleet().length - 1].id);
    expect(sold.ok).toBe(true);
    expect(engine.getCompany().finances.cash).toBeGreaterThan(2000);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 25000);

  it('Scenario F — Pause Invariance, Determinism, Mid-Transit Save/Load Integrity & Corrupted Save Rejection', () => {
    const a = new SimulationEngine({ seed: 10006 });
    const b = new SimulationEngine({ seed: 10006 });

    // Identical seeds & actions produce identical deterministic outcomes
    a.setSpeed(2);
    b.setSpeed(2);
    for (let i = 0; i < 80; i += 1) {
      a.tick(0.15);
      b.tick(0.15);
    }
    expect(a.getCompany().finances.cash).toBe(b.getCompany().finances.cash);
    expect(a.getPassengerState().accounting).toEqual(b.getPassengerState().accounting);

    // Pause invariance: zero progression while paused
    a.setPaused(true);
    const snapPaused = a.getSnapshot();
    for (let i = 0; i < 30; i += 1) {
      a.tick(0.2);
    }
    expect(a.getClock().getState()).toEqual(snapPaused.clock);
    expect(a.getCompany().finances.cash).toBe(snapPaused.company.finances.cash);
    a.setPaused(false);

    // Complex mid-transit + active event + loan + progression save/reload
    a.takeLoan('micro_working_capital');
    a.acquireRoute('warren-park-cbd');
    a.triggerCityEvent('ev-demand-surge');
    a.tick(0.2);

    const savedJson = serializeSnapshot(createSaveSnapshot(a, 'slot-2'));
    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(savedJson));

    expect(restored.getCompany().finances.cash).toBe(a.getCompany().finances.cash);
    expect(restored.getPassengerState().accounting).toEqual(a.getPassengerState().accounting);
    expect(restored.getEventState().activeEvent?.definitionId).toBe('ev-demand-surge');
    expect(restored.getCreditFacility().activeLoans).toHaveLength(1);
    expect(restored.verifyPassengerConservation().valid).toBe(true);
    expect(restored.verifyLedgerReconciliation().valid).toBe(true);

    // Corrupted save rejection
    expect(() => deserializeSnapshot('{"schemaVersion":8,"broken":true}')).toThrow();
    expect(() => deserializeSnapshot('not json at all')).toThrow();
  });
});
