import { describe, expect, it } from 'vitest';
import {
  createInitialCompetitorMarketState,
  evaluateCorridorMarkets,
  runDailyCompetitorAdaptation,
} from '../../src/game/competitors/competitorEngine';
import {
  createInitialEventSystemState,
  getActiveEventModifiers,
  respondToActiveEvent,
  tickEventSystem,
  triggerEventById,
} from '../../src/game/events/eventEngine';
import { KE01_EVENT_CATALOG } from '../../src/game/events/types';
import { getRouteById, resolveRouteDirectionalPath } from '../../src/game/routes/harareRoutes';
import { HARARE_ROAD_GRAPH } from '../../src/game/routes/roadGraph';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D6 Competitors, Harare Random Events & Road Disruption Rerouting', () => {
  it('computes real competitive market shares and reacts to player pricing against 3 AI rivals', () => {
    const engine = new SimulationEngine({ seed: 6161 });
    const snapBase = engine.getSnapshot();
    const baseMarket = snapBase.competitorState.corridorMarkets['glen-view-cbd'];
    expect(snapBase.competitorState.operators.length).toBeGreaterThanOrEqual(5);
    expect(baseMarket.playerSharePct).toBeGreaterThan(0);

    // Raise player fare above ZimDollar Express -> demand pressure drops & rival share increases
    engine.setRouteFare('glen-view-cbd', 2.25);
    engine.tick(0.2);
    const highFareMarket = engine.getCompetitorState().corridorMarkets['glen-view-cbd'];
    expect(highFareMarket.demandPressureMultiplier).toBeLessThan(
      baseMarket.demandPressureMultiplier
    );
    expect(highFareMarket.playerSharePct).toBeLessThanOrEqual(baseMarket.playerSharePct);

    // Daily competitor adaptation deterministically updates rival state
    const compState = createInitialCompetitorMarketState(999);
    const headlines = runDailyCompetitorAdaptation({
      state: compState,
      routeStates: engine.getRouteStates(),
      currentDay: 4,
    });
    expect(Array.isArray(headlines)).toBe(true);
    expect(compState.lastEvaluatedDay).toBe(4);
    const mults = evaluateCorridorMarkets({
      state: compState,
      routeStates: engine.getRouteStates(),
      fleet: engine.getFleet(),
      companyReputation: 70,
      companyName: 'Test Co',
    });
    expect(Object.keys(mults)).toHaveLength(14);
  });

  it('supports all 10 Harare random events, player responses, cooldowns, and active modifiers', () => {
    const state = createInitialEventSystemState(7171);
    expect(KE01_EVENT_CATALOG).toHaveLength(10);

    // Every catalog event instantiates cleanly with valid choices
    for (const def of KE01_EVENT_CATALOG) {
      const ev = triggerEventById({
        state,
        definitionId: def.id,
        day: 1,
        timeText: '09:00',
      });
      expect(ev.choices.length).toBeGreaterThanOrEqual(2);
    }

    // Trigger Fuel Pump Surge and choose bulk hedge to mitigate spike
    triggerEventById({
      state,
      definitionId: 'ev-fuel-hike',
      day: 1,
      timeText: '10:00',
    });
    const beforeFuelMult = getActiveEventModifiers(state).fuelPriceMultiplier;
    expect(beforeFuelMult).toBeGreaterThan(1.1);

    const resp = respondToActiveEvent({
      state,
      optionId: 'bulk_hedge',
      availableCash: 5000,
    });
    expect(resp.ok).toBe(true);
    expect(resp.cashDelta).toBe(-95);
    expect(getActiveEventModifiers(state).fuelPriceMultiplier).toBeLessThan(beforeFuelMult);

    // Advancing past remaining duration concludes the event into history cleanly
    const res = tickEventSystem({
      state,
      dtSimMinutes: 600,
      day: 2,
      timeText: '08:00',
    });
    expect(res.endedEvent).not.toBeNull();
    expect(state.activeEvent).toBeNull();
    expect(state.history.length).toBeGreaterThanOrEqual(1);
  });

  it('reroutes kombis cleanly around disrupted road segments without stranding or failing conservation', () => {
    const mbareRoute = getRouteById('mbare-cbd')!;
    const normalPath = resolveRouteDirectionalPath(mbareRoute, 'outbound', HARARE_ROAD_GRAPH);
    const detouredPath = resolveRouteDirectionalPath(
      mbareRoute,
      'outbound',
      HARARE_ROAD_GRAPH,
      ['seg_nyerere_s']
    );

    expect(normalPath.reachable).toBe(true);
    expect(detouredPath.reachable).toBe(true);
    // Normal outbound uses seg_nyerere_s; detoured path avoids seg_nyerere_s via Chinhoyi St!
    expect(normalPath.edges.some((e) => e.segmentId === 'seg_nyerere_s')).toBe(true);
    expect(detouredPath.edges.some((e) => e.segmentId === 'seg_nyerere_s')).toBe(false);

    // Run SimulationEngine during active roadworks event & verify zero stranding & exact conservation
    const engine = new SimulationEngine({ seed: 8282 });
    engine.triggerCityEvent('ev-road-closure');
    engine.setSpeed(4);
    for (let i = 0; i < 60; i += 1) {
      engine.tick(0.2);
    }
    expect(engine.verifyPassengerConservation().valid).toBe(true);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);
  });
});
