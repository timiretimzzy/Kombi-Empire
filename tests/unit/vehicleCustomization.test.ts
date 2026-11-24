import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { getVehicleArchetype } from '../../src/game/vehicles/catalog';
import {
  computeEffectiveVehicleStats,
  DEFAULT_INSTALLED_COMPONENTS,
  isComponentCompatible,
  PAINT_LIVERY_PRESETS,
} from '../../src/game/vehicles/components';
import {
  computeRepairCost,
  computeVehicleResaleValue,
} from '../../src/game/vehicles/garage';

describe('KE-D1 Modular Vehicle Customization & Garage Economics', () => {
  it('enforces generation compatibility rules for modular components', () => {
    expect(isComponentCompatible('eng_turbo_diesel', 'old_hiace')).toBe(false);
    expect(isComponentCompatible('eng_turbo_diesel', 'standard_hiace')).toBe(true);
    expect(isComponentCompatible('eng_turbo_diesel', 'newer_hiace')).toBe(true);
    expect(isComponentCompatible('wheel_alloy_5spoke', 'old_hiace')).toBe(true);
    expect(isComponentCompatible('roof_expedition_rack', 'old_hiace')).toBe(true);
  });

  it('recalculates derived vehicle stats accurately when upgrades are installed', () => {
    const arch = getVehicleArchetype('standard_hiace');
    const stock = computeEffectiveVehicleStats(arch, DEFAULT_INSTALLED_COMPONENTS);
    const upgraded = computeEffectiveVehicleStats(arch, {
      ...DEFAULT_INSTALLED_COMPONENTS,
      engine: 'eng_turbo_diesel',
      suspension: 'susp_comfort_air',
      wheels: 'wheel_premium_bitone',
      roof: 'roof_expedition_rack',
      interior: 'int_executive_leather',
    });

    expect(upgraded.capacity).toBe(stock.capacity + 1);
    expect(upgraded.speedTilesPerSimMin).toBeGreaterThan(stock.speedTilesPerSimMin * 1.15);
    expect(upgraded.reliability).toBeGreaterThan(stock.reliability);
    expect(upgraded.comfort).toBeGreaterThan(stock.comfort + 0.3);
    expect(upgraded.wearMultiplier).toBeLessThan(stock.wearMultiplier);
    expect(upgraded.revenueMultiplier).toBeGreaterThan(1.15);
  });

  it('buys, installs, prevents duplicate charging on re-equip, and updates company cash', () => {
    const engine = new SimulationEngine();
    const initialCash = engine.getSnapshot().company.finances.cash;

    // Install Deep-Dish Chrome Alloys ($380 + $60 = $440) on kombi-1
    const res1 = engine.buyAndInstallVehicleComponent('kombi-1', 'wheel_alloy_5spoke');
    expect(res1.ok).toBe(true);
    if (res1.ok) {
      expect(res1.cost).toBe(440);
    }
    expect(engine.getSnapshot().company.finances.cash).toBe(initialCash - 440);
    expect(engine.getVehicleById('kombi-1')?.installedComponents.wheels).toBe(
      'wheel_alloy_5spoke'
    );

    // Swap back to owned stock steel rims for $0
    const resSwapBack = engine.buyAndInstallVehicleComponent('kombi-1', 'wheel_steel');
    expect(resSwapBack.ok).toBe(true);
    if (resSwapBack.ok) {
      expect(resSwapBack.cost).toBe(0);
    }

    // Re-equip already-owned chrome alloys for $0 (no duplicate billing!)
    const resReequip = engine.buyAndInstallVehicleComponent('kombi-1', 'wheel_alloy_5spoke');
    expect(resReequip.ok).toBe(true);
    if (resReequip.ok) {
      expect(resReequip.cost).toBe(0);
      expect(resReequip.data?.alreadyOwned).toBe(true);
    }
    expect(engine.getSnapshot().company.finances.cash).toBe(initialCash - 440);

    // Incompatible turbo engine rejected cleanly on Old HiAce
    const badEngine = engine.buyAndInstallVehicleComponent('kombi-1', 'eng_turbo_diesel');
    expect(badEngine.ok).toBe(false);
  });

  it('applies custom paint liveries, supports buying/selling kombis, and applies workshop repair discount', () => {
    const engine = new SimulationEngine();
    const preset = PAINT_LIVERY_PRESETS[5]; // Midnight Navy VIP ($260)
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const paintRes = engine.customizeVehiclePaint(
      'kombi-2',
      preset.primaryColor,
      preset.stripeColor,
      preset.accentColor,
      preset.id
    );
    expect(paintRes.ok).toBe(true);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore - preset.cost);
    expect(engine.getVehicleById('kombi-2')?.customization.primaryColor).toBe(
      preset.primaryColor
    );

    // Buy a 4th kombi (Old HiAce $2,400)
    const buyRes = engine.buyVehicle('old_hiace', 'mbare-cbd', 'Mbare Hustler #4');
    expect(buyRes.ok).toBe(true);
    expect(engine.getSnapshot().fleet).toHaveLength(4);

    // Resale value reflects condition & upgrades, and selling refunds cash
    const bought = buyRes.ok ? buyRes.data! : null;
    expect(bought).not.toBeNull();
    const expectedResale = computeVehicleResaleValue(bought!);
    expect(expectedResale).toBeGreaterThan(1000);

    const cashBeforeSell = engine.getSnapshot().company.finances.cash;
    const sellRes = engine.sellVehicle(bought!.id);
    expect(sellRes.ok).toBe(true);
    expect(engine.getSnapshot().fleet).toHaveLength(3);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBeforeSell + expectedResale);

    // Repair discount comparison with vs without operational Maintenance Workshop
    const v = engine.getVehicleById('kombi-1')!;
    v.condition = 70;
    const fullRepair = computeRepairCost(v, false);
    const workshopRepair = computeRepairCost(v, true);
    expect(workshopRepair).toBeLessThan(fullRepair);
    expect(workshopRepair).toBeCloseTo(fullRepair * 0.75, 1);
  });
});
