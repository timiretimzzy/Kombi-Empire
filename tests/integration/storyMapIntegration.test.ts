import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D11 Track C Story-Driven Metropolitan Expansion & Save V8->V9 Migration', () => {
  it('blocks licensing locked-district routes until unlocked via Story Chapter completion, then persists in Save V9', () => {
    const engine = new SimulationEngine({ seed: 112233 });

    // Southerton is in Zone 2 (locked on Day 1)
    const blockedRoute = engine.acquireRoute('southerton-cbd');
    expect(blockedRoute.ok).toBe(false);
    expect(blockedRoute.error).toContain('Southerton');

    // Make Chapter 1 decision + complete Chapter 1 objectives (45 journeys + Rep 62+)
    const dec1 = engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
    expect(dec1.ok).toBe(true);
    expect(engine.acquireRoute('warren-park-cbd').ok).toBe(true);
    expect(engine.assignVehicleToRoute('kombi-3', 'warren-park-cbd', true).ok).toBe(true);

    // Run operations until Chapter 1 completes (>= 40 journeys completed)
    engine.setSpeed(4);
    for (let i = 0; i < 650; i += 1) {
      engine.tick(0.15);
      if (engine.getStoryState().currentChapterNumber >= 2) break;
    }

    const snapAfterCh1 = engine.getSnapshot();
    expect(snapAfterCh1.storyState.currentChapterNumber).toBe(2);
    expect(snapAfterCh1.storyState.claimedChapterIds).toContain(1);
    // Track C: Completing Chapter 1 physically unlocked Southerton & Highfield on Greater Harare map!
    expect(snapAfterCh1.metropolitanWorld.unlockedDistrictIds).toContain('southerton');
    expect(snapAfterCh1.metropolitanWorld.unlockedDistrictIds).toContain('highfield');

    // Now player can genuinely license Southerton <-> CBD corridor!
    // Ensure enough cash via operational revenue or loan
    if (engine.getCompany().finances.cash < 2000) {
      engine.takeLoan('micro_working_capital');
    }
    const unlockedRoute = engine.acquireRoute('southerton-cbd');
    expect(unlockedRoute.ok).toBe(true);
    expect(engine.isRouteOwned('southerton-cbd')).toBe(true);

    // Verify Save Schema V10 persistence & exact restoration
    const v10 = createSaveSnapshot(engine, 'story-ch2-slot');
    expect(v10.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(v10.schemaVersion).toBeGreaterThanOrEqual(11);
    const json = serializeSnapshot(v10);
    const loaded = deserializeSnapshot(json);
    expect(loaded.storyState.currentChapterNumber).toBe(2);
    expect(loaded.metropolitanWorld.unlockedDistrictIds).toContain('southerton');
    expect(loaded.routeStates.find((r) => r.routeId === 'southerton-cbd')?.owned).toBe(true);

    // Verify lossless V8 -> V10 legacy migration
    const legacyV8 = { ...v10, schemaVersion: 8 } as Record<string, unknown>;
    delete legacyV8.metropolitanWorld;
    delete legacyV8.storyState;
    delete legacyV8.dailyOps;
    delete legacyV8.association;
    delete legacyV8.playstyle;
    const migratedV8 = deserializeSnapshot(JSON.stringify(legacyV8));
    expect(migratedV8.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migratedV8.metropolitanWorld.unlockedDistrictIds).toContain('cbd');
    expect(migratedV8.metropolitanWorld.unlockedDistrictIds).toContain('southerton'); // preserved from owned route!
    expect(migratedV8.storyState.currentChapterNumber).toBe(1);

    expect(engine.verifyPassengerConservation().diff).toBe(0);
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);
  }, 20000);
});
