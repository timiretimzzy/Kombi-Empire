import { describe, expect, it } from 'vitest';
import {
  ENTREPRENEUR_TIERS,
  getTierSpecById,
} from '../../src/game/progression/progressionEngine';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D7 Progression, 5 Entrepreneurial Tiers & Empire Milestones', () => {
  it('defines 5 progressive entrepreneurial tiers and awards real milestone grants with exact ledger reconciliation', () => {
    expect(ENTREPRENEUR_TIERS).toHaveLength(5);

    const engine = new SimulationEngine({ seed: 7474 });
    expect(engine.getProgressionState().currentTierId).toBe('the_operator');
    expect(engine.getCompany().tierTitle).toBe('The Operator');

    // Acquire 4th corridor & upgrade Central Rank to L2 -> triggers 2 milestones on next tick/eval
    expect(engine.acquireRoute('warren-park-cbd').ok).toBe(true);
    expect(engine.upgradeCentralRank().ok).toBe(true);
    engine.evaluateEmpireProgression();

    const prog = engine.getProgressionState();
    expect(prog.milestones.find((m) => m.id === 'ms_expand_corridor')?.completed).toBe(true);
    expect(prog.milestones.find((m) => m.id === 'ms_rank_l2')?.completed).toBe(true);
    expect(prog.totalRewardsEarned).toBeGreaterThanOrEqual(850);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  });

  it('promotes player to Fleet Boss tier with credit limit boost and persists across Save Schema V8', () => {
    const engine = new SimulationEngine({ seed: 7575 });
    const baseCreditLimit = engine.getSnapshot().creditSummary.maxCreditLimit;

    // Meet Fleet Boss criteria: 4 kombis, 4 routes, Rep >= 66, Lifetime Rev >= 1500, Rank L2
    expect(engine.takeLoan('fleet_expansion_facility').ok).toBe(true);
    expect(engine.acquireRoute('warren-park-cbd').ok).toBe(true);
    expect(engine.upgradeCentralRank().ok).toBe(true);
    expect(engine.buyVehicle('old_hiace', 'warren-park-cbd').ok).toBe(true);
    engine.getCompany().finances.lifetimeRevenue = 2200;
    engine.getCompany().reputation = 72;

    engine.evaluateEmpireProgression();

    const snap = engine.getSnapshot();
    expect(snap.progression.currentTierId).toBe('fleet_boss');
    expect(snap.company.tierTitle).toBe(getTierSpecById('fleet_boss').title);
    expect(snap.creditSummary.maxCreditLimit).toBeGreaterThan(baseCreditLimit);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);

    // Round-trip through Save V8
    const saved = serializeSnapshot(createSaveSnapshot(engine, 'slot-1'));
    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(saved));
    expect(restored.getProgressionState().currentTierId).toBe('fleet_boss');
    expect(restored.getCompany().tierTitle).toBe('Fleet Boss');
  });
});
