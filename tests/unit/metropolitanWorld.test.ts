import { describe, expect, it } from 'vitest';
import { HARARE_ROUTES, getRouteById } from '../../src/game/routes/harareRoutes';
import {
  computeOffscreenLegDistanceKm,
  createInitialMetropolitanWorldState,
  getDistrictById,
  GREATER_HARARE_DISTRICTS,
  isDistrictUnlocked,
  METROPOLITAN_ZONES,
  unlockMetropolitanDistrict,
} from '../../src/game/world/metropolitanHarare';

describe('KE-D10 Greater Harare Metropolitan World', () => {
  it('defines 18 coherent Greater Harare districts across 4 progressive expansion zones', () => {
    expect(GREATER_HARARE_DISTRICTS).toHaveLength(18);
    expect(METROPOLITAN_ZONES).toHaveLength(4);

    // Every zone district exists in GREATER_HARARE_DISTRICTS
    const zoneDistrictSet = new Set(METROPOLITAN_ZONES.flatMap((z) => z.districtIds));
    expect(zoneDistrictSet.size).toBe(18);
    for (const d of GREATER_HARARE_DISTRICTS) {
      expect(zoneDistrictSet.has(d.id)).toBe(true);
      expect(d.mapX).toBeGreaterThanOrEqual(5);
      expect(d.mapX).toBeLessThanOrEqual(95);
      expect(d.mapY).toBeGreaterThanOrEqual(5);
      expect(d.mapY).toBeLessThanOrEqual(95);
    }

    // Geographic sanity: Borrowdale/Mount Pleasant are north of CBD; Chitungwiza/Glen View south; Kuwadzana west; Mabvuku east
    const cbd = getDistrictById('cbd')!;
    const borrowdale = getDistrictById('borrowdale')!;
    const chitungwiza = getDistrictById('chitungwiza')!;
    const kuwadzana = getDistrictById('kuwadzana')!;
    const mabvuku = getDistrictById('mabvuku')!;
    expect(borrowdale.mapY).toBeLessThan(cbd.mapY);
    expect(chitungwiza.mapY).toBeGreaterThan(cbd.mapY);
    expect(kuwadzana.mapX).toBeLessThan(cbd.mapX);
    expect(mabvuku.mapX).toBeGreaterThan(cbd.mapX);
  });

  it('expands Harare corridors to 16 routes while preserving all 5 original starter/Zone-1 IDs', () => {
    expect(HARARE_ROUTES).toHaveLength(16);
    for (const id of [
      'mbare-cbd',
      'glen-view-cbd',
      'chitungwiza-cbd',
      'warren-park-cbd',
      'avondale-cbd',
    ]) {
      expect(getRouteById(id)).toBeDefined();
    }
    // Verify offscreen distance computation distinguishes inner local_3d routes from long suburban highways
    expect(computeOffscreenLegDistanceKm(4.5)).toBe(0); // Mbare stays local_3d
    expect(computeOffscreenLegDistanceKm(24.0)).toBe(19.0); // Chitungwiza traverses 19 km off-screen highway
    expect(computeOffscreenLegDistanceKm(17.5)).toBe(12.5); // Borrowdale/Mabvuku traverse off-screen highway
  });

  it('enforces chapter, reputation, and cash gates when unlocking metropolitan districts', () => {
    const world = createInitialMetropolitanWorldState();
    expect(world.unlockedDistrictIds).toHaveLength(6); // Zone 1 unlocked Day 1
    expect(isDistrictUnlocked(world, 'mbare')).toBe(true);
    expect(isDistrictUnlocked(world, 'southerton')).toBe(false);
    expect(isDistrictUnlocked(world, 'borrowdale')).toBe(false);

    // Chapter gate blocks early unlock
    const blockedCh = unlockMetropolitanDistrict({
      state: world,
      districtId: 'southerton',
      availableCash: 5000,
      reputation: 80,
      currentChapter: 1,
    });
    expect(blockedCh.ok).toBe(false);

    // Reputation gate blocks low-rep unlock
    const blockedRep = unlockMetropolitanDistrict({
      state: world,
      districtId: 'southerton',
      availableCash: 5000,
      reputation: 40,
      currentChapter: 2,
    });
    expect(blockedRep.ok).toBe(false);

    // Cash gate blocks underfunded unlock
    const blockedCash = unlockMetropolitanDistrict({
      state: world,
      districtId: 'southerton',
      availableCash: 100,
      reputation: 70,
      currentChapter: 2,
    });
    expect(blockedCash.ok).toBe(false);

    // Valid unlock succeeds and prevents duplicate unlock
    const ok = unlockMetropolitanDistrict({
      state: world,
      districtId: 'southerton',
      availableCash: 5000,
      reputation: 70,
      currentChapter: 2,
    });
    expect(ok.ok).toBe(true);
    expect(ok.cost).toBeGreaterThan(0);
    expect(isDistrictUnlocked(world, 'southerton')).toBe(true);

    const dup = unlockMetropolitanDistrict({
      state: world,
      districtId: 'southerton',
      availableCash: 5000,
      reputation: 70,
      currentChapter: 2,
    });
    expect(dup.ok).toBe(false);
  });
});
