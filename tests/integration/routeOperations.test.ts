import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D2 End-to-End Route Operations Integration', () => {
  it('acquires a corridor, assigns & dispatches a kombi, completes outbound turnaround & return leg, pauses cleanly, and persists via Save V3', () => {
    const engine = new SimulationEngine();
    const initialSnap = engine.getSnapshot();

    // 1. Initializes 14-route Greater Harare network (3 starter owned, 11 available/progressive)
    expect(initialSnap.routes).toHaveLength(14);
    expect(initialSnap.routeStates).toHaveLength(14);
    expect(engine.isRouteOwned('chitungwiza-cbd')).toBe(false);
    expect(engine.isRouteOwned('warren-park-cbd')).toBe(false);

    // 2. Acquire Chitungwiza-CBD ($2,800) and verify cash & owned state
    const cashBefore = initialSnap.company.finances.cash;
    const acq = engine.acquireRoute('chitungwiza-cbd');
    expect(acq.ok).toBe(true);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore - 2800);
    expect(engine.isRouteOwned('chitungwiza-cbd')).toBe(true);

    // 3. Assign kombi-1 to Chitungwiza-CBD and dispatch it
    const assigned = engine.assignVehicleToRoute('kombi-1', 'chitungwiza-cbd', false);
    expect(assigned.ok).toBe(true);
    expect(engine.getVehicleById('kombi-1')?.assignedRouteId).toBe('chitungwiza-cbd');
    expect(engine.getVehicleById('kombi-1')?.awaitingDispatch).toBe(true);

    const dispatched = engine.dispatchVehicle('kombi-1');
    expect(dispatched.ok).toBe(true);
    expect(engine.getVehicleById('kombi-1')?.status).toBe('in_transit');
    expect(engine.getVehicleById('kombi-1')?.routeDirection).toBe('outbound');

    // 4. Advance simulation so kombi navigates intersections, reaches Chitungwiza terminal, turns around, and returns to CBD
    engine.setSpeed(4);
    let sawOutboundTransit = false;
    let sawTurnaround = false;
    let sawReturnTransit = false;
    let completedRoundTrip = false;
    const tripsBefore = engine.getVehicleById('kombi-1')!.tripsCompletedToday;

    for (let i = 0; i < 600; i += 1) {
      engine.tick(0.1);
      const v = engine.getVehicleById('kombi-1')!;
      if (v.status === 'in_transit' && v.routeDirection === 'outbound') {
        sawOutboundTransit = true;
      }
      if (v.status === 'alighting') {
        sawTurnaround = true;
      }
      if (v.status === 'in_transit' && v.routeDirection === 'return') {
        sawReturnTransit = true;
      }
      if (v.tripsCompletedToday > tripsBefore) {
        completedRoundTrip = true;
        break;
      }
    }

    expect(sawOutboundTransit).toBe(true);
    expect(sawTurnaround).toBe(true);
    expect(sawReturnTransit).toBe(true);
    expect(completedRoundTrip).toBe(true);

    // 5. Pause & resume determinism
    engine.setPaused(true);
    const pausedPos = { ...engine.getVehicleById('kombi-1')!.position };
    for (let i = 0; i < 20; i += 1) {
      engine.tick(0.1);
    }
    expect(engine.getVehicleById('kombi-1')!.position).toEqual(pausedPos);
    engine.setPaused(false);

    // 6. Save & reload retains route acquisition, vehicle assignment & operational route state
    const serialized = serializeSnapshot(createSaveSnapshot(engine, 'ke-d2-int'));
    const reloaded = new SimulationEngine();
    reloaded.restoreFromState(deserializeSnapshot(serialized));

    expect(reloaded.isRouteOwned('chitungwiza-cbd')).toBe(true);
    expect(reloaded.isRouteOwned('warren-park-cbd')).toBe(false);
    expect(reloaded.getVehicleById('kombi-1')?.assignedRouteId).toBe('chitungwiza-cbd');
    expect(reloaded.getSnapshot().routeStates.find((r) => r.routeId === 'chitungwiza-cbd')?.tripsCompleted).toBeGreaterThanOrEqual(1);
  });
});
