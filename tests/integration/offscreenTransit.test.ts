import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D10 3-Tier Off-Screen Highway Transit & Save V9 Integrity', () => {
  it('exits visible 3D world onto Seke Highway off-screen, completes suburban alighting/return boarding, re-enters 3D CBD, and preserves 100% conservation & ledger reconciliation', () => {
    const engine = new SimulationEngine({ seed: 202610 });
    expect(engine.acquireRoute('chitungwiza-cbd').ok).toBe(true);
    expect(engine.assignVehicleToRoute('kombi-1', 'chitungwiza-cbd', true).ok).toBe(true);
    engine.setSpeed(4);

    let sawLocalOutbound = false;
    let sawOffscreenOutbound = false;
    let sawOffscreenReturn = false;
    let sawLocalReturnReentry = false;
    let maxOffscreenKm = 0;
    let savedMidOffscreenJson: string | null = null;

    const tripsBefore = engine.getVehicleById('kombi-1')!.tripsCompletedToday;
    let completedFullRoundTrip = false;

    for (let i = 0; i < 650; i += 1) {
      engine.tick(0.1);
      const v = engine.getVehicleById('kombi-1')!;
      const metro = v.metropolitan!;

      if (metro.simTier === 'local_3d' && v.routeDirection === 'outbound' && v.status === 'in_transit') {
        sawLocalOutbound = true;
      }
      if (metro.simTier === 'offscreen_corridor' && v.routeDirection === 'outbound') {
        sawOffscreenOutbound = true;
        maxOffscreenKm = Math.max(maxOffscreenKm, metro.offscreenProgressKm);
        expect(metro.etaSimMinutes).toBeGreaterThanOrEqual(0);
        if (!savedMidOffscreenJson && metro.offscreenProgressKm > 4) {
          savedMidOffscreenJson = serializeSnapshot(createSaveSnapshot(engine, 'mid-offscreen'));
        }
      }
      if (metro.simTier === 'offscreen_corridor' && v.routeDirection === 'return') {
        sawOffscreenReturn = true;
      }
      if (
        sawOffscreenReturn &&
        metro.simTier === 'local_3d' &&
        v.routeDirection === 'return' &&
        v.status === 'in_transit'
      ) {
        sawLocalReturnReentry = true;
      }

      if (v.tripsCompletedToday > tripsBefore && sawLocalReturnReentry) {
        completedFullRoundTrip = true;
        break;
      }
    }

    expect(sawLocalOutbound).toBe(true);
    expect(sawOffscreenOutbound).toBe(true);
    expect(maxOffscreenKm).toBeGreaterThan(8);
    expect(sawOffscreenReturn).toBe(true);
    expect(sawLocalReturnReentry).toBe(true);
    expect(completedFullRoundTrip).toBe(true);

    const snap = engine.getSnapshot();
    expect(snap.metropolitanWorld.totalOffscreenTripsCompleted).toBeGreaterThanOrEqual(1);
    expect(snap.metropolitanWorld.totalOffscreenKmLogged).toBeGreaterThan(25);
    expect(engine.verifyPassengerConservation().diff).toBe(0);
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);

    // Reload from mid-offscreen Save V9 snapshot and verify zero passenger loss & seamless completion!
    expect(savedMidOffscreenJson).not.toBeNull();
    const restored = new SimulationEngine({ seed: 99 });
    restored.restoreFromState(deserializeSnapshot(savedMidOffscreenJson!));
    const vRestored = restored.getVehicleById('kombi-1')!;
    expect(vRestored.metropolitan?.simTier).toBe('offscreen_corridor');
    expect(vRestored.metropolitan?.offscreenProgressKm).toBeGreaterThan(4);
    expect(restored.verifyPassengerConservation().diff).toBe(0);
    expect(restored.verifyLedgerReconciliation().diff).toBe(0);

    restored.setSpeed(4);
    for (let i = 0; i < 400; i += 1) {
      restored.tick(0.1);
    }
    expect(restored.verifyPassengerConservation().diff).toBe(0);
    expect(restored.verifyLedgerReconciliation().diff).toBe(0);
  });

  it('keeps short inner-city Mbare-CBD kombis purely in local_3d tier without off-screen transitions', () => {
    const engine = new SimulationEngine({ seed: 202611 });
    engine.setSpeed(4);
    let mbareEverOffscreen = false;
    for (let i = 0; i < 200; i += 1) {
      engine.tick(0.1);
      const mbareKombi = engine.getVehicleById('kombi-1')!;
      if (mbareKombi.metropolitan?.simTier === 'offscreen_corridor') {
        mbareEverOffscreen = true;
      }
    }
    expect(mbareEverOffscreen).toBe(false);
    expect(engine.verifyPassengerConservation().diff).toBe(0);
  });
});
