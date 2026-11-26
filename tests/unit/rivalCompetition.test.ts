import { describe, expect, it } from 'vitest';
import {
  applyCompetitiveAction,
  createInitialCompetitorMarketState,
  evaluateCorridorMarkets,
  runDailyCompetitorAdaptation,
} from '../../src/game/competitors/competitorEngine';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D23 Active Rival Operators, Route Invasions & Competitive Actions', () => {
  it('simulates 5 distinct Harare rival operators with dynamic market share and share drivers', () => {
    const engine = new SimulationEngine({ seed: 2301 });
    const snap = engine.getSnapshot();
    expect(snap.competitorState.operators.length).toBeGreaterThanOrEqual(5);

    const mbare = snap.competitorState.corridorMarkets['mbare-cbd'];
    expect(mbare).toBeDefined();
    expect(mbare.playerSharePct + mbare.competitorSharePct).toBe(100);
    expect(mbare.shareDrivers.length).toBeGreaterThan(0);
    expect(mbare.activeRivalNames.length).toBeGreaterThan(0);
  });

  it('supports strategic competitive actions (Service Push, Rank Access, Truce, HCOA Petition, Corridor Blitz, Fare Match)', () => {
    const state = createInitialCompetitorMarketState(2302);
    const engine = new SimulationEngine({ seed: 2302 });
    const snap = engine.getSnapshot();

    const beforeMults = evaluateCorridorMarkets({
      state,
      routeStates: snap.routeStates,
      fleet: snap.fleet,
      companyReputation: 70,
      companyName: snap.company.name,
      currentDay: 2,
      rankLevel: 1,
    });
    const baseShare = state.corridorMarkets['mbare-cbd'].playerSharePct;

    const blitz = applyCompetitiveAction({
      state,
      routeId: 'mbare-cbd',
      actionId: 'service_blitz',
      currentDay: 2,
      hcoaMember: false,
    });
    expect(blitz.ok).toBe(true);

    const rankInv = applyCompetitiveAction({
      state,
      routeId: 'mbare-cbd',
      actionId: 'rank_access_invest',
      currentDay: 2,
      hcoaMember: false,
    });
    expect(rankInv.ok).toBe(true);

    const afterMults = evaluateCorridorMarkets({
      state,
      routeStates: snap.routeStates,
      fleet: snap.fleet,
      companyReputation: 70,
      companyName: snap.company.name,
      currentDay: 2,
      rankLevel: 2,
    });
    expect(state.corridorMarkets['mbare-cbd'].playerSharePct).toBeGreaterThan(baseShare);
    expect(afterMults['mbare-cbd']).toBeGreaterThanOrEqual(beforeMults['mbare-cbd']);

    // HCOA territory petition pushes rival off corridor when member
    const blockedPetition = applyCompetitiveAction({
      state,
      routeId: 'mbare-cbd',
      actionId: 'hcoa_territory_petition',
      currentDay: 2,
      hcoaMember: false,
    });
    expect(blockedPetition.ok).toBe(false);

    const rivalsBefore = state.operators.filter((o) => o.primaryRouteIds.includes('mbare-cbd')).length;
    const petitionOk = applyCompetitiveAction({
      state,
      routeId: 'mbare-cbd',
      actionId: 'hcoa_territory_petition',
      currentDay: 2,
      hcoaMember: true,
    });
    expect(petitionOk.ok).toBe(true);
    const rivalsAfter = state.operators.filter((o) => o.primaryRouteIds.includes('mbare-cbd')).length;
    expect(rivalsAfter).toBeLessThan(rivalsBefore);
  });

  it('triggers deterministic rival route invasions on profitable corridors and resolves cleanly', () => {
    const state = createInitialCompetitorMarketState(2303);
    const engine = new SimulationEngine({ seed: 2303 });
    const rs = engine.getSnapshot().routeStates.map((r) => ({
      ...r,
      owned: r.routeId === 'avondale-cbd' || r.owned,
      revenueToday: 420,
    }));

    let invaded = false;
    for (let day = 3; day <= 16; day += 1) {
      const headlines = runDailyCompetitorAdaptation({
        state,
        routeStates: rs,
        currentDay: day,
      });
      if (headlines.some((h) => h.includes('Route Invasion'))) {
        invaded = true;
        break;
      }
    }
    expect(invaded).toBe(true);
    expect(state.disputes.length).toBeGreaterThan(0);

    // Negotiating truce resolves active dispute cleanly
    const dispRoute = state.disputes[0].routeId;
    const truce = applyCompetitiveAction({
      state,
      routeId: dispRoute,
      actionId: 'negotiate_truce',
      currentDay: 10,
      hcoaMember: false,
    });
    expect(truce.ok).toBe(true);
    expect(state.disputes[0].resolved).toBe(true);
  });
});
