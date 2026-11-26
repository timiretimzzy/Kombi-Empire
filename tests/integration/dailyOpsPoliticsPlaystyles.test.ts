import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D17 Daily Operating Loop, KE-D18 HCOA Politics, KE-D19 Playstyles & Save V10', () => {
  it('completes daily operating challenges, rolls over Day 1 Operating Review, executes HCOA politics, unlocks Playstyle Mastery & persists V10', () => {
    const engine = new SimulationEngine({ seed: 171819 });

    // 1. KE-D17: Day 1 starts with 2 deterministic daily challenges
    const initSnap = engine.getSnapshot();
    expect(initSnap.dailyOps.activeDay).toBe(1);
    expect(initSnap.dailyOps.challenges).toHaveLength(2);
    expect(initSnap.dailyOps.lastDayReview).toBeNull();

    // 2. KE-D18: Cannot broker fare truce before joining HCOA
    expect(engine.performAssociationAction('negotiate_fare_truce').ok).toBe(false);

    // Join HCOA Registered Member (-$450, +10 standing -> 52)
    const joined = engine.performAssociationAction('join_member');
    expect(joined.ok).toBe(true);
    expect(engine.getAssociationState().tier).toBe('member');
    expect(engine.getAssociationState().standing).toBe(52);

    // Broker Fare Truce (-$180, +8 standing -> 60, truce active until Day 4)
    const truce = engine.performAssociationAction('negotiate_fare_truce');
    expect(truce.ok).toBe(true);
    expect(engine.getAssociationState().fareTruceUntilDay).toBe(4);
    // Cooldown prevents spamming truce immediately
    expect(engine.performAssociationAction('negotiate_fare_truce').ok).toBe(false);

    // Pass Municipal Safety Audit (+10 standing -> 70) + Crew Retention Pact (+6 -> 76)
    expect(engine.performAssociationAction('safety_audit_cert').ok).toBe(true);
    expect(engine.performAssociationAction('crew_retention_pact').ok).toBe(true);
    expect(engine.getAssociationState().standing).toBeGreaterThanOrEqual(72);

    // Run for HCOA Executive Council Seat -> unlocks KE-D19 'hcoa_statesman' Playstyle Mastery Badge!
    const council = engine.performAssociationAction('join_council');
    expect(council.ok).toBe(true);
    expect(engine.getAssociationState().tier).toBe('council_seat');
    expect(engine.getPlaystyleState().unlockedBadgeIds).toContain('hcoa_statesman');
    expect(engine.getSnapshot().playstylePerks.rankFeeDiscountBonus).toBeGreaterThan(0);

    // 3. Advance through full Day 1 into Day 2 -> verifies daily challenges pay out & Day 1 Operating Review archives!
    engine.setSpeed(4);
    let guard = 0;
    while (engine.getClock().getDay() < 2 && guard < 4000) {
      engine.tick(0.2);
      guard += 1;
    }

    const day2Snap = engine.getSnapshot();
    expect(day2Snap.clock.day).toBe(2);
    expect(day2Snap.dailyOps.activeDay).toBe(2);
    expect(day2Snap.dailyOps.totalChallengesCompleted).toBeGreaterThanOrEqual(1);
    expect(day2Snap.dailyOps.lastDayReview).not.toBeNull();
    expect(day2Snap.dailyOps.lastDayReview?.day).toBe(1);
    expect(day2Snap.dailyOps.lastDayReview?.topKombiName.length).toBeGreaterThan(0);

    // Zero drift across all new economic/politics/reward flows!
    expect(engine.verifyPassengerConservation().diff).toBe(0);
    expect(engine.verifyLedgerReconciliation().diff).toBe(0);

    // 4. Verify Save Schema V10 round-trip & V9 -> V10 lossless migration
    const v10 = createSaveSnapshot(engine, 'rc-v10');
    expect(v10.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(v10.schemaVersion).toBe(10);
    const restored = deserializeSnapshot(serializeSnapshot(v10));
    expect(restored.association.tier).toBe('council_seat');
    expect(restored.playstyle.unlockedBadgeIds).toContain('hcoa_statesman');
    expect(restored.dailyOps.lastDayReview?.day).toBe(1);

    const legacyV9 = { ...v10, schemaVersion: 9 } as Record<string, unknown>;
    delete legacyV9.dailyOps;
    delete legacyV9.association;
    delete legacyV9.playstyle;
    const migratedV9 = deserializeSnapshot(JSON.stringify(legacyV9));
    expect(migratedV9.schemaVersion).toBe(10);
    expect(migratedV9.association.tier).toBe('independent');
    expect(migratedV9.dailyOps.challenges).toHaveLength(2);
  }, 20000);
});
