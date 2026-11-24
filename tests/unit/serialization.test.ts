import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('Data serialization and snapshot validation', () => {
  it('round-trips a full SimulationEngine snapshot without data loss', () => {
    const engine = new SimulationEngine();
    engine.setSpeed(4);
    for (let i = 0; i < 60; i += 1) {
      engine.tick(0.1);
    }

    const original = createSaveSnapshot(engine, 'slot-1');
    const json = serializeSnapshot(original);
    const restored = deserializeSnapshot(json);

    expect(restored.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(restored.slotId).toBe('slot-1');
    expect(restored.clock).toEqual(original.clock);
    expect(restored.company.finances.cash).toBe(original.company.finances.cash);
    expect(restored.fleet).toHaveLength(original.fleet.length);
    expect(restored.fleet[0].position).toEqual(original.fleet[0].position);
    expect(restored.employees).toHaveLength(original.employees.length);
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
