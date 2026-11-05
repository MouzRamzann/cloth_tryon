/**
 * Renders pattern tiles (see ../patterns.ts) to Skia images once, then hands out repeating image
 * shaders scaled to the garment. Changing a fill costs one small offscreen draw the first time and
 * nothing after that (LRU cache).
 */
import {
  FilterMode,
  MipmapMode,
  Skia,
  TileMode,
  type SkImage,
  type SkShader,
} from '@shopify/react-native-skia';

import type { Fill } from '../outfitSpec';
import { tileFor, tileKey, TILE_SIZE, type Tile } from '../patterns';

/** On-screen tile resolution. The geometry is the 768 px backend tile, scaled down. */
export const PREVIEW_TILE_PX = 256;
/** How many figure-viewBox units one 768 px tile covers on a garment (≈ torso width). */
export const FIGURE_UNITS_PER_TILE = 160;

const CACHE_LIMIT = 48;
const cache = new Map<string, SkImage>();

export function renderTile(tile: Tile, px: number): SkImage {
  const surface = Skia.Surface.Make(px, px);
  if (!surface) throw new Error('Could not create tile surface');
  const canvas = surface.getCanvas();
  const k = px / tile.size;
  canvas.clear(Skia.Color(tile.background));
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  for (const op of tile.ops) {
    paint.setColor(Skia.Color(op.color));
    if (op.kind === 'rect') {
      canvas.drawRect(Skia.XYWHRect(op.x * k, op.y * k, op.w * k, op.h * k), paint);
    } else {
      canvas.drawCircle(op.cx * k, op.cy * k, op.r * k, paint);
    }
  }
  surface.flush();
  return surface.makeImageSnapshot();
}

export function tileImage(fill: Fill, px = PREVIEW_TILE_PX): SkImage {
  const key = `${tileKey(fill)}@${px}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit); // refresh LRU position
    return hit;
  }
  const img = renderTile(tileFor(fill), px);
  cache.set(key, img);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return img;
}

/** Repeating shader for a fill, with one tile spanning `unitsPerTile` drawing units. */
export function fillShader(
  fill: Fill,
  unitsPerTile = FIGURE_UNITS_PER_TILE,
  px = PREVIEW_TILE_PX,
): SkShader {
  const img = tileImage(fill, px);
  const m = Skia.Matrix();
  m.scale(unitsPerTile / px, unitsPerTile / px);
  return img.makeShaderOptions(
    TileMode.Repeat,
    TileMode.Repeat,
    FilterMode.Linear,
    MipmapMode.None,
    m,
  );
}

export const tileCacheSize = () => cache.size;
export const TILE_GEOMETRY_PX = TILE_SIZE;
