import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getVehicleArchetype } from '../../../vehicles/catalog';
import {
  getComponentById,
  type VehicleComponentSlot,
} from '../../../vehicles/components';
import type { FleetVehicle, VehicleCustomization } from '../../../vehicles/types';
import type { ModelAssetKey } from '../assets/assetRegistry';
import { buildBatchedStaticEnvironment } from '../environment/staticEnvironmentBatcher';
import type { LoadedAssetBundle } from '../loaders/assetLoader';

export interface ModularKombiVisualOptions {
  /** Optional preview overrides used by the 3D Inspection Studio before purchasing */
  overrideComponents?: Partial<Record<VehicleComponentSlot, string>>;
  overrideCustomization?: Partial<VehicleCustomization>;
  /** Tag meshes for world Raycaster selection */
  selectableId?: string;
}

export interface AssembledKombi3D {
  root: THREE.Group;
  configSignature: string;
  headlightMats: THREE.MeshStandardMaterial[];
  drlMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  wheelNodes: THREE.Object3D[];
  dispose: () => void;
}

interface GenerationSockets {
  wheelX: number;
  wheelY: number;
  frontAxleZ: number;
  rearAxleZ: number;
  roofY: number;
  roofZ: number;
  roofScale: number;
  bumperY: number;
  bumperZ: number;
  bumperScale: number;
}

/**
 * Exact Blender-exported attachment sockets per HiAce generation (Three.js +Z = forward nose).
 */
const GENERATION_SOCKETS: Record<
  'hiaceOldH100' | 'hiaceStandardH200' | 'hiaceNewerQuantum',
  GenerationSockets
> = {
  hiaceOldH100: {
    wheelX: 0.78,
    wheelY: 0.34,
    frontAxleZ: 1.36,
    rearAxleZ: -1.34,
    roofY: 2.24,
    roofZ: -0.15,
    roofScale: 0.94,
    bumperY: 0.54,
    bumperZ: 2.4,
    bumperScale: 0.96,
  },
  hiaceStandardH200: {
    wheelX: 0.83,
    wheelY: 0.34,
    frontAxleZ: 1.42,
    rearAxleZ: -1.46,
    roofY: 2.31,
    roofZ: -0.14,
    roofScale: 1.0,
    bumperY: 0.56,
    bumperZ: 2.6,
    bumperScale: 1.0,
  },
  hiaceNewerQuantum: {
    wheelX: 0.85,
    wheelY: 0.34,
    frontAxleZ: 1.42,
    rearAxleZ: -1.46,
    roofY: 2.31,
    roofZ: -0.12,
    roofScale: 1.02,
    bumperY: 0.56,
    bumperZ: 2.65,
    bumperScale: 1.02,
  },
};

type DynamicSlotName =
  | 'Kombi_PrimaryPaint'
  | 'Kombi_StripePaint'
  | 'Kombi_AccentTrim'
  | 'Kombi_Headlight'
  | 'Kombi_DRL'
  | 'Kombi_Taillight'
  | 'Kombi_Glass'
  | 'Kombi_SeatFabric'
  | 'Kombi_SeatAccent';

const DYNAMIC_SLOTS: DynamicSlotName[] = [
  'Kombi_PrimaryPaint',
  'Kombi_StripePaint',
  'Kombi_AccentTrim',
  'Kombi_Headlight',
  'Kombi_DRL',
  'Kombi_Taillight',
  'Kombi_Glass',
  'Kombi_SeatFabric',
  'Kombi_SeatAccent',
];

interface CachedBodyTemplate {
  dynamicGeos: Map<DynamicSlotName, { geo: THREE.BufferGeometry; templateMat: THREE.MeshStandardMaterial }>;
  staticMeshes: { geo: THREE.BufferGeometry; mat: THREE.Material; castShadow: boolean }[];
}

// WeakMap caches keyed by source GLTF scene so each body & attachment is merged ONCE per session!
const bodyTemplateCache = new WeakMap<THREE.Object3D, CachedBodyTemplate>();
const singleMeshPartCache = new WeakMap<THREE.Object3D, { geo: THREE.BufferGeometry; mat: THREE.Material }[]>();

