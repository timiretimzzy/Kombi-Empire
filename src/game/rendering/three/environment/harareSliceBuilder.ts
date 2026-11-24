import * as THREE from 'three';
import type { HarareLightingRig } from '../lighting/harareLighting';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { gridToWorld3D } from '../coords';
import {
  buildBatchedStaticEnvironment,
  type StaticModelPlacement,
} from './staticEnvironmentBatcher';

export interface BuiltEnvironmentRefs {
  group: THREE.Group;
}

/**
 * Assembles the Harare Vertical Slice static urban surroundings from authored Blender GLB models,
 * batched via `buildBatchedStaticEnvironment` for ultra-low draw calls (< 20 DC for all 40+ static assets):
 * - 3 visually distinct Harare commercial buildings + perimeter district architecture
 * - Mbare Musika market stalls, striped vendor umbrellas, refined blooming jacaranda trees,
 *   acacia trees, street lamps with evening point-light pools, Harare billboard & road signs.
 *
 * Note: The Central Commuter Rank (Level 1 / 2 / 3) and player-built structures are dynamically
 * mounted by `ConstructionRenderer3D` so upgrades & builds visibly transform the world live.
 */
export function buildHarareSliceEnvironment(
  scene: THREE.Scene,
  assets: LoadedAssetBundle,
  lighting: HarareLightingRig
): BuiltEnvironmentRefs {
  const placements: StaticModelPlacement[] = [];

  const queueModel = (
    key: keyof LoadedAssetBundle['models'],
    gx: number,
    gy: number,
    opts?: { elev?: number; rotYDeg?: number; scale?: number }
  ) => {
    placements.push({
      sourceRoot: assets.models[key].scene,
      position: gridToWorld3D(gx, gy, opts?.elev ?? 0.16),
      rotYDeg: opts?.rotYDeg ?? 0,
      scale: opts?.scale ?? 1,
    });
  };

  // --- 1. THREE DISTINCT HERO COMMERCIAL BUILDINGS ---
  queueModel('bldgZambeziHouse', 8.8, 4.95, { elev: 0.16, rotYDeg: 0, scale: 0.96 });
  queueModel('bldgChinhoyiHardware', 5.2, 5.1, { elev: 0.16, rotYDeg: 0, scale: 0.88 });
  queueModel('bldgSunriseBakery', 12.25, 5.3, { elev: 0.16, rotYDeg: 0, scale: 0.88 });

  // --- Supporting Harare District Framing Buildings ---
  queueModel('bldgZambeziHouse', 15.8, 5.6, { elev: 0.16, rotYDeg: -90, scale: 0.78 });
  queueModel('bldgChinhoyiHardware', 1.4, 5.4, { elev: 0.16, rotYDeg: 90, scale: 0.82 });
  queueModel('bldgSunriseBakery', 15.6, 11.4, { elev: 0.16, rotYDeg: -90, scale: 0.86 });
  queueModel('bldgChinhoyiHardware', 1.5, 11.2, { elev: 0.16, rotYDeg: 90, scale: 0.84 });
  queueModel('bldgSunriseBakery', 6.4, 15.8, { elev: 0.16, rotYDeg: 180, scale: 0.90 });
  queueModel('bldgChinhoyiHardware', 11.4, 15.9, { elev: 0.16, rotYDeg: 180, scale: 0.86 });
  queueModel('bldgChinhoyiHardware', 5.5, 1.4, { elev: 0.16, rotYDeg: 0, scale: 0.84 });
  queueModel('bldgSunriseBakery', 12.2, 1.5, { elev: 0.16, rotYDeg: 0, scale: 0.88 });

  // --- 2. MBARE MUSIKA MARKET STALLS & STRIPED VENDOR UMBRELLAS (West half of inner block; East half kept open for player construction!) ---
  const stalls: [number, number, number][] = [
    [5.1, 10.0, 0],
    [7.0, 10.0, 0],
    [5.1, 11.9, 180],
    [7.0, 11.9, 180],
  ];
  for (const [gx, gy, rot] of stalls) {
    queueModel('propMarketStall', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 1.05 });
  }

  const umbrellas: [number, number, number][] = [
    [6.05, 10.95, 15],
    [7.95, 10.95, 45],
    [4.8, 12.9, 25],
    [8.2, 9.6, 60],
  ];
  for (const [gx, gy, rot] of umbrellas) {
    queueModel('propVendorUmbrella', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 1.0 });
  }

  // --- 3. REFINED HARARE BLOOMING JACARANDA & FLAT-TOPPED ACACIA TREES ---
  // Note: Tiles (9..13, 10..12) intentionally leave open buildable civic/development plots for player workshops, offices & kiosks!
  const jacarandas: [number, number, number, number][] = [
    [9.4, 12.7, 12, 1.02],
    [13.1, 12.7, 78, 1.05],
    [2.0, 2.0, 35, 1.02],
    [15.6, 2.0, 95, 1.08],
    [1.8, 15.6, 210, 1.02],
  ];
  for (const [gx, gy, rot, sc] of jacarandas) {
    queueModel('propJacarandaTree', gx, gy, { elev: 0.16, rotYDeg: rot, scale: sc });
  }

  const acacias: [number, number, number, number][] = [
    [6.7, 4.1, 110, 0.85],
    [10.9, 4.1, 64, 0.85],
    [15.6, 15.6, 185, 1.02],
    [9.0, 15.8, 45, 0.94],
  ];
  for (const [gx, gy, rot, sc] of acacias) {
    queueModel('propAcaciaTree', gx, gy, { elev: 0.16, rotYDeg: rot, scale: sc });
  }

  // --- 4. HARARE STREET LAMPS + EVENING WARM LIGHT POOLS ---
  const lamps: [number, number, number][] = [
    [5.5, 7.5, 0],
    [12.1, 7.5, 0],
    [3.8, 3.8, 180],
    [13.3, 3.8, 180],
    [3.8, 13.3, 0],
    [13.3, 13.3, 0],
  ];
  for (const [gx, gy, rot] of lamps) {
    queueModel('propStreetLamp', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 0.92 });
    const lp = gridToWorld3D(gx, gy, 5.2);
    lighting.addStreetLampPool(scene, lp.x, lp.y, lp.z);
  }

  // --- 5. HARARE STREET BILLBOARD & ROAD DIRECTIONAL SIGNS ---
  queueModel('propBillboardHarare', 13.1, 9.6, { elev: 0.16, rotYDeg: -28, scale: 0.9 });
  queueModel('propRoadSign', 5.0, 9.15, { elev: 0.16, rotYDeg: 0, scale: 0.95 });
  queueModel('propRoadSign', 12.8, 9.15, { elev: 0.16, rotYDeg: 0, scale: 0.95 });

  const group = buildBatchedStaticEnvironment(placements, 'HarareSliceEnvironment3D');
  scene.add(group);
  return { group };
}
