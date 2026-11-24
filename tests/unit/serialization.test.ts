import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('Data serialization, Save Schema V2 round-trip & V1->V2 migration', () => {
  it('round-trips a full KE-D1 SimulationEngine snapshot including upgrades, structures & rank level', () => {
    const engine = new SimulationEngine();
    engine.buyAndInstallVehicleComponent('kombi-1', 'wheel_alloy_5spoke');
    engine.buyAndInstallVehicleComponent('kombi-1', 'roof_rack_utility');
    engine.upgradeCentralRank(); // Level 1 -> Level 2
    engine.constructStructure('maintenance_workshop', 10, 10, 90);
    engine.setSpeed(4);
    for (let i = 0; i < 60; i += 1) {
      engine.tick(0.2);
    }

    const original = createSaveSnapshot(engine, 'slot-1');
    const json = serializeSnapshot(original);
    const restored = deserializeSnapshot(json);

    expect(restored.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(restored.slotId).toBe('slot-1');
    expect(restored.clock).toEqual(original.clock);
    expect(restored.company.finances.cash).toBe(original.company.finances.cash);
    expect(restored.rank.level).toBe(2);
    expect(restored.fleet).toHaveLength(original.fleet.length);
    expect(restored.fleet[0].installedComponents.wheels).toBe('wheel_alloy_5spoke');
    expect(restored.fleet[0].installedComponents.roof).toBe('roof_rack_utility');
    expect(restored.placedStructures).toHaveLength(1);
    expect(restored.placedStructures[0].structureId).toBe('maintenance_workshop');
    expect(restored.placedStructures[0].state).toBe('operational');
    expect(restored.placedStructures[0].rotationDeg).toBe(90);
  });

  it('migrates legacy KE-D0 schemaVersion 1 saves cleanly to schemaVersion 2', () => {
    const engine = new SimulationEngine();
    const v2 = createSaveSnapshot(engine, 'legacy-slot');

    // Simulate an older KE-D0 V1 save JSON lacking rank.level, installedComponents, and placedStructures
    const legacyV1Payload = {
      schemaVersion: 1,
      savedAtIso: v2.savedAtIso,
      slotId: 'legacy-slot',
      clock: v2.clock,
      company: v2.company,
      rank: {
        id: v2.rank.id,
        name: v2.rank.name,
        district: v2.rank.district,
        centerTile: v2.rank.centerTile,
        bays: v2.rank.bays,
        dailyDepartures: v2.rank.dailyDepartures,
        marshalStatus: v2.rank.marshalStatus,
      },
      fleet: v2.fleet.map((v) => {
        const copy = { ...v } as Record<string, unknown>;
        delete copy.installedComponents;
        delete copy.ownedComponentIds;
        return copy;
      }),
      employees: v2.employees,
      notifications: v2.notifications,
    };

    const migrated = deserializeSnapshot(JSON.stringify(legacyV1Payload));
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.rank.level).toBe(1);
    expect(migrated.placedStructures).toEqual([]);
    expect(migrated.fleet[0].installedComponents.wheels).toBe('wheel_steel');
    expect(migrated.fleet[0].ownedComponentIds.length).toBeGreaterThanOrEqual(9);
  });

  it('rejects malformed JSON and unsupported schema versions', () => {
    expect(() => deserializeSnapshot('{not-valid-json')).toThrow(/valid JSON/i);
    expect(() =>
      deserializeSnapshot(JSON.stringify({ schemaVersion: 99 }))
    ).toThrow(/Unsupported save schema version/i);
    expect(() =>
      deserializeSnapshot(JSON.stringify({ schemaVersion: 1 }))
    ).toThrow(/missing required simulation fields/i);
  });
});
