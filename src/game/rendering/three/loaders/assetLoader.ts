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

const MAX_CONCURRENT_ASSET_LOADS = 4;
const MAX_LOAD_RETRIES = 4;

async function runWithRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_LOAD_RETRIES; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < MAX_LOAD_RETRIES) {
        const delayMs = 350 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw new Error(
    `Failed to load 3D asset "${label}" after ${MAX_LOAD_RETRIES} attempts: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runWorker = async (): Promise<void> => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx]);
    }
  };
  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => runWorker()
  );
  await Promise.all(workers);
  return results;
}

/**
 * Loads and caches all GLB 3D assets and authored PNG textures with shared GPU resources.
 * Uses bounded concurrency + automatic retry so mobile and international connections never
 * trigger HTTP/2 burst resets.
 */
export class ThreeAssetLoader {
  private readonly gltfLoader = new GLTFLoader();
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly loadedTextures: THREE.Texture[] = [];

  public getGateAAssetCount(): number {
    return Object.keys(MODEL_PATHS).length + Object.keys(TEXTURE_PATHS).length;
  }

  public async loadAllGateAAssets(
    onProgress?: (completed: number, total: number, label: string) => void
  ): Promise<LoadedAssetBundle> {
    const modelKeys = Object.keys(MODEL_PATHS) as ModelAssetKey[];
    const textureKeys = Object.keys(TEXTURE_PATHS) as TextureAssetKey[];
    const totalAssets = modelKeys.length + textureKeys.length;
    let completed = 0;

    const reportProgress = (label: string) => {
      completed += 1;
      onProgress?.(completed, totalAssets, label);
    };

    type Task =
      | { kind: 'model'; key: ModelAssetKey }
      | { kind: 'texture'; key: TextureAssetKey };

    const tasks: Task[] = [
      ...textureKeys.map((key) => ({ kind: 'texture' as const, key })),
      ...modelKeys.map((key) => ({ kind: 'model' as const, key })),
    ];

    const models = {} as Record<ModelAssetKey, GLTF>;
    const textures = {} as Record<TextureAssetKey, THREE.Texture>;

    await mapWithConcurrency(tasks, MAX_CONCURRENT_ASSET_LOADS, async (task) => {
      if (task.kind === 'model') {
        const gltf = await runWithRetry(task.key, () =>
          this.gltfLoader.loadAsync(MODEL_PATHS[task.key])
        );
        this.prepareGltfShadows(gltf.scene);
        models[task.key] = gltf;
      } else {
        const tex = await runWithRetry(task.key, () =>
          this.textureLoader.loadAsync(TEXTURE_PATHS[task.key])
        );
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        this.loadedTextures.push(tex);
        textures[task.key] = tex;
      }
      reportProgress(task.key);
    });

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