export function computeKombiConfigSignature(
  vehicle: FleetVehicle,
  opts?: ModularKombiVisualOptions
): string {
  const installed = { ...vehicle.installedComponents, ...(opts?.overrideComponents ?? {}) };
  const cust = { ...vehicle.customization, ...(opts?.overrideCustomization ?? {}) };
  const wearBucket = Math.floor(vehicle.condition / 25);
  return [
    vehicle.archetypeId,
    cust.primaryColor,
    cust.stripeColor,
    cust.accentColor,
    installed.wheels,
    installed.roof,
    installed.front_bumper,
    installed.headlights,
    installed.interior,
    installed.windows,
    installed.suspension,
    wearBucket,
  ].join('|');
}

/**
 * Assembles a batched, high-detail modular 3D Toyota HiAce Kombi (~11 draw calls total vs ~96 unbatched!).
 * Used identically by BOTH the Harare city scene and the 3D Vehicle Inspection Studio.
 */
export function assembleModularKombi3D(
  assets: LoadedAssetBundle,
  vehicle: FleetVehicle,
  opts?: ModularKombiVisualOptions
): AssembledKombi3D {
  const archetype = getVehicleArchetype(vehicle.archetypeId);
  const bodyKey = archetype.modelAssetKey;
  const sockets = GENERATION_SOCKETS[bodyKey];

  const installed: Record<VehicleComponentSlot, string> = {
    ...vehicle.installedComponents,
    ...(opts?.overrideComponents ?? {}),
  };
  const cust: VehicleCustomization = {
    ...vehicle.customization,
    ...(opts?.overrideCustomization ?? {}),
  };

  const root = new THREE.Group();
  root.name = `ModularKombi_${vehicle.id}`;

  const clonedMaterials: THREE.Material[] = [];
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const drlMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const wheelNodes: THREE.Object3D[] = [];

  const wheelKey = resolveWheelAssetKey(installed.wheels);
  const roofKey = resolveRoofAssetKey(installed.roof);
  const bumperKey = resolveBumperAssetKey(installed.front_bumper);
  const headlightStyle = getComponentById(installed.headlights)?.visualAssetKey ?? 'light_halogen';
  const interiorStyle = getComponentById(installed.interior)?.visualAssetKey ?? 'interior_vinyl';
  const windowStyle = getComponentById(installed.windows)?.visualAssetKey ?? 'win_clear';
  const suspLiftY = installed.suspension === 'susp_reinforced' ? 0.04 : 0;
  const wearFactor = THREE.MathUtils.clamp((100 - vehicle.condition) / 100, 0, 1);

  const tagSelectable = (obj: THREE.Object3D) => {
    if (!opts?.selectableId) return;
    obj.userData.selectableKind = 'vehicle';
    obj.userData.selectableId = opts.selectableId;
  };

  // 1. Mount Batched Sculpted HiAce Body Shell
  const bodyTemplate = getOrBuildBodyTemplate(assets.models[bodyKey].scene);
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = suspLiftY;

  for (const [slotName, entry] of bodyTemplate.dynamicGeos.entries()) {
    const mat = entry.templateMat.clone();
    clonedMaterials.push(mat);

    if (slotName === 'Kombi_PrimaryPaint') {
      mat.color.set(cust.primaryColor);
      mat.roughness = THREE.MathUtils.clamp(0.24 + wearFactor * 0.34, 0.22, 0.62);
      mat.metalness = bodyKey === 'hiaceNewerQuantum' ? 0.26 : 0.14;
    } else if (slotName === 'Kombi_StripePaint') {
      mat.color.set(cust.stripeColor);
      mat.roughness = THREE.MathUtils.clamp(0.26 + wearFactor * 0.25, 0.24, 0.55);
    } else if (slotName === 'Kombi_AccentTrim') {
      mat.color.set(cust.accentColor);
    } else if (slotName === 'Kombi_Headlight') {
      applyHeadlightMaterial(mat, headlightStyle);
      headlightMats.push(mat);
    } else if (slotName === 'Kombi_DRL') {
      applyDrlMaterial(mat, headlightStyle);
      drlMats.push(mat);
    } else if (slotName === 'Kombi_Taillight') {
      taillightMats.push(mat);
    } else if (slotName === 'Kombi_Glass') {
      applyWindowTintMaterial(mat, windowStyle);
    } else if (slotName === 'Kombi_SeatFabric') {
      applySeatMaterial(mat, interiorStyle, false);
    } else if (slotName === 'Kombi_SeatAccent') {
      applySeatMaterial(mat, interiorStyle, true);
    }

    const mesh = new THREE.Mesh(entry.geo, mat);
    // Only main outer body shell casts shadow; flush glass, lights & interior seats skip redundant shadow-pass draws
    mesh.castShadow = slotName === 'Kombi_PrimaryPaint';
    mesh.receiveShadow = true;
    tagSelectable(mesh);
    bodyGroup.add(mesh);
  }

  for (const staticPart of bodyTemplate.staticMeshes) {
    const mesh = new THREE.Mesh(staticPart.geo, staticPart.mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    tagSelectable(mesh);
    bodyGroup.add(mesh);
  }
  root.add(bodyGroup);

  // 2. Mount 4 Batched 3D Wheel Assemblies (only 1 wheel shadow needed? Keep wheel shadows crisp on main tires, or skip since body overhang covers)
  const wheelParts = getOrBuildBatchedPart(assets.models[wheelKey].scene);
  const wheelPlacements: [number, number, number, number][] = [
    [-sockets.wheelX, sockets.wheelY, sockets.frontAxleZ, 0],
    [sockets.wheelX, sockets.wheelY, sockets.frontAxleZ, Math.PI],
    [-sockets.wheelX, sockets.wheelY, sockets.rearAxleZ, 0],
    [sockets.wheelX, sockets.wheelY, sockets.rearAxleZ, Math.PI],
  ];

  for (let i = 0; i < wheelPlacements.length; i += 1) {
    const [wx, wy, wz, rotY] = wheelPlacements[i];
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    pivot.rotation.y = rotY;

    const wheelSpinGroup = new THREE.Group();
    for (const part of wheelParts) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = false;
      m.receiveShadow = true;
      tagSelectable(m);
      wheelSpinGroup.add(m);
    }
    pivot.add(wheelSpinGroup);
    root.add(pivot);
    wheelNodes.push(wheelSpinGroup);
  }

  // 3. Optional 3D Roof Rack Attachment (batched)
  if (roofKey) {
    const roofParts = getOrBuildBatchedPart(assets.models[roofKey].scene);
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, sockets.roofY + suspLiftY, sockets.roofZ);
    roofGroup.scale.setScalar(sockets.roofScale);
    for (const part of roofParts) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      tagSelectable(m);
      roofGroup.add(m);
    }
    root.add(roofGroup);
  }

  // 4. Optional 3D Front Bumper Guard / Nudge Bar Attachment (batched)
  if (bumperKey) {
    const bumperParts = getOrBuildBatchedPart(assets.models[bumperKey].scene);
    const bumperGroup = new THREE.Group();
    bumperGroup.position.set(0, sockets.bumperY + suspLiftY, sockets.bumperZ);
    bumperGroup.scale.setScalar(sockets.bumperScale);
    for (const part of bumperParts) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      tagSelectable(m);
      bumperGroup.add(m);
    }
    root.add(bumperGroup);
  }

  const configSignature = computeKombiConfigSignature(vehicle, opts);

  return {
    root,
    configSignature,
    headlightMats,
    drlMats,
    taillightMats,
    wheelNodes,
    dispose: () => {
      for (const m of clonedMaterials) {
        m.dispose();
      }
      clonedMaterials.length = 0;
    },
  };
}

