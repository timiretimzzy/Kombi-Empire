import * as THREE from 'three';
import { HARARE_GRID_SIZE, type HarareMapData } from '../../../simulation/harareMap';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { gridToWorld3D, TILE_METERS } from '../coords';

/**
 * Constructs textured 3D road geometry, raised sidewalks & kerbs, Mbare market ground,
 * red-earth verges, zebra crossings, sculpted yellow/black speed humps, bay road boxes,
 * and the Harare earth-strata plinth.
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

  // Use InstancedMesh per ground tile category for super-low draw calls!
  const tileGeo = new THREE.BoxGeometry(TILE_METERS, 0.16, TILE_METERS);
  const buckets: Record<'sidewalk' | 'grass' | 'red_earth' | 'market_ground' | 'plaza', THREE.Matrix4[]> = {
    sidewalk: [],
    grass: [],
    red_earth: [],
    market_ground: [],
    plaza: [],
  };

  for (let y = 0; y < map.gridSize; y += 1) {
    for (let x = 0; x < map.gridSize; x += 1) {
      const t = map.tiles[y][x];
      if (t === 'road_h' || t === 'road_v' || t === 'road_cross' || t === 'rank_apron') {
        continue;
      }
      const pos = gridToWorld3D(x + 0.5, y + 0.5, 0.08);
      const m = new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z);
      buckets[t].push(m);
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

  // 4. Crisp Road Markings (Dashed Ivory Centerlines, Zebra Crosswalks, 3D Speed Humps, Rank Bay Boxes)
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

  // Dashed lane dividers along horizontal avenues (y = 3, 8, 14)
  const dashHGeo = new THREE.BoxGeometry(1.8, 0.015, 0.14);
  const dashHMatrices: THREE.Matrix4[] = [];
  for (const row of [3, 8, 14]) {
    for (let x = 4; x <= 13; x += 1) {
      if (row === 8 && x >= 6 && x <= 11) continue;
      const p = gridToWorld3D(x + 0.5, row + 0.5, 0.01);
      dashHMatrices.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
    }
  }
  const dashHInst = new THREE.InstancedMesh(dashHGeo, paintIvoryMat, dashHMatrices.length);
  dashHMatrices.forEach((m, i) => dashHInst.setMatrixAt(i, m));
  dashHInst.receiveShadow = true;
  group.add(dashHInst);

  // Dashed lane dividers along vertical avenues (x = 3, 14)
  const dashVGeo = new THREE.BoxGeometry(0.14, 0.015, 1.8);
  const dashVMatrices: THREE.Matrix4[] = [];
  for (const col of [3, 14]) {
    for (let y = 4; y <= 13; y += 1) {
      if (y === 8) continue;
      const p = gridToWorld3D(col + 0.5, y + 0.5, 0.01);
      dashVMatrices.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
    }
  }
  const dashVInst = new THREE.InstancedMesh(dashVGeo, paintIvoryMat, dashVMatrices.length);
  dashVMatrices.forEach((m, i) => dashVInst.setMatrixAt(i, m));
  dashVInst.receiveShadow = true;
  group.add(dashVInst);

  // Zebra crosswalk stripes & 3D Speed Humps from map.roadFeatures
  for (const feat of map.roadFeatures) {
    if (feat.kind === 'zebra_h') {
      for (let i = 0; i < 5; i += 1) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.018, 0.36),
          paintIvoryMat
        );
        const p = gridToWorld3D(feat.x, feat.y + 0.14 + i * 0.18, 0.012);
        stripe.position.copy(p);
        stripe.receiveShadow = true;
        group.add(stripe);
      }
    } else if (feat.kind === 'zebra_v') {
      for (let i = 0; i < 5; i += 1) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.018, 1.1),
          paintIvoryMat
        );
        const p = gridToWorld3D(feat.x + 0.14 + i * 0.18, feat.y, 0.012);
        stripe.position.copy(p);
        stripe.receiveShadow = true;
        group.add(stripe);
      }
    } else if (feat.kind === 'speed_hump_h') {
      // Sculpted yellow-and-black 3D speed hump across road width
      for (let s = 0; s < 6; s += 1) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.08, 0.55),
          s % 2 === 0 ? paintYellowMat : humpDarkMat
        );
        const p = gridToWorld3D(feat.x, feat.y + 0.14 + s * 0.145, 0.04);
        seg.position.copy(p);
        seg.castShadow = true;
        seg.receiveShadow = true;
        group.add(seg);
      }
    }
  }

  // Painted Safety-Yellow Rank Loading Bay Outlines (BAY 1, BAY 2, BAY 3) on asphalt apron
  for (const bayX of [7.2, 8.8, 10.4]) {
    const center = gridToWorld3D(bayX, 8.12, 0.014);
    const frameW = 4.6;
    const frameD = 2.6;
    const lineT = 0.14;
    const edges = [
      { size: [frameW, 0.016, lineT], pos: [0, 0, frameD / 2] },
      { size: [frameW, 0.016, lineT], pos: [0, 0, -frameD / 2] },
      { size: [lineT, 0.016, frameD], pos: [-frameW / 2, 0, 0] },
      { size: [lineT, 0.016, frameD], pos: [frameW / 2, 0, 0] },
    ];
    for (const e of edges) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(e.size[0], e.size[1], e.size[2]),
        paintYellowMat
      );
      bar.position.set(center.x + e.pos[0], center.y, center.z + e.pos[2]);
      bar.receiveShadow = true;
      group.add(bar);
    }
  }

  scene.add(group);
  return group;
}
