import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { HARARE_ROUTES } from '../../src/game/routes/harareRoutes';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { GREATER_HARARE_DISTRICTS } from '../../src/game/world/metropolitanHarare';

/**
 * KE-D12 Metropolitan Scalability Stress Suite:
 * Validates pure-TS simulation stability, tick latency, passenger conservation (`diff === 0`),
 * cash ledger reconciliation (`diff === 0`), and Save V9 persistence at 10, 25, 50, and 100 kombis!
 */
function buildMetropolitanFleetEngine(targetFleetSize: number, seed: number): SimulationEngine {
  const engine = new SimulationEngine({ seed });

  // Advance story & unlock all 16 districts + license all 14 Greater Harare corridors for stress scenario
  const snap = engine.getSnapshot();
  snap.storyState.currentChapterNumber = 6;
  snap.company.reputation = 92;
  snap.company.finances.cash = 2_500_000;
  snap.financeLedger.openingCash = 2_500_000;
  snap.financeLedger.transactions = [];
  snap.financeLedger.lifetimeInflow = 0;
  snap.financeLedger.lifetimeOutflow = 0;
  snap.metropolitanWorld.unlockedDistrictIds = GREATER_HARARE_DISTRICTS.map((d) => d.id);
  snap.metropolitanWorld.unlockedZoneIds = [1, 2, 3, 4];
  engine.restoreFromState(snap);

  for (const route of HARARE_ROUTES) {
    if (!engine.isRouteOwned(route.id)) {
      const res = engine.acquireRoute(route.id);
      expect(res.ok).toBe(true);
    }
  }

  let routeIdx = 0;
  while (engine.getFleet().length < targetFleetSize) {
    const route = HARARE_ROUTES[routeIdx % HARARE_ROUTES.length];
    const archetype =
      routeIdx % 3 === 0 ? 'old_hiace' : routeIdx % 3 === 1 ? 'standard_hiace' : 'newer_hiace';
    const buy = engine.buyVehicle(archetype, route.id);
    expect(buy.ok).toBe(true);
    routeIdx += 1;
  }

  // Provision licensed drivers for every purchased kombi so the entire city-scale fleet genuinely operates!
  const withDriversSnap = engine.getSnapshot();
  const templateDriver = withDriversSnap.employees.find((e) => e.role === 'driver')!;
  for (let i = 0; i < withDriversSnap.fleet.length; i += 1) {
    const v = withDriversSnap.fleet[i];
    if (!v.driverId) {
      const drvId = `emp-scale-drv-${i + 1}`;
      v.driverId = drvId;
      withDriversSnap.employees.push({
        ...templateDriver,
        id: drvId,
        fullName: `Harare Driver #${i + 1}`,
        assignedVehicleId: v.id,
        fatigue: 8,
        morale: 84,
        status: 'working',
        traits: [...templateDriver.traits],
        attributes: { ...templateDriver.attributes },
      });
    }
  }
  engine.restoreFromState(withDriversSnap);

  // Dispatch all awaiting vehicles across the 14 metropolitan corridors
  for (const v of engine.getFleet()) {
    if (v.awaitingDispatch || v.status === 'idle') {
      engine.dispatchVehicle(v.id);
    }
  }
  return engine;
}

describe('KE-D12 Metropolitan City-Scale Fleet Stress Testing (10, 25, 50, 100 Kombis)', () => {
  for (const fleetSize of [10, 25, 50, 100]) {
    it(`simulates ${fleetSize} active Greater Harare kombis with real off-screen transit, < 25ms avg tick, and zero drift`, () => {
      const engine = buildMetropolitanFleetEngine(fleetSize, 9000 + fleetSize);
      expect(engine.getFleet()).toHaveLength(fleetSize);

      engine.setSpeed(4);
      const tickCount = fleetSize >= 100 ? 120 : 160;
      const startMs = performance.now();
      let maxOffscreenSimultaneous = 0;

      for (let i = 0; i < tickCount; i += 1) {
        engine.tick(0.15);
        const offNow = engine
          .getFleet()
          .filter((v) => v.metropolitan?.simTier === 'offscreen_corridor').length;
        if (offNow > maxOffscreenSimultaneous) maxOffscreenSimultaneous = offNow;
      }

      const elapsedMs = performance.now() - startMs;
      const avgTickMs = elapsedMs / tickCount;
      const snap = engine.getSnapshot();

      expect(maxOffscreenSimultaneous).toBeGreaterThanOrEqual(Math.floor(fleetSize * 0.35));
      expect(snap.metropolitanWorld.totalOffscreenTripsCompleted).toBeGreaterThan(0);
      expect(snap.passengerState.accounting.totalCompleted).toBeGreaterThan(0);
      expect(engine.verifyPassengerConservation().diff).toBe(0);
      expect(engine.verifyLedgerReconciliation().diff).toBe(0);
      expect(avgTickMs).toBeLessThan(25);

      // Verify Save V9 round-trip at city scale (including 100 vehicles!)
      if (fleetSize === 100) {
        const json = serializeSnapshot(createSaveSnapshot(engine, 'scale-100'));
        const restored = new SimulationEngine({ seed: 1 });
        restored.restoreFromState(deserializeSnapshot(json));
        expect(restored.getFleet()).toHaveLength(100);
        expect(restored.verifyPassengerConservation().diff).toBe(0);
        expect(restored.verifyLedgerReconciliation().diff).toBe(0);
      }
    }, 30000);
  }
});
