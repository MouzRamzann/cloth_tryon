/**
 * Local stand-in for the AI render backend. No network, no image generation:
 *   - waits ~2.5 s while reporting progress (Preparing items → Styling → Final touches);
 *   - left column: Skia snapshot of the dressed mannequin on an illustrated scene;
 *   - right column: each item's flat-lay template with its fill, laid out by composeLookbook;
 *   - writes the PNGs to the device and returns their URIs.
 * Per-item images are cached by item hash, mirroring the backend's planned item cache.
 */
import { Skia, type SkFont, type SkSurface } from '@shopify/react-native-skia';

import { getGarment } from '../catalog';
import { drawPieces, type Piece } from '../draw/drawFigure';
import { figurePieces, garmentFillFor, heightScaleFor } from '../figure';
import { canonicalizeSpec, specHash, type OutfitItem, type OutfitSpec } from '../outfitSpec';
import { sha256Hex } from '../sha256';
import { prepareDrawing } from '../templates/prepare';
import { templates } from '../templates/loader';
import { composeLookbook, fitInto, FORMATS } from './composeLookbook';
import type { ImageStore } from './fileStore';
import {
  RenderAbortedError,
  type RenderOptions,
  type RenderProvider,
  type RenderResult,
} from './RenderProvider';
import { specToFigure } from './specToFigure';

export type MockDeps = {
  store: ImageStore;
  font: (size: number) => SkFont | null;
  now: () => number;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** Total simulated duration. */
  durationMs: number;
};

export const ITEM_IMAGE_PX = 512;

const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new RenderAbortedError());
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new RenderAbortedError());
    });
  });

function makeSurface(w: number, h: number): SkSurface {
  let surface: SkSurface | null = null;
  try {
    surface = Skia.Surface.MakeOffscreen(w, h);
  } catch {
    surface = null;
  }
  surface ??= Skia.Surface.Make(w, h);
  if (!surface) throw new Error(`Could not create a ${w}×${h} surface`);
  return surface;
}

function snapshotPng(surface: SkSurface): Uint8Array {
  surface.flush();
  const image = surface.makeImageSnapshot();
  const raster = image.makeNonTextureImage() ?? image;
  return raster.encodeToBytes();
}

/** Flat-lay piece for one spec item, with its fill applied. */
export function flatPiece(
  slot: OutfitItem['slot'],
  garmentId: string,
  fit: string | undefined,
  fill: OutfitItem['fill'],
  tilePx = 256,
): Piece {
  const g = getGarment(garmentId);
  const drawing = prepareDrawing(templates.flat(slot, g.id, fit).flat!);
  return { key: slot, drawing, fillFor: garmentFillFor(g, fill, drawing.viewBox[2] * 0.4, tilePx) };
}

/** Stable cache key for one item's flat-lay image. */
export const itemKey = (item: OutfitItem) => sha256Hex(JSON.stringify(item)).slice(0, 24);

export class MockRenderProvider implements RenderProvider {
  private deps: MockDeps;

  constructor(deps: Partial<MockDeps> & Pick<MockDeps, 'store' | 'font'>) {
    this.deps = { now: () => Date.now(), sleep: defaultSleep, durationMs: 2500, ...deps };
  }

  async render(input: OutfitSpec, opts: RenderOptions): Promise<RenderResult> {
    const { store, font, now, sleep, durationMs } = this.deps;
    const start = now();
    const emit = opts.onProgress ?? (() => {});
    const check = () => {
      if (opts.signal?.aborted) throw new RenderAbortedError();
    };
    const waitUntil = async (fraction: number) => {
      const target = start + durationMs * fraction;
      const left = target - now();
      if (left > 0) await sleep(left, opts.signal);
      check();
    };

    const spec = canonicalizeSpec(input);
    const hash = specHash(spec);
    const { body, outfit } = specToFigure(spec);
    const hd = opts.quality === 'hd';
    const tilePx = hd ? 512 : 256;

    // 1. Preparing items: render (or reuse) one flat-lay image per item.
    emit({ step: 'preparing', progress: 0.05 });
    const cached: string[] = [];
    const itemImageUris: string[] = [];
    const itemPieces: { slot: OutfitItem['slot']; piece: Piece }[] = [];
    for (const item of spec.items) {
      const state = outfit[item.slot]!;
      const piece = flatPiece(item.slot, state.garmentId, state.fit, state.fill, tilePx);
      itemPieces.push({ slot: item.slot, piece });
      const key = itemKey(item);
      const rel = `items/${key}.png`;
      const hit = store.existing(rel);
      if (hit) {
        cached.push(key);
        itemImageUris.push(hit);
        continue;
      }
      const s = makeSurface(ITEM_IMAGE_PX, ITEM_IMAGE_PX);
      const c = s.getCanvas();
      c.clear(Skia.Color('#00000000'));
      const { scale, tx, ty } = fitInto(
        piece.drawing.viewBox,
        { x: 0, y: 0, w: ITEM_IMAGE_PX, h: ITEM_IMAGE_PX },
        0.92,
      );
      c.translate(tx, ty);
      c.scale(scale, scale);
      drawPieces(c, [piece]);
      itemImageUris.push(await store.write(rel, snapshotPng(s)));
    }
    await waitUntil(0.3);

    // 2. Styling: compose the lookbook.
    emit({ step: 'styling', progress: 0.35 });
    const f = FORMATS[opts.format];
    const k = hd ? 1 : 0.5;
    const size = { width: Math.round(f.width * k), height: Math.round(f.height * k) };
    const surface = makeSurface(size.width, size.height);
    composeLookbook(surface.getCanvas(), {
      size,
      scene: spec.scene,
      figure: { pieces: figurePieces(body, outfit), heightScale: heightScaleFor(body) },
      items: itemPieces,
      font: font(Math.round(size.width * 0.018)),
    });
    const png = snapshotPng(surface);
    await waitUntil(0.65);

    // 3. Final touches: write the file.
    emit({ step: 'finishing', progress: 0.75 });
    const imageUri = await store.write(
      `looks/${hash.slice(0, 16)}-${opts.format}-${opts.quality}-${now()}.png`,
      png,
    );
    await waitUntil(1);
    emit({ step: 'finishing', progress: 1 });

    return {
      imageUri,
      itemImageUris,
      meta: { provider: 'mock', ms: Math.round(now() - start), cached },
    };
  }
}
