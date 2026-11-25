import * as THREE from 'three';
import { HARARE_GRID_SIZE, type HarareMapData } from '../../../simulation/harareMap';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { gridToWorld3D, TILE_METERS } from '../coords';

/**
 * Constructs textured 3D road geometry, raised sidewalks & kerbs, Mbare market ground,
 * red-earth verges, zebra crossings, sculpted yellow/black speed humps, bay road boxes,
 * and the Harare earth-strata plinth.
 * All repeating markings, crosswalks, humps, and bay borders use InstancedMesh for ~10 total draw calls.
 */
export function buildHarareGround3D(
  scene: THREE.Scene,
  map: HarareMapData,
  assets: LoadedAssetBundle
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HarareGround3D';

  const totalMeters = HARARE_GRID_SIZE * TILE_METERS; // 72m x 72m

  // 1. Deep Zimbabwean Red-Earth Diorama Slab Base
  const slabGeo = new THREE.BoxGeometry(totalMeters + 0.6, 2.8, totalMeters + 0.6);
  const slabMat = new THREE.MeshStandardMaterial({
    color: '#7A3E2A',
    roughness: 0.94,
    metalness: 0.0,
  });
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.position.set(0, -1.42, 0);
  slab.receiveShadow = true;
  group.add(slab);

  // 2. Base Asphalt Road Bed covering entire district at Y = 0
  const asphaltTex = assets.textures.asphalt.clone();
  asphaltTex.needsUpdate = true;
  asphaltTex.repeat.set(16, 16);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const roadPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(totalMeters, totalMeters),
    asphaltMat
  );
  roadPlane.rotation.x = -Math.PI / 2;
  roadPlane.position.y = 0.0;
  roadPlane.receiveShadow = true;
  group.add(roadPlane);

  // 3. Textured Raised Blocks (Sidewalks, Civic Grass Park, Mbare Red-Earth Market, Red-Earth Verges)
  const sidewalkTex = assets.textures.sidewalk.clone();
  sidewalkTex.needsUpdate = true;
  sidewalkTex.repeat.set(2, 2);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.85,
  });

  const marketTex = assets.textures.marketEarth.clone();
  marketTex.needsUpdate = true;
  marketTex.repeat.set(2, 2);
  const marketMat = new THREE.MeshStandardMaterial({
    map: marketTex,
    roughness: 0.92,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    color: '#558249',
    roughness: 0.92,
  });

  const redEarthMat = new THREE.MeshStandardMaterial({
    map: marketTex,
    color: '#B56B4E',
    roughness: 0.95,
  });

  const plazaTex = assets.textures.rankPlaza.clone();
  plazaTex.needsUpdate = true;
  plazaTex.repeat.set(2, 2);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: plazaTex,
    roughness: 0.84,
  });

  const tileGeo = new THREE.BoxGeometry(TILE_METERS, 0.16, TILE_METERS);
  const buckets: Record<'sidewalk' | 'grass' | 'red_earth' | 'market_ground' | 'plaza', THREE.Matrix4[]> = {
    sidewalk: [],
    grass: [],
    red_earth: [],
    market_ground: [],
    plaza: [],
  };

  const isRoadTile = (t: string) =>
    t === 'road_h' ||
    t === 'road_v' ||
    t === 'road_minor_h' ||
    t === 'road_minor_v' ||
    t === 'road_cross' ||
    t === 'rank_apron';

  for (let y = 0; y < map.gridSize; y += 1) {
    for (let x = 0; x < map.gridSize; x += 1) {
      const t = map.tiles[y][x];
      if (isRoadTile(t)) {
        continue;
      }
      const pos = gridToWorld3D(x + 0.5, y + 0.5, 0.08);
      buckets[t].push(new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z));
    }
  }

  const matLookup = {
    sidewalk: sidewalkMat,
    grass: grassMat,
    red_earth: redEarthMat,
    market_ground: marketMat,
    plaza: plazaMat,
  };

  for (const [key, matrices] of Object.entries(buckets) as [
    keyof typeof buckets,
    THREE.Matrix4[],
  ][]) {
    if (matrices.length === 0) continue;
    const inst = new THREE.InstancedMesh(tileGeo, matLookup[key], matrices.length);
    inst.receiveShadow = true;
    inst.castShadow = false;
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // 4. Crisp Instanced Road Markings (1 InstancedMesh per color -> 3 draw calls total!)
  const paintIvoryMat = new THREE.MeshStandardMaterial({
    color: '#F4EFE2',
    roughness: 0.72,
  });
  const paintYellowMat = new THREE.MeshStandardMaterial({
    color: '#EAB308',
    roughness: 0.65,
  });
  const humpDarkMat = new THREE.MeshStandardMaterial({
    color: '#1E242E',
    roughness: 0.85,
  });

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const ivoryMatrices: THREE.Matrix4[] = [];
  const yellowMatrices: THREE.Matrix4[] = [];
  const darkMatrices: THREE.Matrix4[] = [];

  const pushBox = (
    target: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion(),
      new THREE.Vector3(sx, sy, sz)
    );
    target.push(m);
  };

  // Dashed centerlines, intersection stop lines & minor-street shoulder curbs across the entire 5-corridor graph!
  const concreteCurbMatrices: THREE.Matrix4[] = [];

  for (let y = 0; y < map.gridSize; y += 1) {
    for (let x = 0; x < map.gridSize; x += 1) {
      const t = map.tiles[y][x];
      const p = gridToWorld3D(x + 0.5, y + 0.5, 0.011);

      if (t === 'road_h') {
        // Major horizontal arterial dashed centerline
        pushBox(ivoryMatrices, p.x, p.y, p.z, 1.85, 0.016, 0.14);
        // Solid intersection stop lines when entering a crossroads from East or West
        if (map.tiles[y]?.[x + 1] === 'road_cross') {
          pushBox(ivoryMatrices, p.x + 1.65, p.y, p.z + 0.82, 0.18, 0.016, 1.55);
        }
        if (map.tiles[y]?.[x - 1] === 'road_cross') {
          pushBox(ivoryMatrices, p.x - 1.65, p.y, p.z - 0.82, 0.18, 0.016, 1.55);
        }
      } else if (t === 'road_v') {
        // Major vertical arterial dashed centerline
        pushBox(ivoryMatrices, p.x, p.y, p.z, 0.14, 0.016, 1.85);
        if (map.tiles[y + 1]?.[x] === 'road_cross') {
          pushBox(ivoryMatrices, p.x - 0.82, p.y, p.z + 1.65, 1.55, 0.016, 0.18);
        }
        if (map.tiles[y - 1]?.[x] === 'road_cross') {
          pushBox(ivoryMatrices, p.x + 0.82, p.y, p.z - 1.65, 1.55, 0.016, 0.18);
        }
      } else if (t === 'road_minor_h') {
        // Distinct narrower minor street: raised concrete shoulders on N/S edges + shorter subtle center dash
        pushBox(ivoryMatrices, p.x, p.y, p.z, 1.15, 0.014, 0.1);
        pushBox(concreteCurbMatrices, p.x, 0.06, p.z - 1.72, TILE_METERS, 0.12, 0.56);
        pushBox(concreteCurbMatrices, p.x, 0.06, p.z + 1.72, TILE_METERS, 0.12, 0.56);
        if (map.tiles[y]?.[x + 1] === 'road_cross') {
          pushBox(ivoryMatrices, p.x + 1.68, p.y, p.z, 0.16, 0.015, 2.4);
        }
        if (map.tiles[y]?.[x - 1] === 'road_cross') {
          pushBox(ivoryMatrices, p.x - 1.68, p.y, p.z, 0.16, 0.015, 2.4);
        }
      } else if (t === 'road_minor_v') {
        // Distinct narrower minor street: raised concrete shoulders on E/W edges + shorter subtle center dash
        pushBox(ivoryMatrices, p.x, p.y, p.z, 0.1, 0.014, 1.15);
        pushBox(concreteCurbMatrices, p.x - 1.72, 0.06, p.z, 0.56, 0.12, TILE_METERS);
        pushBox(concreteCurbMatrices, p.x + 1.72, 0.06, p.z, 0.56, 0.12, TILE_METERS);
        if (map.tiles[y + 1]?.[x] === 'road_cross') {
          pushBox(ivoryMatrices, p.x, p.y, p.z + 1.68, 2.4, 0.015, 0.16);
        }
        if (map.tiles[y - 1]?.[x] === 'road_cross') {
          pushBox(ivoryMatrices, p.x, p.y, p.z - 1.68, 2.4, 0.015, 0.16);
        }
      }
    }
  }

  // Zebra crosswalk stripes, 3D Speed Humps & 5 Corridor Terminal Bay Markings
  for (const feat of map.roadFeatures) {
    if (feat.kind === 'zebra_h') {
      for (let i = 0; i < 5; i += 1) {
        const p = gridToWorld3D(feat.x, feat.y + 0.14 + i * 0.18, 0.012);
        pushBox(ivoryMatrices, p.x, p.y, p.z, 1.1, 0.018, 0.36);
      }
    } else if (feat.kind === 'zebra_v') {
      for (let i = 0; i < 5; i += 1) {
        const p = gridToWorld3D(feat.x + 0.14 + i * 0.18, feat.y, 0.012);
        pushBox(ivoryMatrices, p.x, p.y, p.z, 0.36, 0.018, 1.1);
      }
    } else if (feat.kind === 'speed_hump_h') {
      for (let s = 0; s < 6; s += 1) {
        const p = gridToWorld3D(feat.x, feat.y + 0.14 + s * 0.145, 0.04);
        pushBox(s % 2 === 0 ? yellowMatrices : darkMatrices, p.x, p.y, p.z, 0.45, 0.08, 0.55);
      }
    } else if (feat.kind === 'terminal_stop') {
      const c = gridToWorld3D(feat.x, feat.y, 0.014);
      const w = 3.2;
      const d = 3.2;
      const lt = 0.14;
      pushBox(yellowMatrices, c.x, c.y, c.z + d / 2, w, 0.016, lt);
      pushBox(yellowMatrices, c.x, c.y, c.z - d / 2, w, 0.016, lt);
      pushBox(yellowMatrices, c.x - w / 2, c.y, c.z, lt, 0.016, d);
      pushBox(yellowMatrices, c.x + w / 2, c.y, c.z, lt, 0.016, d);
    }
  }

  // Painted Safety-Yellow Rank Loading Bay Outlines (BAY 1, BAY 2, BAY 3) on asphalt apron
  for (const bayX of [7.2, 8.8, 10.4]) {
    const center = gridToWorld3D(bayX, 8.12, 0.014);
    const frameW = 4.6;
    const frameD = 2.6;
    const lineT = 0.14;
    pushBox(yellowMatrices, center.x, center.y, center.z + frameD / 2, frameW, 0.016, lineT);
    pushBox(yellowMatrices, center.x, center.y, center.z - frameD / 2, frameW, 0.016, lineT);
    pushBox(yellowMatrices, center.x - frameW / 2, center.y, center.z, lineT, 0.016, frameD);
    pushBox(yellowMatrices, center.x + frameW / 2, center.y, center.z, lineT, 0.016, frameD);
  }

  const addInstancedBoxes = (
    matrices: THREE.Matrix4[],
    mat: THREE.Material,
    castShadow = false
  ) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(unitBoxGeo, mat, matrices.length);
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = true;
    inst.castShadow = castShadow;
    group.add(inst);
  };

  addInstancedBoxes(ivoryMatrices, paintIvoryMat, false);
  addInstancedBoxes(yellowMatrices, paintYellowMat, false);
  addInstancedBoxes(darkMatrices, humpDarkMat, true);
  addInstancedBoxes(
    concreteCurbMatrices,
    new THREE.MeshStandardMaterial({ color: '#B9B3A7', roughness: 0.88 }),
    false
  );

  scene.add(group);
  return group;
}
