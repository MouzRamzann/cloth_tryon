/**
 * Draped garment meshes (assets/models/garments, made by tools/garments/drape.py), loaded on device.
 * Keys are `garmentId|fit`, matching src/lib/human3d/authored.ts.
 */
import { Asset } from 'expo-asset';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { File } from 'expo-file-system';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { garmentFromScene, type AuthoredGarment } from '@/lib/human3d/authored';

import { gpuTexture } from './humanAssets';

/* eslint-disable @typescript-eslint/no-require-imports */
const GARMENTS: Record<string, number> = {
  'crew-neck-tshirt|regular': require('../../../assets/models/garments/crew-neck-tshirt-regular.glb'),
  'straight-jeans|straight': require('../../../assets/models/garments/straight-jeans-straight.glb'),
  'low-top-sneakers|regular': require('../../../assets/models/garments/low-top-sneakers-regular.glb'),
  'boots|regular': require('../../../assets/models/garments/boots-regular.glb'),
  'loafers|regular': require('../../../assets/models/garments/loafers-regular.glb'),
};
/** Surface-detail textures (leather grain, stitching) and 1 / their mean brightness. */
const TEXTURES: Record<string, { module: number; gain: number }> = {
  'boots|regular': {
    module: require('../../../assets/models/garments/boots-regular.png'),
    gain: 5,
  },
  'loafers|regular': {
    module: require('../../../assets/models/garments/loafers-regular.png'),
    gain: 2.8,
  },
};
/* eslint-enable @typescript-eslint/no-require-imports */

async function loadOne(module: number): Promise<AuthoredGarment | null> {
  const asset = await Asset.fromModule(module).downloadAsync();
  if (!asset.localUri) return null;
  const gltf = await new GLTFLoader().parseAsync(await new File(asset.localUri).arrayBuffer(), '');
  return garmentFromScene(gltf.scene);
}

/** Loads every draped garment; ones that fail are skipped (the app falls back to body shells). */
export async function loadGarmentLibrary(
  gl: ExpoWebGLRenderingContext,
): Promise<Map<string, AuthoredGarment>> {
  const out = new Map<string, AuthoredGarment>();
  for (const [key, module] of Object.entries(GARMENTS)) {
    try {
      const g = await loadOne(module);
      if (!g) continue;
      const tex = TEXTURES[key];
      if (tex) g.detail = { texture: await gpuTexture(gl, tex.module), gain: tex.gain };
      out.set(key, g);
    } catch (e) {
      console.warn('[garments] could not load', key, e);
    }
  }
  return out;
}
