import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  MODEL_PATHS,
  TEXTURE_PATHS,
  type ModelAssetKey,
  type TextureAssetKey,
} from '../assets/assetRegistry';

export interface LoadedAssetBundle {
  models: Record<ModelAssetKey, GLTF>;
  textures: Record<TextureAssetKey, THREE.Texture>;
}

/**
 * Loads and caches all GLB 3D assets and authored PNG textures with shared GPU resources.
 */
export class ThreeAssetLoader {
  private readonly gltfLoader = new GLTFLoader();
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly loadedTextures: THREE.Texture[] = [];

  public async loadAllGateAAssets(): Promise<LoadedAssetBundle> {
    const modelKeys = Object.keys(MODEL_PATHS) as ModelAssetKey[];
    const textureKeys = Object.keys(TEXTURE_PATHS) as TextureAssetKey[];

    const [modelResults, textureResults] = await Promise.all([
      Promise.all(
        modelKeys.map(async (key) => {
          const gltf = await this.gltfLoader.loadAsync(MODEL_PATHS[key]);
          this.prepareGltfShadows(gltf.scene);
          return [key, gltf] as const;
        })
      ),
      Promise.all(
        textureKeys.map(async (key) => {
          const tex = await this.textureLoader.loadAsync(TEXTURE_PATHS[key]);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = 4;
          this.loadedTextures.push(tex);
          return [key, tex] as const;
        })
      ),
    ]);

    const models = Object.fromEntries(modelResults) as Record<ModelAssetKey, GLTF>;
    const textures = Object.fromEntries(textureResults) as Record<
      TextureAssetKey,
      THREE.Texture
    >;

    return { models, textures };
  }

  private prepareGltfShadows(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.envMapIntensity = 0.65;
          }
        }
      }
    });
  }

  public dispose(): void {
    for (const tex of this.loadedTextures) {
      tex.dispose();
    }
    this.loadedTextures.length = 0;
  }
}
