import { describe, expect, it } from 'vitest';
import { getStructureDefinition, RANK_LEVEL_SPECS } from '../../src/game/construction/catalog';
import { getRotatedFootprint } from '../../src/game/construction/manager';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-D1 World Construction, Collision Validation & Rank Progression', () => {
  it('rotates rectangular structure footprints accurately across 0/90/180/270 degrees', () => {
    const shelter = getStructureDefinition('passenger_shelter')!;
    expect(shelter.footprintWidth).toBe(2);
    expect(shelter.footprintDepth).toBe(1);

    expect(getRotatedFootprint(shelter, 0)).toEqual({ width: 2, depth: 1 });
    expect(getRotatedFootprint(shelter, 90)).toEqual({ width: 1, depth: 2 });
    expect(getRotatedFootprint(shelter, 180)).toEqual({ width: 2, depth: 1 });
    expect(getRotatedFootprint(shelter, 270)).toEqual({ width: 1, depth: 2 });
  });

  it('rejects invalid placements on roads, static rank/buildings, out-of-bounds, and overlapping plots', () => {
    const engine = new SimulationEngine();

    // Roadway tile (y = 8 is road_h / rank_apron)
    const onRoad = engine.validatePlacement('commuter_kiosk', 5, 8, 0);
    expect(onRoad.valid).toBe(false);

    // Central Rank footprint (x=5..11, y=6..7)
    const onRank = engine.validatePlacement('commuter_kiosk', 8, 7, 0);
    expect(onRank.valid).toBe(false);

    // Out of bounds
    const oob = engine.validatePlacement('maintenance_workshop', 17, 17, 0);
    expect(oob.valid).toBe(false);

    // Valid open Harare plot (10, 10) for 2x2 Maintenance Workshop
    const validWorkshop = engine.validatePlacement('maintenance_workshop', 10, 10, 0);
    expect(validWorkshop.valid).toBe(true);
    expect(validWorkshop.totalCost).toBe(1400);

    // Construct workshop and verify overlapping plot is now rejected
    const built = engine.constructStructure('maintenance_workshop', 10, 10, 0);
    expect(built.ok).toBe(true);

    const overlap = engine.validatePlacement('commuter_kiosk', 11, 11, 0);
    expect(overlap.valid).toBe(false);
  });

  it('transitions structures from under_construction to operational, supports upgrade & demolish refund', () => {
    const engine = new SimulationEngine();
    const cashStart = engine.getSnapshot().company.finances.cash;

    const res = engine.constructStructure('maintenance_workshop', 10, 10, 0);
    expect(res.ok).toBe(true);
    const id = res.ok ? res.data!.instanceId : '';

    expect(engine.getSnapshot().company.finances.cash).toBe(cashStart - 1400);
    expect(engine.getSnapshot().placedStructures[0].state).toBe('under_construction');
    expect(engine.getSnapshot().constructionBonuses.hasMaintenanceWorkshop).toBe(false);

    // Cannot upgrade while still under construction
    expect(engine.upgradePlacedStructure(id).ok).toBe(false);

    // Advance simulation until construction finishes (buildDurationSimMinutes = 30)
    engine.setSpeed(4);
    for (let i = 0; i < 60; i += 1) {
      engine.tick(0.2);
    }

    const afterBuild = engine.getSnapshot();
    const workshop = afterBuild.placedStructures.find((s) => s.instanceId === id)!;
    expect(workshop.state).toBe('operational');
    expect(afterBuild.constructionBonuses.hasMaintenanceWorkshop).toBe(true);
    expect(afterBuild.constructionBonuses.repairDiscountRatio).toBe(0.25);

    // Upgrade to Level 2 Fleet Mechanical Centre ($1,100)
    const upRes = engine.upgradePlacedStructure(id);
    expect(upRes.ok).toBe(true);
    expect(engine.getSnapshot().constructionBonuses.repairDiscountRatio).toBe(0.4);

    // Demolish structure & verify salvage refund
    const cashBeforeDemo = engine.getSnapshot().company.finances.cash;
    const demoRes = engine.demolishStructure(id);
    expect(demoRes.ok).toBe(true);
    expect(engine.getSnapshot().placedStructures).toHaveLength(0);
    expect(engine.getSnapshot().company.finances.cash).toBeGreaterThan(cashBeforeDemo);
  });

  it('upgrades Harare Central Rank from Level 1 -> Level 2 -> Level 3 with capacity & speed boosts', () => {
    const engine = new SimulationEngine();
    expect(engine.getRank().level).toBe(1);
    expect(engine.getRank().maxQueuePerBay).toBe(RANK_LEVEL_SPECS[1].maxQueuePerBay);
    expect(engine.getRank().boardingSpeedMultiplier).toBe(1.0);

    // Upgrade to Level 2 ($1,200)
    const cash1 = engine.getSnapshot().company.finances.cash;
    const u2 = engine.upgradeCentralRank();
    expect(u2.ok).toBe(true);
    expect(engine.getRank().level).toBe(2);
    expect(engine.getRank().maxQueuePerBay).toBe(RANK_LEVEL_SPECS[2].maxQueuePerBay);
    expect(engine.getRank().boardingSpeedMultiplier).toBe(1.35);
    expect(engine.getSnapshot().company.finances.cash).toBe(cash1 - 1200);

    // Upgrade to Level 3 ($2,800)
    const cash2 = engine.getSnapshot().company.finances.cash;
    const u3 = engine.upgradeCentralRank();
    expect(u3.ok).toBe(true);
    expect(engine.getRank().level).toBe(3);
    expect(engine.getRank().maxQueuePerBay).toBe(RANK_LEVEL_SPECS[3].maxQueuePerBay);
    expect(engine.getRank().boardingSpeedMultiplier).toBe(1.75);
    expect(engine.getSnapshot().company.finances.cash).toBe(cash2 - 2800);

    // Cannot upgrade beyond Level 3
    const u4 = engine.upgradeCentralRank();
    expect(u4.ok).toBe(false);
  });

  it('KE-D16: builds Bulk Fuel Bowser, Wash Bay & Crew Lounge with real fuel, wear & morale bonuses', () => {
    const engine = new SimulationEngine({ seed: 1616 });
    const builtBowser = engine.constructStructure('fuel_bowser', 9, 10, 0);
    const builtWash = engine.constructStructure('wash_bay', 11, 10, 0);
    const builtLounge = engine.constructStructure('crew_lounge', 9, 11, 0);
    expect(builtBowser.ok && builtWash.ok && builtLounge.ok).toBe(true);

    engine.setSpeed(4);
    for (let i = 0; i < 60; i += 1) engine.tick(0.2);

    const bonuses = engine.getConstructionBonuses();
    expect(bonuses.fuelDiscountRatio).toBe(0.14);
    expect(bonuses.wearReductionRatio).toBe(0.1);
    expect(bonuses.crewMoraleDailyBonus).toBe(4);
    expect(bonuses.dailyReputationPolish).toBe(1.2);

    // Upgrade Fuel Bowser to L2 (-24% fuel discount)
    if (builtBowser.ok && builtBowser.data) {
      const up = engine.upgradePlacedStructure(builtBowser.data.instanceId);
      expect(up.ok).toBe(true);
      expect(engine.getConstructionBonuses().fuelDiscountRatio).toBe(0.24);
    }
  });
});
