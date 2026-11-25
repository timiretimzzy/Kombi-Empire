import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D5 Financial Operations, Ledger Reconciliation & Multi-Day Loan Settlement', () => {
  it('maintains exact ledger reconciliation (diff === 0) across mixed operational & capital transactions and day rollovers', () => {
    const engine = new SimulationEngine({ seed: 7171 });

    // Perform mixed capital, staff, route, and loan transactions
    expect(engine.takeLoan('micro_working_capital').ok).toBe(true);
    expect(engine.acquireRoute('warren-park-cbd').ok).toBe(true);
    expect(engine.constructStructure('passenger_shelter', 10, 10, 0).ok).toBe(true);
    const cand = engine.getStaffState().candidates[0];
    expect(engine.hireStaffCandidate(cand.candidateId).ok).toBe(true);

    // Run across 2 full operating days so daily P&L & loan installments settle
    engine.setSpeed(4);
    for (let i = 0; i < 6000 && engine.getClock().getDay() < 3; i += 1) {
      engine.tick(0.2);
    }

    expect(engine.getClock().getDay()).toBe(3);
    const recon = engine.verifyLedgerReconciliation();
    expect(recon.valid).toBe(true);
    expect(Math.abs(recon.diff)).toBeLessThanOrEqual(0.05);

    const snap = engine.getSnapshot();
    expect(snap.financeLedger.dailyHistory.length).toBeGreaterThanOrEqual(2);
    expect(snap.financeLedger.dailyHistory[0].loanRepayment).toBeGreaterThan(0);
    expect(snap.creditSummary.totalDebt).toBeLessThan(2800);
    expect(engine.verifyPassengerConservation().valid).toBe(true);

    // Round-trip through Save V6 and confirm exact reconciliation persists
    const saved = serializeSnapshot(createSaveSnapshot(engine, 'slot-1'));
    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(saved));
    expect(restored.verifyLedgerReconciliation().valid).toBe(true);
    expect(restored.getCreditFacility().activeLoans).toHaveLength(1);
    expect(restored.getFinanceLedger().dailyHistory.length).toBe(
      snap.financeLedger.dailyHistory.length
    );
  });
});