function getOrBuildBodyTemplate(sourceRoot: THREE.Object3D): CachedBodyTemplate {
  const existing = bodyTemplateCache.get(sourceRoot);
  if (existing) return existing;

  sourceRoot.updateMatrixWorld(true);
  const rootInv = sourceRoot.matrixWorld.clone().invert();
  const localMat4 = new THREE.Matrix4();

  const dynBuckets = new Map<
    DynamicSlotName,
    { geos: THREE.BufferGeometry[]; templateMat: THREE.MeshStandardMaterial }
  >();
  const staticFlatGeos: THREE.BufferGeometry[] = [];
  const staticTexturedBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();

  const matchDynamicSlot = (matName: string): DynamicSlotName | null => {
    for (const s of DYNAMIC_SLOTS) {
      if (matName.startsWith(s)) return s;
    }
    return null;
  };

  sourceRoot.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.geometry) return;
    localMat4.copy(rootInv).multiply(child.matrixWorld);
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const mat = mats[0];
    if (!mat) return;

    const geo = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone();
    geo.clearGroups();
    geo.applyMatrix4(localMat4);
    if (!geo.getAttribute('normal')) {
      geo.computeVertexNormals();
    }

    const dynSlot = matchDynamicSlot(mat.name ?? '');
    if (dynSlot && mat instanceof THREE.MeshStandardMaterial) {
      const clean = stripToPosNorm(geo);
      geo.dispose();
      const bucket = dynBuckets.get(dynSlot);
      if (bucket) {
        bucket.geos.push(clean);
      } else {
        dynBuckets.set(dynSlot, { geos: [clean], templateMat: mat });
      }
      return;
    }

    if (
      mat instanceof THREE.MeshStandardMaterial &&
      !mat.map &&
      !mat.transparent
    ) {
      // Collapse all static dark bumpers, grilles, chrome, indicators & interior into 1 vertex-colored mesh!
      const pos = geo.getAttribute('position');
      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i += 1) {
        colors[i * 3] = mat.color.r;
        colors[i * 3 + 1] = mat.color.g;
        colors[i * 3 + 2] = mat.color.b;
      }
      const clean = stripToPosNorm(geo);
      clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.dispose();
      staticFlatGeos.push(clean);
      return;
    }

    // Textured license plate / destination board
    const clean = stripToPosNormUv(geo);
    geo.dispose();
    const list = staticTexturedBuckets.get(mat);
    if (list) list.push(clean);
    else staticTexturedBuckets.set(mat, [clean]);
  });

  const dynamicGeos = new Map<
    DynamicSlotName,
    { geo: THREE.BufferGeometry; templateMat: THREE.MeshStandardMaterial }
  >();
  for (const [slot, entry] of dynBuckets.entries()) {
    const merged = mergeGeometries(entry.geos, false);
    entry.geos.forEach((g) => g.dispose());
    if (merged) {
      dynamicGeos.set(slot, { geo: merged, templateMat: entry.templateMat });
    }
  }

  const staticMeshes: { geo: THREE.BufferGeometry; mat: THREE.Material; castShadow: boolean }[] = [];
  if (staticFlatGeos.length > 0) {
    const mergedStatic = mergeGeometries(staticFlatGeos, false);
    staticFlatGeos.forEach((g) => g.dispose());
    if (mergedStatic) {
      staticMeshes.push({
        geo: mergedStatic,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.42,
          metalness: 0.35,
        }),
        castShadow: true,
      });
    }
  }

  for (const [mat, list] of staticTexturedBuckets.entries()) {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (merged) {
      staticMeshes.push({ geo: merged, mat, castShadow: false });
    }
  }

  const template: CachedBodyTemplate = { dynamicGeos, staticMeshes };
  bodyTemplateCache.set(sourceRoot, template);
  return template;
}

