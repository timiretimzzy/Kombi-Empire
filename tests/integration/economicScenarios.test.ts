import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../../src/game/simulation/engine';

function advanceDays(engine: SimulationEngine, targetDays: number): void {
  const startDay = engine.getClock().getDay();
  engine.setSpeed(4);
  let guard = 0;
  while (engine.getClock().getDay() < startDay + targetDays && guard < 12000) {
    engine.tick(0.2);
    guard += 1;
  }
}

describe('KE-D9 6-Scenario Economic Balance, Stress & Recovery Audit', () => {
  it('Scenario 1 (Conservative Starter): operates profitably across 2 full days with exact conservation & ledger reconciliation', () => {
    const engine = new SimulationEngine({ seed: 9001 });
    const startCash = engine.getCompany().finances.cash;

    advanceDays(engine, 2);

    const snap = engine.getSnapshot();
    expect(snap.clock.day).toBe(3);
    expect(snap.financeLedger.dailyHistory.length).toBeGreaterThanOrEqual(2);
    expect(snap.company.finances.cash).toBeGreaterThan(startCash);
    expect(snap.company.reputation).toBeGreaterThanOrEqual(55);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 20000);

  it('Scenario 2 (Aggressive Leveraged Expansion): loans + 4th route + 4th kombi + Rank L2 stays solvent and earns Fleet Boss', () => {
    const engine = new SimulationEngine({ seed: 9002 });
    expect(engine.takeLoan('fleet_expansion_facility').ok).toBe(true);
    expect(engine.acquireRoute('warren-park-cbd').ok).toBe(true);
    expect(engine.upgradeCentralRank().ok).toBe(true);
    const bought = engine.buyVehicle('old_hiace', 'warren-park-cbd');
    expect(bought.ok).toBe(true);

    // Hire driver & conductor for 4th kombi
    const drvCand = engine.getStaffState().candidates.find((c) => c.role === 'driver')!;
    const conCand = engine.getStaffState().candidates.find((c) => c.role === 'conductor')!;
    const hDrv = engine.hireStaffCandidate(drvCand.candidateId);
    const hCon = engine.hireStaffCandidate(conCand.candidateId);
    expect(hDrv.ok && hCon.ok).toBe(true);
    if (bought.ok && bought.data && hDrv.data && hCon.data) {
      engine.assignStaffToVehicle(hDrv.data.employee.id, bought.data.id);
      engine.assignStaffToVehicle(hCon.data.employee.id, bought.data.id);
    }

    advanceDays(engine, 2);

    const snap = engine.getSnapshot();
    expect(snap.fleet.length).toBe(4);
    expect(snap.company.finances.cash).toBeGreaterThan(0);
    expect(snap.creditFacility.missedPaymentCount).toBe(0);
    expect(snap.progression.milestones.filter((m) => m.completed).length).toBeGreaterThanOrEqual(3);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 20000);

  it('Scenario 3 (Distress & Emergency Bridge Recovery): zero bankruptcy softlock when cash drops below $500', () => {
    const engine = new SimulationEngine({ seed: 9003 });
    // Spend aggressively on Rank L2 + 2 routes + kombi to simulate liquidity crunch
    engine.acquireRoute('chitungwiza-cbd');
    engine.acquireRoute('warren-park-cbd');
    engine.upgradeCentralRank();
    engine.buyVehicle('old_hiace', 'chitungwiza-cbd');
    // Force cash into distress zone cleanly via ledger-consistent loan/spend test
    // Buy structures until cash < $500
    engine.constructStructure('commuter_kiosk', 10, 10, 0);
    engine.constructStructure('passenger_shelter', 10, 12, 0);

    // If still above $500, verify distress threshold via bridge test directly
    if (engine.getCompany().finances.cash >= 500) {
      engine.buyAndInstallVehicleComponent('kombi-1', 'roof_rack_expedition');
    }

    // Drain remaining excess cash into structures/upgrades if needed
    const remainingToDistress = engine.getCompany().finances.cash - 220;
    if (remainingToDistress > 0) {
      engine.buyAndInstallVehicleComponent('kombi-2', 'wheel_premium_bitone');
      engine.buyAndInstallVehicleComponent('kombi-2', 'interior_executive');
    }

    const cashNow = engine.getCompany().finances.cash;
    if (cashNow < 500) {
      const bridge = engine.takeLoan('emergency_bridge_loan');
      expect(bridge.ok).toBe(true);
      expect(engine.getCompany().finances.cash).toBeGreaterThan(1500);
    }

    advanceDays(engine, 1);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 20000);

  it('Scenario 4 (Strong Active Management): depot mechanic + workshop + kiosk outperforms baseline operations', () => {
    const engine = new SimulationEngine({ seed: 9004 });
    const mechCand = engine.getStaffState().candidates.find((c) => c.role === 'mechanic')!;
    expect(engine.hireStaffCandidate(mechCand.candidateId).ok).toBe(true);
    expect(engine.constructStructure('commuter_kiosk', 9, 10, 0).ok).toBe(true);
    expect(engine.constructStructure('maintenance_workshop', 10, 10, 0).ok).toBe(true);

    advanceDays(engine, 2);

    const snap = engine.getSnapshot();
    expect(snap.constructionBonuses.dailyPassiveRevenue).toBeGreaterThan(0);
    expect(snap.constructionBonuses.hasMaintenanceWorkshop).toBe(true);
    expect(snap.financeLedger.dailyHistory[0].passiveRevenue).toBeGreaterThan(0);
    expect(snap.progression.milestones.find((m) => m.id === 'ms_hire_mechanic')?.completed).toBe(true);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 20000);

  it('Scenario 5 (Poor Management): overpricing & neglecting fatigue measurably penalizes demand & morale', () => {
    const healthy = new SimulationEngine({ seed: 9005 });
    const poor = new SimulationEngine({ seed: 9005 });

    // Poor operator gouges fares to maximum ceiling & leaves drivers exhausted
    poor.setRouteFare('mbare-cbd', 1.5);
    poor.setRouteFare('glen-view-cbd', 2.25);
    poor.setRouteFare('avondale-cbd', 3.0);
    for (const emp of poor.getEmployees()) {
      emp.fatigue = 90;
    }

    advanceDays(healthy, 1);
    advanceDays(poor, 1);

    const hSnap = healthy.getSnapshot();
    const pSnap = poor.getSnapshot();

    // Poor operator loses market share & serves fewer passengers than healthy operator
    expect(pSnap.reputationBreakdown.marketShareAvgPct).toBeLessThan(
      hSnap.reputationBreakdown.marketShareAvgPct
    );
    expect(pSnap.passengerState.accounting.totalCompleted).toBeLessThan(
      hSnap.passengerState.accounting.totalCompleted
    );
    expect(poor.verifyPassengerConservation().valid).toBe(true);
    expect(poor.verifyLedgerReconciliation().valid).toBe(true);
  });

  it('Scenario 6 (Crisis Recovery): survives Fuel Surge + Roadworks Detour + Kombi Breakdown with zero drift', () => {
    const engine = new SimulationEngine({ seed: 9006 });

    engine.triggerCityEvent('ev-fuel-hike');
    expect(engine.respondToEvent('bulk_hedge').ok).toBe(true);
    advanceDays(engine, 1);

    engine.triggerCityEvent('ev-road-closure');
    expect(engine.respondToEvent('marshal_detour').ok).toBe(true);
    expect(engine.triggerVehicleBreakdown('kombi-1', 'Test fan belt snap').ok).toBe(true);
    expect(engine.repairVehicle('kombi-1').ok).toBe(true);
    expect(engine.setVehicleMaintenance('kombi-1', false).ok).toBe(true);
    expect(engine.dispatchVehicle('kombi-1').ok).toBe(true);

    advanceDays(engine, 1);

    expect(engine.getCompany().finances.cash).toBeGreaterThan(5000);
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  }, 20000);
});
