/**
 * Draped garment meshes (assets/models/garments, made by tools/garments/drape.py), loaded on device.
 * Keys are `garmentId|fit`, matching src/lib/human3d/authored.ts.
 */
import { Asset } from 'expo-asset';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { File } from 'expo-file-system';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { garmentFromScene, type AuthoredGarment, type GarmentSource } from '@/lib/human3d/authored';

import { gpuTexture } from './humanAssets';

import { GARMENT_FILES } from './garments.generated';

async function loadOne(module: number): Promise<AuthoredGarment | null> {
  const asset = await Asset.fromModule(module).downloadAsync();
  if (!asset.localUri) return null;
  const gltf = await new GLTFLoader().parseAsync(await new File(asset.localUri).arrayBuffer(), '');
  return garmentFromScene(gltf.scene);
}

/**
 * Loads draped garments on demand and caches them. `onLoaded` fires when one finishes, so the
 * view can redraw. Unknown garments (accessories) resolve to null straight away.
 */
export function createGarmentSource(
  gl: ExpoWebGLRenderingContext,
  onLoaded: () => void,
): GarmentSource {
  const cache = new Map<string, AuthoredGarment | 'pending' | null>();
  const fileFor = (id: string, fit: string | undefined) => {
    const exact = `${id}|${fit ?? ''}`;
    if (GARMENT_FILES[exact]) return exact;
    return Object.keys(GARMENT_FILES).find((k) => k.startsWith(`${id}|`)) ?? null;
  };
  return (id, fit) => {
    const key = fileFor(id, fit);
    if (!key) return null;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    cache.set(key, 'pending');
    const file = GARMENT_FILES[key]!;
    (async () => {
      try {
        const g = await loadOne(file.model);
        if (g && file.detail)
          g.detail = { texture: await gpuTexture(gl, file.detail.texture), gain: file.detail.gain };
        cache.set(key, g);
      } catch (e) {
        console.warn('[garments] could not load', key, e);
        cache.set(key, null);
      }
      onLoaded();
    })();
    return 'pending';
  };
}
