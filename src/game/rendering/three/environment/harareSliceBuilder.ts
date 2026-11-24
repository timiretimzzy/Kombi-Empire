import * as THREE from 'three';
import type { HarareLightingRig } from '../lighting/harareLighting';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { gridToWorld3D } from '../coords';

export interface BuiltEnvironmentRefs {
  group: THREE.Group;
  rankHitRoot: THREE.Object3D;
}

/**
 * Assembles the Gate A Harare Vertical Slice in Three.js from authored Blender GLB models:
 * - Landmark Harare Central Commuter Rank (selectable via Raycaster)
 * - 3 visually distinct Harare commercial buildings (Zambezi House, Chinhoyi Hardware & Spares,
 *   Sunrise Bakery & Mobile-Money Corner) plus supporting district perimeter architecture
 * - Mbare Musika market stalls, striped vendor umbrellas, blooming jacaranda trees,
 *   acacia/msasa trees, street lamps with evening point-light pools, Harare billboard, & road signs.
 */
export function buildHarareSliceEnvironment(
  scene: THREE.Scene,
  assets: LoadedAssetBundle,
  lighting: HarareLightingRig
): BuiltEnvironmentRefs {
  const group = new THREE.Group();
  group.name = 'HarareSliceEnvironment3D';

  const placeModel = (
    key: keyof LoadedAssetBundle['models'],
    gx: number,
    gy: number,
    opts?: {
      elev?: number;
      rotYDeg?: number;
      scale?: number;
      name?: string;
      selectableKind?: 'rank';
      selectableId?: string;
    }
  ): THREE.Object3D => {
    const clone = assets.models[key].scene.clone(true);
    const pos = gridToWorld3D(gx, gy, opts?.elev ?? 0.16);
    clone.position.copy(pos);
    if (opts?.rotYDeg) {
      clone.rotation.y = THREE.MathUtils.degToRad(opts.rotYDeg);
    }
    if (opts?.scale) {
      clone.scale.setScalar(opts.scale);
    }
    if (opts?.name) {
      clone.name = opts.name;
    }
    if (opts?.selectableKind) {
      clone.traverse((child) => {
        child.userData.selectableKind = opts.selectableKind;
        child.userData.selectableId = opts.selectableId;
      });
    }
    group.add(clone);
    return clone;
  };

  // --- 1. HERO LANDMARK: Harare Central Commuter Rank (North edge of y=8 apron) ---
  // Blender model has platform front (-Y in Blender -> +Z in Three.js) facing South toward road apron!
  const rankHitRoot = placeModel('harareCentralRank', 8.5, 6.95, {
    elev: 0.02,
    rotYDeg: 0,
    name: 'Landmark_HarareCentralRank',
    selectableKind: 'rank',
    selectableId: 'rank-harare-central',
  });

  // --- 2. THREE DISTINCT HERO COMMERCIAL BUILDINGS (Gate A Architectural Showcase) ---
  // A. Zambezi House (4-story Harare CBD modernist commercial block behind the Rank)
  placeModel('bldgZambeziHouse', 8.8, 4.95, {
    elev: 0.16,
    rotYDeg: 0,
    scale: 0.96,
    name: 'Hero_ZambeziHouse',
  });

  // B. Chinhoyi Hardware & Spares (2-story red-terracotta Harare brick retail building, West of Rank)
  placeModel('bldgChinhoyiHardware', 5.2, 5.1, {
    elev: 0.16,
    rotYDeg: 0,
    scale: 0.88,
    name: 'Hero_ChinhoyiHardware',
  });

  // C. Sunrise Bakery & Mobile-Money Corner (Ochre corner bakery + EcoCash kiosk, East of Rank)
  placeModel('bldgSunriseBakery', 12.25, 5.3, {
    elev: 0.16,
    rotYDeg: 0,
    scale: 0.88,
    name: 'Hero_SunriseBakery',
  });

  // --- Supporting Harare District Framing Buildings (using rotated variations around perimeter) ---
  placeModel('bldgZambeziHouse', 15.8, 5.6, { elev: 0.16, rotYDeg: -90, scale: 0.78 });
  placeModel('bldgChinhoyiHardware', 1.4, 5.4, { elev: 0.16, rotYDeg: 90, scale: 0.82 });
  placeModel('bldgSunriseBakery', 15.6, 11.4, { elev: 0.16, rotYDeg: -90, scale: 0.86 });
  placeModel('bldgChinhoyiHardware', 1.5, 11.2, { elev: 0.16, rotYDeg: 90, scale: 0.84 });
  placeModel('bldgSunriseBakery', 6.4, 15.8, { elev: 0.16, rotYDeg: 180, scale: 0.90 });
  placeModel('bldgChinhoyiHardware', 11.4, 15.9, { elev: 0.16, rotYDeg: 180, scale: 0.86 });
  placeModel('bldgChinhoyiHardware', 5.5, 1.4, { elev: 0.16, rotYDeg: 0, scale: 0.84 });
  placeModel('bldgSunriseBakery', 12.2, 1.5, { elev: 0.16, rotYDeg: 0, scale: 0.88 });

  // --- 3. MBARE MUSIKA OPEN-AIR MARKET STALLS & STRIPED VENDOR UMBRELLAS (South-West Inner Block) ---
  const stalls: [number, number, number][] = [
    [5.1, 10.0, 0],
    [7.0, 10.0, 0],
    [5.1, 11.9, 180],
    [7.0, 11.9, 180],
  ];
  for (const [gx, gy, rot] of stalls) {
    placeModel('propMarketStall', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 1.05 });
  }

  const umbrellas: [number, number, number][] = [
    [6.05, 10.95, 15],
    [7.95, 10.95, 45],
    [4.8, 12.9, 25],
    [8.2, 9.6, 60],
  ];
  for (const [gx, gy, rot] of umbrellas) {
    placeModel('propVendorUmbrella', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 1.0 });
  }

  // --- 4. SIGNATURE HARARE BLOOMING JACARANDA & FLAT-TOPPED ACACIA TREES ---
  const jacarandas: [number, number, number, number][] = [
    [9.8, 10.4, 12, 1.08],
    [11.9, 10.9, 78, 1.12],
    [10.4, 12.4, 145, 0.98],
    [2.0, 2.0, 35, 1.05],
    [15.6, 2.0, 95, 1.10],
    [1.8, 15.6, 210, 1.04],
  ];
  for (const [gx, gy, rot, sc] of jacarandas) {
    placeModel('propJacarandaTree', gx, gy, { elev: 0.16, rotYDeg: rot, scale: sc });
  }

  const acacias: [number, number, number, number][] = [
    [12.4, 12.4, 22, 1.05],
    [6.7, 4.1, 110, 0.85],
    [10.9, 4.1, 64, 0.85],
    [15.6, 15.6, 185, 1.05],
    [9.0, 15.8, 45, 0.95],
  ];
  for (const [gx, gy, rot, sc] of acacias) {
    placeModel('propAcaciaTree', gx, gy, { elev: 0.16, rotYDeg: rot, scale: sc });
  }

  // --- 5. HARARE STREET LAMPS + EVENING WARM LIGHT POOLS ---
  const lamps: [number, number, number][] = [
    [5.5, 7.5, 0],
    [12.1, 7.5, 0],
    [3.8, 3.8, 180],
    [13.3, 3.8, 180],
    [3.8, 13.3, 0],
    [13.3, 13.3, 0],
  ];
  for (const [gx, gy, rot] of lamps) {
    placeModel('propStreetLamp', gx, gy, { elev: 0.16, rotYDeg: rot, scale: 0.92 });
    const lp = gridToWorld3D(gx, gy, 5.2);
    lighting.addStreetLampPool(scene, lp.x, lp.y, lp.z);
  }

  // --- 6. HARARE STREET BILLBOARD & MBARE-CBD ROAD DIRECTIONAL SIGNS ---
  placeModel('propBillboardHarare', 11.4, 9.65, { elev: 0.16, rotYDeg: 32, scale: 0.92 });
  placeModel('propRoadSign', 5.0, 9.15, { elev: 0.16, rotYDeg: 0, scale: 0.95 });
  placeModel('propRoadSign', 12.8, 9.15, { elev: 0.16, rotYDeg: 0, scale: 0.95 });

  scene.add(group);
  return { group, rankHitRoot };
}
