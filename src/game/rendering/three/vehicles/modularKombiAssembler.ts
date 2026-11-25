import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getVehicleArchetype } from '../../../vehicles/catalog';
import {
  getComponentById,
  type VehicleComponentSlot,
} from '../../../vehicles/components';
import type { FleetVehicle, VehicleCustomization } from '../../../vehicles/types';
import type { ModelAssetKey } from '../assets/assetRegistry';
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
  setWheelSpin: (angleRad: number) => void;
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
 * Matches `assets/source/blender/scripts/build_kombis_modular.py` (KE-D1-VR).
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
    roofY: 2.26,
    roofZ: -0.06,
    roofScale: 0.90,
    bumperY: 0.50,
    bumperZ: 2.45,
    bumperScale: 0.94,
  },
  hiaceStandardH200: {
    wheelX: 0.83,
    wheelY: 0.34,
    frontAxleZ: 1.44,
    rearAxleZ: -1.48,
    roofY: 2.28,
    roofZ: -0.04,
    roofScale: 0.98,
    bumperY: 0.50,
    bumperZ: 2.71,
    bumperScale: 1.0,
  },
  hiaceNewerQuantum: {
    wheelX: 0.86,
    wheelY: 0.35,
    frontAxleZ: 1.56,
    rearAxleZ: -1.46,
    roofY: 2.02,
    roofZ: -0.26,
    roofScale: 0.96,
    bumperY: 0.52,
    bumperZ: 2.68,
    bumperScale: 1.0,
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

const bodyTemplateCache = new WeakMap<THREE.Object3D, CachedBodyTemplate>();
const partBucketCache = new WeakMap<THREE.Object3D, { geo: THREE.BufferGeometry; mat: THREE.Material }[]>();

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
 * Assembles a batched, automotive-PBR modular 3D Toyota HiAce Kombi:
 *  - `MeshPhysicalMaterial` automotive clearcoat paint & reflective translucent cabin glass
 *  - Separated gleaming chrome (`metalness: 0.96`) vs matte rubber/trim static buckets
 *  - Revolved 3D modular wheels, roof racks & front guards at exact generation sockets
 * Used identically across City, Garage, 3D Inspection Studio, and Showcase Comparison views.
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
  const wheelInstancedMeshes: THREE.InstancedMesh[] = [];

  const wheelKey = resolveWheelAssetKey(installed.wheels);
  const roofKey = resolveRoofAssetKey(installed.roof);
  const bumperKey = resolveBumperAssetKey(installed.front_bumper);
  const headlightStyle = getComponentById(installed.headlights)?.visualAssetKey ?? 'light_halogen';
  const interiorStyle = getComponentById(installed.interior)?.visualAssetKey ?? 'interior_vinyl';
  const windowStyle = getComponentById(installed.windows)?.visualAssetKey ?? 'win_clear';
  const suspLiftY = installed.suspension === 'susp_reinforced' ? 0.035 : 0;
  const wearFactor = THREE.MathUtils.clamp((100 - vehicle.condition) / 100, 0, 1);

  const tagSelectable = (obj: THREE.Object3D) => {
    if (!opts?.selectableId) return;
    obj.userData.selectableKind = 'vehicle';
    obj.userData.selectableId = opts.selectableId;
  };

  // 1. Mount Batched Sculpted HiAce Body Shell with Automotive Physical PBR Clearcoat & Glass
  const bodyTemplate = getOrBuildBodyTemplate(assets.models[bodyKey].scene);
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = suspLiftY;

  for (const [slotName, entry] of bodyTemplate.dynamicGeos.entries()) {
    let mat: THREE.MeshStandardMaterial;

    if (slotName === 'Kombi_PrimaryPaint') {
      const phys = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(cust.primaryColor),
        roughness: THREE.MathUtils.clamp(0.24 + wearFactor * 0.28, 0.20, 0.56),
        metalness: bodyKey === 'hiaceNewerQuantum' ? 0.28 : 0.16,
        clearcoat: THREE.MathUtils.clamp(0.88 - wearFactor * 0.45, 0.35, 0.92),
        clearcoatRoughness: THREE.MathUtils.clamp(0.08 + wearFactor * 0.22, 0.06, 0.34),
        envMapIntensity: 1.12,
      });
      mat = phys;
    } else if (slotName === 'Kombi_StripePaint') {
      mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(cust.stripeColor),
        roughness: THREE.MathUtils.clamp(0.26 + wearFactor * 0.20, 0.22, 0.50),
        metalness: 0.14,
        clearcoat: 0.72,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.0,
      });
    } else if (slotName === 'Kombi_Glass') {
      const glass = new THREE.MeshPhysicalMaterial({
        roughness: 0.04,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        reflectivity: 0.95,
        envMapIntensity: 1.45,
        transparent: true,
        depthWrite: false,
      });
      applyWindowTintMaterial(glass, windowStyle);
      mat = glass;
    } else {
      mat = entry.templateMat.clone();
      if (slotName === 'Kombi_AccentTrim') {
        mat.color.set(cust.accentColor);
      } else if (slotName === 'Kombi_Headlight') {
        applyHeadlightMaterial(mat, headlightStyle);
        headlightMats.push(mat);
      } else if (slotName === 'Kombi_DRL') {
        applyDrlMaterial(mat, headlightStyle);
        drlMats.push(mat);
      } else if (slotName === 'Kombi_Taillight') {
        taillightMats.push(mat);
      } else if (slotName === 'Kombi_SeatFabric') {
        applySeatMaterial(mat, interiorStyle, false);
      } else if (slotName === 'Kombi_SeatAccent') {
        applySeatMaterial(mat, interiorStyle, true);
      }
    }

    clonedMaterials.push(mat);

    const mesh = new THREE.Mesh(entry.geo, mat);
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

  // 2. Mount 4 Revolved 3D Wheel Assemblies via InstancedMesh (1 DC for all 4 matte tires + 1 DC for all 4 chrome/alloy rims!)
  const wheelParts = getOrBuildBatchedPart(assets.models[wheelKey].scene);
  const wheelPlacements: [number, number, number, number][] = [
    [-sockets.wheelX, sockets.wheelY, sockets.frontAxleZ, 0],
    [sockets.wheelX, sockets.wheelY, sockets.frontAxleZ, Math.PI],
    [-sockets.wheelX, sockets.wheelY, sockets.rearAxleZ, 0],
    [sockets.wheelX, sockets.wheelY, sockets.rearAxleZ, Math.PI],
  ];

  const scratchPos = new THREE.Vector3();
  const scratchQuat = new THREE.Quaternion();
  const scratchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const scratchScale = new THREE.Vector3(1, 1, 1);
  const scratchMat = new THREE.Matrix4();

  for (const part of wheelParts) {
    const im = new THREE.InstancedMesh(part.geo, part.mat, wheelPlacements.length);
    im.castShadow = false;
    im.receiveShadow = true;
    im.frustumCulled = false;
    tagSelectable(im);
    root.add(im);
    wheelInstancedMeshes.push(im);
  }

  const setWheelSpin = (angleRad: number) => {
    for (let i = 0; i < wheelPlacements.length; i += 1) {
      const [wx, wy, wz, rotY] = wheelPlacements[i];
      const dir = i % 2 === 0 ? 1 : -1;
      scratchPos.set(wx, wy, wz);
      scratchEuler.set(angleRad * dir, rotY, 0, 'YXZ');
      scratchQuat.setFromEuler(scratchEuler);
      scratchMat.compose(scratchPos, scratchQuat, scratchScale);
      for (let p = 0; p < wheelInstancedMeshes.length; p += 1) {
        wheelInstancedMeshes[p].setMatrixAt(i, scratchMat);
      }
    }
    for (let p = 0; p < wheelInstancedMeshes.length; p += 1) {
      wheelInstancedMeshes[p].instanceMatrix.needsUpdate = true;
    }
  };
  setWheelSpin(0);

  // 3. Optional 3D Roof Rack Attachment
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

  // 4. Optional 3D Front Bumper Guard / Nudge Bar Attachment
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
    setWheelSpin,
    dispose: () => {
      for (const im of wheelInstancedMeshes) {
        im.dispose();
      }
      wheelInstancedMeshes.length = 0;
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
  const staticMatteGeos: THREE.BufferGeometry[] = [];
  const staticChromeGeos: THREE.BufferGeometry[] = [];
  const staticEmissiveGeos: THREE.BufferGeometry[] = [];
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

    if (mat instanceof THREE.MeshStandardMaterial && !mat.map && !mat.transparent) {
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

      // Separate true reflective chrome & emissive indicators from matte rubber/plastic!
      const isEmissive =
        mat.emissiveIntensity > 0.25 &&
        (mat.emissive.r > 0.1 || mat.emissive.g > 0.1 || mat.emissive.b > 0.1);
      if (isEmissive) {
        staticEmissiveGeos.push(clean);
      } else if (mat.metalness >= 0.72) {
        staticChromeGeos.push(clean);
      } else {
        staticMatteGeos.push(clean);
      }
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
  if (staticMatteGeos.length > 0) {
    const merged = mergeGeometries(staticMatteGeos, false);
    staticMatteGeos.forEach((g) => g.dispose());
    if (merged) {
      staticMeshes.push({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.74,
          metalness: 0.06,
          envMapIntensity: 0.65,
        }),
        castShadow: false,
      });
    }
  }

  if (staticChromeGeos.length > 0) {
    const merged = mergeGeometries(staticChromeGeos, false);
    staticChromeGeos.forEach((g) => g.dispose());
    if (merged) {
      staticMeshes.push({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.11,
          metalness: 0.96,
          envMapIntensity: 1.4,
        }),
        castShadow: false,
      });
    }
  }

  if (staticEmissiveGeos.length > 0) {
    const merged = mergeGeometries(staticEmissiveGeos, false);
    staticEmissiveGeos.forEach((g) => g.dispose());
    if (merged) {
      staticMeshes.push({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.16,
          metalness: 0.06,
          emissive: new THREE.Color('#D97706'),
          emissiveIntensity: 0.35,
        }),
        castShadow: false,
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

/**
 * Batches modular attachments (wheels, roof racks, bullbars) into separated Matte vs Gloss-Metal
 * vertex-colored meshes (at most 2 draw calls per part!) so tires stay matte rubber while
 * chrome deep-dish rims & machined bi-tone spokes gleam realistically.
 */
function getOrBuildBatchedPart(
  sourceRoot: THREE.Object3D
): { geo: THREE.BufferGeometry; mat: THREE.Material }[] {
  const existing = partBucketCache.get(sourceRoot);
  if (existing) return existing;

  sourceRoot.updateMatrixWorld(true);
  const rootInv = sourceRoot.matrixWorld.clone().invert();
  const localMat4 = new THREE.Matrix4();

  const matteGeos: THREE.BufferGeometry[] = [];
  const metalGeos: THREE.BufferGeometry[] = [];
  const emissiveGeos: THREE.BufferGeometry[] = [];

  sourceRoot.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.geometry) return;
    localMat4.copy(rootInv).multiply(child.matrixWorld);
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const mat = mats[0];
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;

    const geo = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone();
    geo.clearGroups();
    geo.applyMatrix4(localMat4);
    if (!geo.getAttribute('normal')) {
      geo.computeVertexNormals();
    }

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

    const isEmissive =
      mat.emissiveIntensity > 0.25 &&
      (mat.emissive.r > 0.1 || mat.emissive.g > 0.1 || mat.emissive.b > 0.1);
    if (isEmissive) {
      emissiveGeos.push(clean);
    } else if (mat.metalness >= 0.55) {
      metalGeos.push(clean);
    } else {
      matteGeos.push(clean);
    }
  });

  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  if (matteGeos.length > 0) {
    const merged = mergeGeometries(matteGeos, false);
    matteGeos.forEach((g) => g.dispose());
    if (merged) {
      parts.push({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.76,
          metalness: 0.04,
          envMapIntensity: 0.5,
        }),
      });
    }
  }
  if (metalGeos.length > 0) {
    const merged = mergeGeometries(metalGeos, false);
    metalGeos.forEach((g) => g.dispose());
    if (merged) {
      parts.push({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.14,
          metalness: 0.90,
          envMapIntensity: 1.45,
        }),
      });
    }
  }
  if (emissiveGeos.length > 0) {
    const merged = mergeGeometries(emissiveGeos, false);
    emissiveGeos.forEach((g) => g.dispose());
    if (merged) {
      parts.push({
        geo: merged,
        mat: new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.08,
          metalness: 0.1,
          emissive: new THREE.Color('#E0F6FF'),
          emissiveIntensity: 1.8,
        }),
      });
    }
  }

  partBucketCache.set(sourceRoot, parts);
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
    mat.emissiveIntensity = 1.45;
  } else if (style === 'light_warm_led') {
    mat.color.set('#FFFFFF');
    mat.emissive.set('#F2FAFF');
    mat.emissiveIntensity = 1.15;
  } else {
    mat.color.set('#FFF6DD');
    mat.emissive.set('#FFE08E');
    mat.emissiveIntensity = 0.72;
  }
}

function applyDrlMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string
): void {
  if (style === 'light_xenon') {
    mat.color.set('#F0FBFF');
    mat.emissive.set('#9CE2FF');
    mat.emissiveIntensity = 2.1;
  } else if (style === 'light_warm_led') {
    mat.color.set('#FFFFFF');
    mat.emissive.set('#E8F6FF');
    mat.emissiveIntensity = 1.5;
  } else {
    mat.color.set('#FFF6DE');
    mat.emissive.set('#FFE6A7');
    mat.emissiveIntensity = 0.8;
  }
}

function applyWindowTintMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string
): void {
  mat.transparent = true;
  mat.depthWrite = false;
  if (style === 'win_privacy') {
    mat.color.set('#0E1A26');
    mat.opacity = 0.72;
  } else if (style === 'win_tint') {
    mat.color.set('#182E44');
    mat.opacity = 0.50;
  } else {
    mat.color.set('#2A4A66');
    mat.opacity = 0.30;
  }
}

function applySeatMaterial(
  mat: THREE.MeshStandardMaterial,
  style: string,
  isAccent: boolean
): void {
  if (style === 'interior_leather') {
    mat.color.set(isAccent ? '#C87D36' : '#1E232B');
    mat.roughness = 0.42;
    mat.metalness = 0.06;
  } else if (style === 'interior_cloth') {
    mat.color.set(isAccent ? '#4B7FB0' : '#29486E');
    mat.roughness = 0.88;
    mat.metalness = 0.0;
  } else {
    mat.color.set(isAccent ? '#7C5840' : '#583E2F');
    mat.roughness = 0.74;
    mat.metalness = 0.0;
  }
}
