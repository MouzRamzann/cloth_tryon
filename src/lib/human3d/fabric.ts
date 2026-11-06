/**
 * Fabric material for 3D garments. Fills come from the same pattern rules as the backend swatches
 * (../patterns.ts): the tile is rasterised to pixels once and mapped onto the garment by a
 * front/side projection in body space, so stripes stay straight on the body. Two-tone fills paint
 * the garment's accent regions (collar, cuffs, ribs, waistband) with colour[1]; garments without
 * accent regions split left/right. Shoes get a sole below a set height.
 */
import * as THREE from 'three';

import type { Fill } from '../outfitSpec';
import { hexToRgb, tileFor, tileKey } from '../patterns';

/** Real-world size of one 768 px backend tile on a garment (m), matching the 2D preview scale. */
export const TILE_METRES = 0.3;
export const TILE_PX = 128;

const tiles = new Map<string, THREE.DataTexture>();

/** RGBA pixels for a fill's tile (pure; exported for tests). */
export function rasterTile(fill: Fill, px = TILE_PX): Uint8Array {
  const tile = tileFor(fill);
  const k = px / tile.size;
  const out = new Uint8Array(px * px * 4);
  const paint = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    hex: string,
    inside?: (x: number, y: number) => boolean,
  ) => {
    const [r, g, b] = hexToRgb(hex);
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(px, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(px, Math.ceil(x1)); x++) {
        if (inside && !inside(x + 0.5, y + 0.5)) continue;
        const o = (y * px + x) * 4;
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = 255;
      }
    }
  };
  paint(0, 0, px, px, tile.background);
  for (const op of tile.ops) {
    if (op.kind === 'rect')
      paint(op.x * k, op.y * k, (op.x + op.w) * k, (op.y + op.h) * k, op.color);
    else {
      const cx = op.cx * k;
      const cy = op.cy * k;
      const r = op.r * k;
      paint(
        cx - r,
        cy - r,
        cx + r,
        cy + r,
        op.color,
        (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r,
      );
    }
  }
  return out;
}

function tileTexture(fill: Fill): THREE.DataTexture {
  const key = tileKey(fill);
  const hit = tiles.get(key);
  if (hit) return hit;
  const tex = new THREE.DataTexture(rasterTile(fill), TILE_PX, TILE_PX, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  tiles.set(key, tex);
  if (tiles.size > 32) {
    const first = tiles.keys().next().value!;
    tiles.get(first)?.dispose();
    tiles.delete(first);
  }
  return tex;
}

export type FabricMaterial = THREE.MeshStandardMaterial & {
  setFill(fill: Fill): void;
  setSole(height: number, hex: string | null): void;
};

const MODE = { solid: 0, tile: 1, accent: 2, split: 3 } as const;

export function createFabricMaterial(opts: {
  roughness?: number;
  hasAccent: boolean;
}): FabricMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: '#888888',
    roughness: opts.roughness ?? 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  }) as FabricMaterial;
  const u = {
    uTile: { value: null as THREE.Texture | null },
    uTileScale: { value: 1 / TILE_METRES },
    uMode: { value: 0 },
    uAccent: { value: new THREE.Color('#ffffff') },
    uSoleY: { value: -1 },
    uSoleColor: { value: new THREE.Color('#ffffff') },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float accent;\nattribute float cover;\nvarying float vAccent;\nvarying float vCover;\nvarying vec3 vObj;\nvarying vec3 vObjN;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAccent = accent;\nvCover = cover;\nvObj = transformed;\nvObjN = objectNormal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uTile; uniform float uTileScale; uniform int uMode;
uniform vec3 uAccent; uniform float uSoleY; uniform vec3 uSoleColor;
varying float vAccent; varying float vCover; varying vec3 vObj; varying vec3 vObjN;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vCover < 0.0) discard;
if (uMode == 1) {
  // Front/back projection blended with a side projection by how sideways the surface faces.
  float side = smoothstep(0.35, 0.75, abs(normalize(vObjN).x));
  vec2 uvF = vec2(vObj.x, -vObj.y) * uTileScale;
  vec2 uvS = vec2(vObj.z, -vObj.y) * uTileScale;
  vec3 t = mix(texture2D(uTile, uvF).rgb, texture2D(uTile, uvS).rgb, side);
  diffuseColor.rgb = t;
} else if (uMode == 2) {
  diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, step(0.0, vAccent));
} else if (uMode == 3) {
  diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, step(0.0, vObj.x));
}
if (vObj.y < uSoleY) diffuseColor.rgb = uSoleColor;`,
      );
  };
  mat.customProgramCacheKey = () => 'lookbook-fabric-v2';
  mat.setFill = (fill) => {
    if (fill.type === 'solid') {
      mat.color.set(fill.color![1]);
      u.uMode.value = MODE.solid;
      return;
    }
    const [c0, c1] = fill.colors!;
    mat.color.set(c0![1]);
    if (fill.type === 'two_tone') {
      u.uAccent.value.set(c1![1]);
      u.uMode.value = opts.hasAccent ? MODE.accent : MODE.split;
      return;
    }
    mat.color.set('#ffffff');
    u.uTile.value = tileTexture(fill);
    u.uMode.value = MODE.tile;
  };
  mat.setSole = (height, hex) => {
    u.uSoleY.value = hex ? height : -1;
    if (hex) u.uSoleColor.value.set(hex);
  };
  return mat;
}
