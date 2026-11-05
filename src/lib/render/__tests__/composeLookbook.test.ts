/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 */
import { AlphaType, ColorType, Skia } from '@shopify/react-native-skia';

import { DEFAULT_BODY } from '../../body';
import { getGarment } from '../../catalog';
import { figurePieces, heightScaleFor } from '../../figure';
import { DEFAULT_OUTFIT, newItem } from '../../outfit';
import type { Slot } from '../../outfitSpec';
import { hexToRgb } from '../../patterns';
import {
  composeLookbook,
  fitInto,
  FORMATS,
  LAYOUT,
  layoutLookbook,
  PAGE_BACKGROUND,
  type Rect,
} from '../composeLookbook';
import { flatPiece } from '../MockRenderProvider';

const P = FORMATS.pinterest;
const inside = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x - 1e-6 &&
  inner.y >= outer.y - 1e-6 &&
  inner.x + inner.w <= outer.x + outer.w + 1e-6 &&
  inner.y + inner.h <= outer.y + outer.h + 1e-6;

describe('formats', () => {
  it('has the three output sizes', () => {
    expect(FORMATS.pinterest).toMatchObject({ width: 1000, height: 1500 });
    expect(FORMATS.instagram).toMatchObject({ width: 1080, height: 1350 });
    expect(FORMATS.story).toMatchObject({ width: 1080, height: 1920 });
  });
});

describe('layoutLookbook', () => {
  const all: Slot[] = [
    'outer',
    'top',
    'bag',
    'bottom',
    'watch',
    'necklace',
    'glasses',
    'cap',
    'shoes',
  ];

  it('uses 3% padding and a 50% left column', () => {
    const l = layoutLookbook(P, all);
    expect(l.padding).toBe(30);
    expect(l.left.x).toBe(30);
    expect(l.left.x + l.left.w + l.padding / 2).toBeCloseTo(P.width * LAYOUT.leftShare);
    expect(l.right.x + l.right.w).toBeCloseTo(P.width - 30);
    expect(l.left.y + l.left.h).toBeCloseTo(P.height - 30);
  });

  it('splits the right column by 3.2 / 3.0 / 1.4 / 1.8', () => {
    const l = layoutLookbook(P, all);
    expect(l.rows.map((r) => r.kind)).toEqual(['hero', 'middle', 'small', 'bottom']);
    const h = l.rows.map((r) => r.rect.h);
    expect(h[0]! / h[1]!).toBeCloseTo(3.2 / 3.0);
    expect(h[2]! / h[3]!).toBeCloseTo(1.4 / 1.8);
  });

  it('layers outer over top in the hero row', () => {
    const l = layoutLookbook(P, all);
    const top = l.cells.find((c) => c.slot === 'top')!;
    const outer = l.cells.find((c) => c.slot === 'outer')!;
    expect(outer.z).toBeGreaterThan(top.z);
    expect(outer.rect.x).toBeLessThan(top.rect.x);
    expect(outer.rect.y).toBeGreaterThan(top.rect.y);
  });

  it('puts bag and bottom in row 2, three small items in row 3 and the overflow with the shoes', () => {
    const l = layoutLookbook(P, all);
    const rowOf = (slot: Slot) =>
      l.rows.findIndex((r) => inside(l.cells.find((c) => c.slot === slot)!.rect, r.rect));
    expect(rowOf('bag')).toBe(1);
    expect(rowOf('bottom')).toBe(1);
    expect(['watch', 'necklace', 'glasses'].map((s) => rowOf(s as Slot))).toEqual([2, 2, 2]);
    expect(rowOf('cap')).toBe(3);
    expect(rowOf('shoes')).toBe(3);
  });

  it('drops empty rows and fills the column', () => {
    const l = layoutLookbook(P, ['top', 'bottom']);
    expect(l.rows.map((r) => r.kind)).toEqual(['hero', 'middle']);
    const last = l.rows.at(-1)!.rect;
    expect(last.y + last.h).toBeCloseTo(l.right.y + l.right.h);
    expect(l.cells.find((c) => c.slot === 'top')!.rect.w).toBeCloseTo(l.right.w);
  });

  it.each(Object.entries(FORMATS))('keeps every cell inside the right column (%s)', (_k, f) => {
    const l = layoutLookbook(f, all);
    for (const c of l.cells) expect(inside(c.rect, l.right)).toBe(true);
    expect(l.credit.x).toBeCloseTo(f.width - l.padding);
    expect(l.credit.y).toBeGreaterThan(f.height - l.padding);
  });
});

describe('fitInto', () => {
  it('contains and centres a viewBox', () => {
    const { scale, tx, ty } = fitInto([0, 0, 400, 200], { x: 10, y: 10, w: 100, h: 100 }, 1);
    expect(scale).toBeCloseTo(0.25);
    expect(tx).toBeCloseTo(10);
    expect(ty).toBeCloseTo(35);
  });
});

describe('composeLookbook drawing', () => {
  it('paints the page, the scene column and the items', () => {
    const size = { width: 500, height: 750 };
    const surface = Skia.Surface.Make(size.width, size.height)!;
    const outfit = { ...DEFAULT_OUTFIT, cap: newItem(getGarment('cap')) };
    const items = (Object.keys(outfit) as Slot[]).map((slot) => {
      const it = outfit[slot]!;
      return { slot, piece: flatPiece(slot, it.garmentId, it.fit, it.fill) };
    });
    const layout = composeLookbook(surface.getCanvas(), {
      size,
      scene: 'studio',
      figure: {
        pieces: figurePieces(DEFAULT_BODY, outfit),
        heightScale: heightScaleFor(DEFAULT_BODY),
      },
      items,
      font: null,
    });
    const img = surface.makeImageSnapshot();
    const px = (x: number, y: number) =>
      Array.from(
        img.readPixels(Math.round(x), Math.round(y), {
          width: 1,
          height: 1,
          colorType: ColorType.RGBA_8888,
          alphaType: AlphaType.Unpremul,
        }) as Uint8Array,
      ).slice(0, 3);
    const bg = Array.from(hexToRgb(PAGE_BACKGROUND));
    expect(px(3, 3)).toEqual(bg);
    // Scene corner (inside the soft edge) is not the page colour.
    const sceneProbe = px(layout.left.x + layout.left.w / 2, layout.left.y + 40);
    expect(sceneProbe).not.toEqual(bg);
    // The centre of the jeans cell has ink in it.
    const jeans = layout.cells.find((c) => c.slot === 'bottom')!.rect;
    expect(px(jeans.x + jeans.w / 2 - 10, jeans.y + jeans.h / 2)).not.toEqual(bg);
  });
});
