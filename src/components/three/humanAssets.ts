/**
 * Loads the realistic human (assets/models) on device: the GLB through expo-asset and three's
 * GLTFLoader, and the PNG textures straight into GPU textures through expo-gl (three's own image
 * decoding needs a browser), wrapped as THREE.ExternalTexture.
 */
import { Asset } from 'expo-asset';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { File } from 'expo-file-system';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import type { HumanMeta, HumanTextures } from '@/lib/human3d/human';

/* eslint-disable @typescript-eslint/no-require-imports */
const META: HumanMeta = require('../../../assets/models/human.json');
const MODEL = require('../../../assets/models/human.glb');
const TEXTURES: Record<string, number> = {
  eyes: require('../../../assets/models/textures/eyes.png'),
  eyebrows: require('../../../assets/models/textures/eyebrows.png'),
  eyelashes: require('../../../assets/models/textures/eyelashes.png'),
  hair_messy: require('../../../assets/models/textures/hair_messy.png'),
  hair_crop: require('../../../assets/models/textures/hair_crop.png'),
  hair_fringe: require('../../../assets/models/textures/hair_fringe.png'),
  hair_slicked: require('../../../assets/models/textures/hair_slicked.png'),
  hair_sidebob: require('../../../assets/models/textures/hair_sidebob.png'),
  hair_wavy: require('../../../assets/models/textures/hair_wavy.png'),
  hair_long: require('../../../assets/models/textures/hair_long.png'),
  hair_ponytail: require('../../../assets/models/textures/hair_ponytail.png'),
  hair_braid: require('../../../assets/models/textures/hair_braid.png'),
  hair_curly: require('../../../assets/models/textures/hair_curly.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export async function gpuTexture(
  gl: ExpoWebGLRenderingContext,
  module: number,
): Promise<THREE.Texture> {
  const asset = await Asset.fromModule(module).downloadAsync();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    asset.width ?? 512,
    asset.height ?? 512,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    { localUri: asset.localUri } as unknown as ArrayBufferView,
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return new THREE.ExternalTexture(tex);
}

export type HumanAssets = { scene: THREE.Group; meta: HumanMeta; textures: HumanTextures };

export async function loadHumanAssets(gl: ExpoWebGLRenderingContext): Promise<HumanAssets> {
  const model = await Asset.fromModule(MODEL).downloadAsync();
  if (!model.localUri) throw new Error('Model asset has no local file');
  const buffer = await new File(model.localUri).arrayBuffer();
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  const textures: HumanTextures = {};
  for (const [part, module] of Object.entries(TEXTURES)) {
    textures[part] = await gpuTexture(gl, module);
  }
  return { scene: gltf.scene, meta: META, textures };
}