function getOrBuildBatchedPart(
  sourceRoot: THREE.Object3D
): { geo: THREE.BufferGeometry; mat: THREE.Material }[] {
  const existing = singleMeshPartCache.get(sourceRoot);
  if (existing) return existing;

  const batchedGroup = buildBatchedStaticEnvironment(
    [{ sourceRoot, position: new THREE.Vector3(0, 0, 0), rotYDeg: 0, scale: 1 }],
    'BatchedKombiPart'
  );

  // Merge all flat meshes of a wheel/rack/bumper into 1 single draw call if all vertex-colored
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  const flatGeos: THREE.BufferGeometry[] = [];
  batchedGroup.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      const m = c.material;
      if (m instanceof THREE.MeshStandardMaterial && m.vertexColors && !m.map) {
        flatGeos.push(c.geometry);
      } else if (!Array.isArray(m)) {
        parts.push({ geo: c.geometry, mat: m });
      }
    }
  });

  if (flatGeos.length > 0) {
    const merged = mergeGeometries(flatGeos, false);
    flatGeos.forEach((g) => g.dispose());
    if (merged) {
      parts.unshift({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.38,
          metalness: 0.45,
        }),
      });
    }
  }

  singleMeshPartCache.set(sourceRoot, parts);
  return parts;
}

