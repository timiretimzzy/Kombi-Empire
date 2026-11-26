import { describe, expect, it } from 'vitest';
import {
  advanceDailyZimbabweChaos,
  createInitialZimbabweChaosState,
  getHarareSeasonForDay,
  maybeTriggerZimbabweIncident,
  resolveZimbabweIncident,
  restockSmallChangeFloat,
  setFuelPurchasingSource,
} from '../../src/game/operations/zimbabweChaosEngine';

describe('KE-D24 Zimbabwean Operating Chaos, Seasonality, Roads, Fuel & Currency', () => {
  it('models Harare monthly seasonality accurately (School Opening, Rainy Spell, Mid-Month Lull, Month-End Payday)', () => {
    expect(getHarareSeasonForDay(1).id).toBe('school_opening');
    expect(getHarareSeasonForDay(1).demandMultiplier).toBeGreaterThan(1.1);
    expect(getHarareSeasonForDay(13).id).toBe('rainy_downpour');
    expect(getHarareSeasonForDay(13).rainyWeather).toBe(true);
    expect(getHarareSeasonForDay(18).id).toBe('mid_month_lull');
    expect(getHarareSeasonForDay(27).id).toBe('month_end_payday');
    expect(getHarareSeasonForDay(27).demandMultiplier).toBeGreaterThan(1.2);
  });

  it('tracks corridor road surfaces, fuel station choices, and USD/ZiG small-change float cleanly', () => {
    const state = createInitialZimbabweChaosState(2401);
    expect(state.roadConditions['glen-view-cbd'].surface).toBe('potholed');

    // Depot bowser gated by ownership
    const blocked = setFuelPurchasingSource(state, 'depot_bowser', false);
    expect(blocked.ok).toBe(false);
    const allowed = setFuelPurchasingSource(state, 'depot_bowser', true);
    expect(allowed.ok).toBe(true);

    // Advance several days -> small-change float drains & restock restores
    for (let d = 2; d <= 14; d += 1) {
      advanceDailyZimbabweChaos({
        state,
        currentDay: d,
        hasBulkFuelBowser: false,
        fleetCount: 4,
      });
    }
    expect(state.currency.changeFloatRemaining).toBeLessThan(25);
    expect(state.currency.boardingEfficiencyMult).toBeLessThan(1.0);

    const restock = restockSmallChangeFloat(state);
    expect(restock.cost).toBe(35);
    expect(state.currency.changeFloatRemaining).toBe(100);
    expect(state.currency.boardingEfficiencyMult).toBeGreaterThanOrEqual(1.0);
  });

  it('triggers contextual Zimbabwean decisions (both challenges and positive moments) and applies Security Gate mitigation', () => {
    const stateUnguarded = createInitialZimbabweChaosState(2402);
    const theft = maybeTriggerZimbabweIncident({
      state: stateUnguarded,
      dtSimMinutes: 300,
      currentDay: 4,
      timeText: '08:30',
      hasSecurityGate: false,
      hasWorkshop: false,
      hasBulkFuelBowser: false,
      forceTemplateId: 'zim_overnight_mirror_theft',
    });
    expect(theft?.isPositive).toBe(false);
    const res1 = resolveZimbabweIncident(stateUnguarded, 'replace_parts');
    expect(res1.ok).toBe(true);
    expect(res1.choice?.cashDelta).toBe(-95);

    const stateGuarded = createInitialZimbabweChaosState(2403);
    const foiled = maybeTriggerZimbabweIncident({
      state: stateGuarded,
      dtSimMinutes: 300,
      currentDay: 4,
      timeText: '08:30',
      hasSecurityGate: true,
      hasWorkshop: true,
      hasBulkFuelBowser: true,
      forceTemplateId: 'zim_overnight_mirror_theft',
    });
    expect(foiled?.isPositive).toBe(true);
    expect(foiled?.title).toContain('Foiled');

    const positiveHonest = maybeTriggerZimbabweIncident({
      state: createInitialZimbabweChaosState(2404),
      dtSimMinutes: 300,
      currentDay: 5,
      timeText: '11:00',
      hasSecurityGate: false,
      hasWorkshop: false,
      hasBulkFuelBowser: false,
      forceTemplateId: 'zim_positive_honest_crew',
    });
    expect(positiveHonest?.isPositive).toBe(true);
  });
});
