import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D15 Kombi Dealership, Custom Naming, Reputation Gates & Lifetime Ownership History', () => {
  it('tracks lifetime vehicle revenue, trips, maintenance, custom names, reputation gate & persists cleanly', () => {
    const engine = new SimulationEngine({ seed: 1515 });

    // Custom naming validation & persistence
    expect(engine.renameVehicle('kombi-1', 'A').ok).toBe(false);
    const ren = engine.renameVehicle('kombi-1', 'Mbare Thunder');
    expect(ren.ok).toBe(true);
    expect(engine.getVehicleById('kombi-1')?.name).toBe('Mbare Thunder');

    // Buying with custom name initializes ownership history
    const buy = engine.buyVehicle('old_hiace', 'mbare-cbd', 'Kopje Runner');
    expect(buy.ok).toBe(true);
    if (buy.ok) {
      expect(buy.data?.name).toBe('Kopje Runner');
      expect(buy.data?.ownership?.purchasedOnDay).toBe(1);
      expect(buy.data?.ownership?.purchasePricePaid).toBe(4500);
    }

    // Executive Quantum (minReputation 62) blocks low-reputation operators
    const lowRepSnap = engine.getSnapshot();
    lowRepSnap.company.reputation = 50;
    lowRepSnap.company.finances.cash = 25000;
    engine.restoreFromState(lowRepSnap);
    const blockedQuantum = engine.buyVehicle('newer_hiace', 'mbare-cbd');
    expect(blockedQuantum.ok).toBe(false);
    if (!blockedQuantum.ok) {
      expect(blockedQuantum.error).toContain('Reputation');
    }

    // Restore reputation & verify lifetime revenue + maintenance tracking
    const goodSnap = engine.getSnapshot();
    goodSnap.company.reputation = 72;
    engine.restoreFromState(goodSnap);
    const okQuantum = engine.buyVehicle('newer_hiace', 'avondale-cbd', 'Avondale Queen');
    expect(okQuantum.ok).toBe(true);

    engine.getVehicleById('kombi-1')!.condition = 60;
    const rep = engine.repairVehicle('kombi-1');
    expect(rep.ok).toBe(true);
    expect(engine.getVehicleById('kombi-1')!.ownership!.maintenanceSpentLifetime).toBeGreaterThan(0);

    engine.setSpeed(4);
    for (let i = 0; i < 200; i += 1) engine.tick(0.15);
    const k1 = engine.getVehicleById('kombi-1')!;
    expect(k1.ownership!.lifetimeRevenue).toBeGreaterThan(0);
    expect(k1.ownership!.lifetimePassengers).toBeGreaterThan(0);

    // Save/load preserves custom name & ownership history
    const json = serializeSnapshot(createSaveSnapshot(engine, 'ke-d15'));
    const restored = new SimulationEngine({ seed: 1 });
    restored.restoreFromState(deserializeSnapshot(json));
    expect(restored.getVehicleById('kombi-1')?.name).toBe('Mbare Thunder');
    expect(restored.getVehicleById('kombi-1')?.ownership?.lifetimeRevenue).toBeCloseTo(
      k1.ownership!.lifetimeRevenue,
      2
    );
  });
});