function stripToPosNorm(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.getAttribute('position'));
  out.setAttribute('normal', geo.getAttribute('normal'));
  return out;
}

function stripToPosNormUv(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pos = geo.getAttribute('position');
  out.setAttribute('position', pos);
  out.setAttribute('normal', geo.getAttribute('normal'));
  const uv = geo.getAttribute('uv');
  out.setAttribute(
    'uv',
    uv ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2)
  );
  return out;
}

function resolveWheelAssetKey(componentId: string): ModelAssetKey {
  const vk = getComponentById(componentId)?.visualAssetKey;
  if (vk === 'wheel_alloy') return 'wheelAlloy';
  if (vk === 'wheel_premium') return 'wheelPremium';
  return 'wheelSteel';
}

function resolveRoofAssetKey(componentId: string): ModelAssetKey | null {
  const vk = getComponentById(componentId)?.visualAssetKey;
  if (vk === 'roof_rack') return 'roofRack';
  if (vk === 'roof_expedition') return 'roofExpedition';
  return null;
}

function resolveBumperAssetKey(componentId: string): ModelAssetKey | null {
  const vk = getComponentById(componentId)?.visualAssetKey;
  if (vk === 'bumper_nudge') return 'bumperNudge';
  if (vk === 'bumper_guard') return 'bumperGuard';
  return null;
}

function applyHeadlightMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string
): void {
  if (style === 'light_xenon') {
    mat.color.set('#EBF8FF');
    mat.emissive.set('#BCE9FF');
    mat.emissiveIntensity = 1.65;
  } else if (style === 'light_warm_led') {
    mat.color.set('#FFFFFF');
    mat.emissive.set('#F2FAFF');
    mat.emissiveIntensity = 1.3;
  } else {
    mat.color.set('#FFF4D2');
    mat.emissive.set('#FFD97D');
    mat.emissiveIntensity = 0.85;
  }
}

function applyDrlMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string
): void {
  if (style === 'light_xenon') {
    mat.color.set('#F0FBFF');
    mat.emissive.set('#9CE2FF');
    mat.emissiveIntensity = 2.4;
  } else if (style === 'light_warm_led') {
    mat.color.set('#FFFFFF');
    mat.emissive.set('#E8F6FF');
    mat.emissiveIntensity = 1.7;
  } else {
    mat.color.set('#FFF6DE');
    mat.emissive.set('#FFE6A7');
    mat.emissiveIntensity = 0.9;
  }
}

function applyWindowTintMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string
): void {
  mat.transparent = true;
  mat.depthWrite = false;
  if (style === 'win_privacy') {
    mat.color.set('#0B131E');
    mat.opacity = 0.82;
    mat.roughness = 0.05;
    mat.metalness = 0.25;
  } else if (style === 'win_tint') {
    mat.color.set('#14253B');
    mat.opacity = 0.62;
    mat.roughness = 0.06;
    mat.metalness = 0.18;
  } else {
    mat.color.set('#284563');
    mat.opacity = 0.34;
    mat.roughness = 0.07;
    mat.metalness = 0.12;
  }
}

function applySeatMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string,
  isAccent: boolean
): void {
  if (style === 'interior_leather') {
    mat.color.set(isAccent ? '#D48A3B' : '#1E222A');
    mat.roughness = 0.38;
    mat.metalness = 0.06;
  } else if (style === 'interior_cloth') {
    mat.color.set(isAccent ? '#4B82B8' : '#264673');
    mat.roughness = 0.88;
    mat.metalness = 0.0;
  } else {
    mat.color.set(isAccent ? '#7C5840' : '#5C3D2E');
    mat.roughness = 0.72;
    mat.metalness = 0.0;
  }
}
