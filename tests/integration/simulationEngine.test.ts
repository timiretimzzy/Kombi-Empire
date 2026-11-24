import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('SimulationEngine headless integration', () => {
  it('advances fleet movement, boards passengers, and earns fare revenue without rendering', () => {
    const engine = new SimulationEngine();
    const initialRevenue = engine.getCompany().finances.dailyRevenue;
    const initialTrips = engine.getCompany().finances.totalTripsToday;
    const initialPos = { ...engine.getFleet()[0].position };

    engine.setSpeed(4);
    // Simulate ~30 real seconds at 4x (= 720 sim minutes = 12 hours)
    for (let i = 0; i < 300; i += 1) {
      engine.tick(0.1);
    }

    const afterPos = engine.getFleet()[0].position;
    expect(
      Math.hypot(afterPos.x - initialPos.x, afterPos.y - initialPos.y)
    ).toBeGreaterThan(0.1);
    expect(engine.getCompany().finances.totalTripsToday).toBeGreaterThan(initialTrips);
    expect(engine.getCompany().finances.dailyRevenue).toBeGreaterThan(initialRevenue);
  });

  it('halts all vehicle and clock updates when paused', () => {
    const engine = new SimulationEngine();
    engine.setPaused(true);

    const beforeTime = engine.getClock().getMinuteOfDay();
    const beforePos = { ...engine.getFleet()[0].position };

    for (let i = 0; i < 50; i += 1) {
      engine.tick(0.1);
    }

    expect(engine.getClock().getMinuteOfDay()).toBe(beforeTime);
    expect(engine.getFleet()[0].position).toEqual(beforePos);
  });

  it('restores state accurately across save/load cycle', () => {
    const source = new SimulationEngine();
    source.setSpeed(2);
    for (let i = 0; i < 80; i += 1) {
      source.tick(0.1);
    }

    const raw = serializeSnapshot(createSaveSnapshot(source, 'test-slot'));
    const target = new SimulationEngine();
    target.restoreFromState(deserializeSnapshot(raw));

    expect(target.getClock().getFormattedTime()).toBe(
      source.getClock().getFormattedTime()
    );
    expect(target.getCompany().finances.cash).toBe(
      source.getCompany().finances.cash
    );
    expect(target.getFleet()[0].position).toEqual(source.getFleet()[0].position);
  });
});
