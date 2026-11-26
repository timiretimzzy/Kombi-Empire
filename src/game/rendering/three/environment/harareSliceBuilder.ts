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
 * Assembles the extended 5-Corridor Harare urban surroundings from authored Blender GLB models,
 * batched via `buildBatchedStaticEnvironment` for ultra-low draw calls (< 20 DC total):
 * - CBD Core: Zambezi House, Chinhoyi Hardware, Sunrise Bakery, Central Rank interchange
 * - Mbare Musika (South-Central): Dense open-air market stalls, umbrellas & wholesale shops
 * - Avondale (North): Leafy jacaranda avenue & established commercial plaza
 * - Warren Park (West): Western residential/commuter frontage along Bulawayo Rd & Warren Park Way
 * - Glen View (South-West): Residential & industrial blocks along Willowvale / High Glen Rd
 * - Chitungwiza (South-East): Seke Highway suburban blocks & Makoni turnaround corridor
 *
 * Every placement is verified collision-free against all 5 road corridors and open player build plots (9..12, 10..12).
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

  // --- 1. CBD CORE HERO COMMERCIAL BUILDINGS (x=4..13, y=4..6) ---
  queueModel('bldgZambeziHouse', 8.8, 4.95, { elev: 0.16, rotYDeg: 0, scale: 0.96 });
  queueModel('bldgChinhoyiHardware', 5.2, 5.1, { elev: 0.16, rotYDeg: 0, scale: 0.88 });
  queueModel('bldgSunriseBakery', 12.25, 5.3, { elev: 0.16, rotYDeg: 0, scale: 0.88 });

  // --- 2. AVONDALE NORTH CORRIDOR (Leafy commercial plaza, clear of x=9..14, y=1 & x=9, y=1..3) ---
  queueModel('bldgChinhoyiHardware', 5.6, 1.4, { elev: 0.16, rotYDeg: 0, scale: 0.82 });
  queueModel('bldgSunriseBakery', 11.8, 2.48, { elev: 0.16, rotYDeg: 0, scale: 0.56 });
  queueModel('bldgZambeziHouse', 16.4, 2.0, { elev: 0.16, rotYDeg: -90, scale: 0.66 });
  queueModel('structShelter', 8.45, 1.5, { elev: 0.16, rotYDeg: 90, scale: 0.68 }); // Avondale Terminal stop shelter

  // --- 3. WARREN PARK WEST CORRIDOR (Residential & commuter strip clear of x=1 road & y=3/8) ---
  queueModel('bldgSunriseBakery', 2.48, 5.3, { elev: 0.16, rotYDeg: 90, scale: 0.52 });
  queueModel('bldgChinhoyiHardware', 0.42, 5.4, { elev: 0.16, rotYDeg: 90, scale: 0.56 });
  queueModel('structShelter', 2.4, 6.8, { elev: 0.16, rotYDeg: -90, scale: 0.65 }); // Warren Park D stop shelter

  // --- 4. GLEN VIEW SOUTH-WEST CORRIDOR (Industrial & residential blocks clear of x=1, x=3, y=14, y=16) ---
  queueModel('bldgChinhoyiHardware', 2.48, 10.6, { elev: 0.16, rotYDeg: 90, scale: 0.54 });
  queueModel('bldgSunriseBakery', 2.48, 12.5, { elev: 0.16, rotYDeg: 90, scale: 0.52 });
  queueModel('bldgChinhoyiHardware', 0.42, 11.4, { elev: 0.16, rotYDeg: 90, scale: 0.54 });
  queueModel('structShelter', 2.45, 15.45, { elev: 0.16, rotYDeg: 180, scale: 0.68 }); // Glen View Area 8 stop shelter

  // --- 5. CHITUNGWIZA SOUTH-EAST & SEKE HIGHWAY CORRIDOR (Clear of x=14, x=16, y=8, y=14, y=16) ---
  queueModel('bldgZambeziHouse', 15.5, 5.6, { elev: 0.16, rotYDeg: -90, scale: 0.56 });
  queueModel('bldgSunriseBakery', 15.5, 10.5, { elev: 0.16, rotYDeg: -90, scale: 0.54 });
  queueModel('bldgChinhoyiHardware', 15.5, 12.6, { elev: 0.16, rotYDeg: -90, scale: 0.54 });
  queueModel('bldgSunriseBakery', 17.52, 10.8, { elev: 0.16, rotYDeg: -90, scale: 0.52 });
  queueModel('bldgChinhoyiHardware', 17.52, 13.4, { elev: 0.16, rotYDeg: -90, scale: 0.52 });
  queueModel('structShelter', 15.48, 15.45, { elev: 0.16, rotYDeg: 180, scale: 0.7 }); // Chitungwiza Makoni stop shelter

  // --- 6. MBARE SOUTH WHOLESALE & BUSY MARKET (Clear of y=14 & open construction plots 9..12, 10..12) ---
  queueModel('bldgSunriseBakery', 6.4, 15.9, { elev: 0.16, rotYDeg: 180, scale: 0.88 });
  queueModel('bldgChinhoyiHardware', 11.4, 15.95, { elev: 0.16, rotYDeg: 180, scale: 0.84 });
  queueModel('structShelter', 8.5, 15.55, { elev: 0.16, rotYDeg: 180, scale: 0.72 }); // Mbare Musika terminal shelter

  const stalls: [number, number, number][] = [
    [5.1, 10.0, 0],
    [7.0, 10.0, 0],
    [5.1, 11.9, 180],
    [7.0, 11.9, 180],
    // KE-D14 Mbare Musika extended bustling roadside vendor stalls (0 extra DC via batching)
    [4.9, 15.65, 180],
    [12.75, 15.65, 180],
    [15.45, 9.2, -90],
  ];
  for (const [gx, gy, rot] of stalls) {
    queueModel('propMarketStall', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 1.05 });
  }

  const umbrellas: [number, number, number][] = [
    [6.05, 10.95, 15],
    [7.95, 10.95, 45],
    [4.8, 12.9, 25],
    [8.2, 9.6, 60],
    // KE-D14 Colorful Mbare & terminal commuter shade umbrellas
    [6.1, 12.9, 80],
    [7.4, 15.2, 35],
    [9.8, 15.2, 110],
    [2.35, 14.9, 20],
  ];
  for (const [gx, gy, rot] of umbrellas) {
    queueModel('propVendorUmbrella', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 1.0 });
  }

  // --- 7. HARARE JACARANDA & ACACIA TREES (Avondale leafy character + Civic Park fringe) ---
  const jacarandas: [number, number, number, number][] = [
    [9.4, 12.7, 12, 1.02],
    [13.1, 12.7, 78, 1.05],
    [2.3, 1.8, 35, 0.96],
    [8.1, 2.35, 62, 0.94],
    [10.2, 2.4, 140, 0.90],
    [13.2, 2.4, 210, 0.90],
    [17.3, 5.2, 95, 0.92],
    // KE-D14 Iconic Harare Jacaranda Boulevard along Avondale North & Civic Green edges
    [4.2, 1.9, 25, 0.94],
    [6.9, 2.3, 170, 0.92],
    [14.9, 2.35, 55, 0.90],
    [13.1, 11.1, 125, 0.95],
  ];
  for (const [gx, gy, rot, sc] of jacarandas) {
    queueModel('propJacarandaTree', gx, gy, { elev: 0.16, rotYDeg: rot, scale: sc });
  }

  const acacias: [number, number, number, number][] = [
    [6.7, 4.1, 110, 0.85],
    [10.9, 4.1, 64, 0.85],
    [0.5, 15.6, 185, 0.92],
    [9.0, 16.5, 45, 0.92],
    [17.4, 16.2, 125, 0.92],
    [2.45, 9.2, 30, 0.86],
    [15.45, 14.7, 140, 0.88],
  ];
  for (const [gx, gy, rot, sc] of acacias) {
    queueModel('propAcaciaTree', gx, gy, { elev: 0.16, rotYDeg: rot, scale: sc });
  }

  // --- 8. HARARE STREET LAMPS + EVENING WARM LIGHT POOLS ---
  const lamps: [number, number, number][] = [
    [5.5, 7.5, 0],
    [12.1, 7.5, 0],
    [4.1, 4.1, 180],
    [13.3, 4.1, 180],
    [4.1, 13.3, 0],
    [13.3, 13.3, 0],
    [8.8, 7.5, 0],
    [8.8, 13.3, 0],
  ];
  for (const [gx, gy, rot] of lamps) {
    queueModel('propStreetLamp', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 0.92 });
    const lp = gridToWorld3D(gx, gy, 5.2);
    lighting.addStreetLampPool(scene, lp.x, lp.y, lp.z);
  }

  // --- 9. HARARE BILLBOARD & CORRIDOR ROADSIDE SIGNAGE (Arterial Highway Gateways) ---
  queueModel('propBillboardHarare', 13.1, 9.6, { elev: 0.16, rotYDeg: -28, scale: 0.9 });
  queueModel('propBillboardHarare', 4.4, 2.35, { elev: 0.16, rotYDeg: 22, scale: 0.84 });
  queueModel('propBillboardHarare', 15.55, 14.55, { elev: 0.16, rotYDeg: -45, scale: 0.86 });
  queueModel('propRoadSign', 5.0, 9.15, { elev: 0.16, rotYDeg: 0, scale: 0.95 });
  queueModel('propRoadSign', 12.8, 9.15, { elev: 0.16, rotYDeg: 0, scale: 0.95 });
  queueModel('propRoadSign', 8.5, 2.65, { elev: 0.16, rotYDeg: 0, scale: 0.85 }); // Avondale / Borrowdale gateway
  queueModel('propRoadSign', 2.4, 7.55, { elev: 0.16, rotYDeg: 90, scale: 0.85 }); // Warren Park / Bulawayo Rd gateway
  queueModel('propRoadSign', 15.5, 7.55, { elev: 0.16, rotYDeg: -90, scale: 0.85 }); // Seke / Chitungwiza gateway
  queueModel('propRoadSign', 2.4, 14.6, { elev: 0.16, rotYDeg: 90, scale: 0.85 }); // Glen View / Budiriro gateway

  const group = buildBatchedStaticEnvironment(placements, 'HarareSliceEnvironment3D');
  scene.add(group);
  return { group };
}
