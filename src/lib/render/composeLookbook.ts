/**
 * Lookbook composer: a full-body picture on the left, a flat-lay of each item on the right.
 *
 * The layout rules mirror the backend composer so the mock and the real render look alike:
 *   - left column takes 50% of the width; padding is 3% of the width; edges are soft;
 *   - right column rows: 1 hero (outer layered over top) · 2 bag + bottom ·
 *     3 up to three small accessories · 4 shoes + overflow; row weights 3.2 / 3.0 / 1.4 / 1.8;
 *   - a small credit bottom right.
 *
 * `layoutLookbook` is pure (no Skia) and unit-tested. `composeLookbook` draws with Skia onto any
 * canvas (offscreen surface in the mock provider, CanvasKit in tests and previews).
 *
 * ASSUMPTIONS to confirm with the backend composer: empty rows are dropped and the remaining
 * weights renormalised; gaps between rows/cells are half the padding; the hero layering offsets
 * and 82% item scale below; soft edges are a blurred feather of ~2% of the width.
 */
import {
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  type SkCanvas,
  type SkFont,
} from '@shopify/react-native-skia';

import { APP_CREDIT } from '../../constants/app';
import { applyPlacement, drawPieces, type Piece } from '../draw/drawFigure';
import { figurePlacement, fromFigure } from '../figure';
import type { Scene, Slot } from '../outfitSpec';
import { drawScene } from './scenes';

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------

export const FORMATS = {
  pinterest: { width: 1000, height: 1500, label: 'Pinterest 2:3' },
  instagram: { width: 1080, height: 1350, label: 'Instagram 4:5' },
  story: { width: 1080, height: 1920, label: 'Story 9:16' },
} as const;

export type RenderFormat = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as RenderFormat[];

// ---------------------------------------------------------------------------
// Layout (pure)
// ---------------------------------------------------------------------------

export type Rect = { x: number; y: number; w: number; h: number };

export const LAYOUT = {
  leftShare: 0.5,
  padding: 0.03,
  rowWeights: [3.2, 3.0, 1.4, 1.8] as const,
  gapOfPadding: 0.5,
  feather: 0.02,
} as const;

const SMALL_SLOTS: readonly Slot[] = [
  'watch',
  'necklace',
  'glasses',
  'cap',
  'belt',
  'earbuds_case',
];

export type Cell = { slot: Slot; rect: Rect; /** Drawn first (behind) when layered. */ z: number };

export type LookbookLayout = {
  width: number;
  height: number;
  padding: number;
  left: Rect;
  right: Rect;
  rows: { kind: 'hero' | 'middle' | 'small' | 'bottom'; rect: Rect }[];
  cells: Cell[];
  credit: { x: number; y: number; size: number };
  feather: number;
};

/** Split a rect into `n` equal columns with `gap` between them. */
function columns(r: Rect, n: number, gap: number): Rect[] {
  const w = (r.w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x: r.x + i * (w + gap), y: r.y, w, h: r.h }));
}

export function layoutLookbook(
  size: { width: number; height: number },
  slots: readonly Slot[],
): LookbookLayout {
  const { width: W, height: H } = size;
  const pad = W * LAYOUT.padding;
  const gap = pad * LAYOUT.gapOfPadding;
  const leftW = W * LAYOUT.leftShare - pad * 1.5;
  const left: Rect = { x: pad, y: pad, w: leftW, h: H - pad * 2 };
  const right: Rect = { x: pad + leftW + pad, y: pad, w: W - leftW - pad * 3, h: H - pad * 2 };

  const has = (s: Slot) => slots.includes(s);
  const small = SMALL_SLOTS.filter(has);
  const rowSmall = small.slice(0, 3);
  const overflow = small.slice(3);

  const hero: Slot[] = (['outer', 'top'] as const).filter(has);
  const middle: Slot[] = (['bag', 'bottom'] as const).filter(has);
  const bottom: Slot[] = [...(has('shoes') ? (['shoes'] as Slot[]) : []), ...overflow];

  const rowDefs = [
    { kind: 'hero' as const, slots: hero, weight: LAYOUT.rowWeights[0] },
    { kind: 'middle' as const, slots: middle, weight: LAYOUT.rowWeights[1] },
    { kind: 'small' as const, slots: rowSmall, weight: LAYOUT.rowWeights[2] },
    { kind: 'bottom' as const, slots: bottom, weight: LAYOUT.rowWeights[3] },
  ].filter((r) => r.slots.length > 0);

  const totalWeight = rowDefs.reduce((s, r) => s + r.weight, 0);
  const usableH = right.h - gap * Math.max(0, rowDefs.length - 1);
  let y = right.y;
  const rows: LookbookLayout['rows'] = [];
  const cells: Cell[] = [];

  for (const row of rowDefs) {
    const h = (usableH * row.weight) / totalWeight;
    const rect: Rect = { x: right.x, y, w: right.w, h };
    rows.push({ kind: row.kind, rect });
    if (row.kind === 'hero' && row.slots.length === 2) {
      // Outer layered over top: top sits up and to the right, outer down and to the left.
      const k = 0.8;
      const w = rect.w * k;
      const hh = rect.h * k;
      cells.push({ slot: 'top', z: 0, rect: { x: rect.x + rect.w - w, y: rect.y, w, h: hh } });
      cells.push({ slot: 'outer', z: 1, rect: { x: rect.x, y: rect.y + rect.h - hh, w, h: hh } });
    } else {
      columns(rect, row.slots.length, gap).forEach((r, i) =>
        cells.push({ slot: row.slots[i]!, z: 0, rect: r }),
      );
    }
    y += h + gap;
  }

  return {
    width: W,
    height: H,
    padding: pad,
    left,
    right,
    rows,
    cells,
    credit: { x: W - pad, y: H - pad * 0.35, size: Math.round(W * 0.018) },
    feather: W * LAYOUT.feather,
  };
}

/** Fit a viewBox into a cell (contain), centred, at `fill` of the cell. */
export function fitInto(
  viewBox: readonly [number, number, number, number],
  cell: Rect,
  fill = 0.86,
): { scale: number; tx: number; ty: number } {
  const [vx, vy, vw, vh] = viewBox;
  const scale = Math.min(cell.w / vw, cell.h / vh) * fill;
  return {
    scale,
    tx: cell.x + (cell.w - vw * scale) / 2 - vx * scale,
    ty: cell.y + (cell.h - vh * scale) / 2 - vy * scale,
  };
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

export const PAGE_BACKGROUND = '#F4EFE8';
/** Horizontal figure units that must fit in the photo column (body + arms + a little air). */
export const FIGURE_SPAN_UNITS = 300;
const CREDIT_COLOR = '#6E645A';

export type ComposeInput = {
  size: { width: number; height: number };
  scene: Scene;
  /** Dressed figure pieces (body, worn garments, hair) and the body height scale. */
  figure: { pieces: readonly Piece[]; heightScale: number };
  /** Flat-lay piece per slot (drawing in its own viewBox). */
  items: { slot: Slot; piece: Piece }[];
  /** Font for the credit; skipped when null (e.g. in tests). */
  font: SkFont | null;
};

/** Draws the left photo column (scene + figure) into `rect`. Also used for item-less previews. */
export function drawFigureColumn(
  canvas: SkCanvas,
  rect: Rect,
  scene: Scene,
  figure: ComposeInput['figure'],
  feather = 0,
  background = PAGE_BACKGROUND,
): void {
  canvas.save();
  canvas.clipRect(Skia.XYWHRect(rect.x, rect.y, rect.w, rect.h), ClipOp.Intersect, true);
  canvas.translate(rect.x, rect.y);
  // Fit by height: the body (with arms) spans ~300 of the 400 viewBox units.
  const placement = figurePlacement(rect.w, rect.h * 0.95, figure.heightScale, FIGURE_SPAN_UNITS);
  placement.ty += rect.h * 0.025;
  const [footX, footY] = fromFigure(placement, 200, 968);
  drawScene(canvas, { x: 0, y: 0, w: rect.w, h: rect.h }, scene, {
    x: footX,
    y: footY,
    scale: placement.scale,
  });
  canvas.save();
  applyPlacement(canvas, placement);
  drawPieces(canvas, figure.pieces);
  canvas.restore();
  canvas.restore();

  if (feather > 0) {
    // Soft edges: a blurred stroke in the page colour along the border fades the photo out.
    const edge = Skia.Paint();
    edge.setAntiAlias(true);
    edge.setColor(Skia.Color(background));
    edge.setStyle(PaintStyle.Stroke);
    edge.setStrokeWidth(feather * 1.6);
    edge.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, feather * 0.6, true));
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(rect.x, rect.y, rect.w, rect.h), feather, feather),
      edge,
    );
  }
}

/** Draws one flat-lay item fitted into `cell`, with a soft contact shadow. */
export function drawItem(canvas: SkCanvas, cell: Rect, piece: Piece): void {
  const { scale, tx, ty } = fitInto(piece.drawing.viewBox, cell);
  canvas.save();
  canvas.translate(tx, ty);
  canvas.scale(scale, scale);
  const shadow = Skia.Paint();
  shadow.setAntiAlias(true);
  shadow.setColor(Skia.Color('#3B2E22'));
  shadow.setAlphaf(0.16);
  shadow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 6 / scale, true));
  canvas.save();
  canvas.translate(0, 5 / scale);
  canvas.drawPath(piece.drawing.silhouette, shadow);
  canvas.restore();
  drawPieces(canvas, [piece]);
  canvas.restore();
}

export function composeLookbook(canvas: SkCanvas, input: ComposeInput): LookbookLayout {
  const layout = layoutLookbook(
    input.size,
    input.items.map((i) => i.slot),
  );
  canvas.clear(Skia.Color(PAGE_BACKGROUND));

  drawFigureColumn(canvas, layout.left, input.scene, input.figure, layout.feather);

  const bySlot = new Map(input.items.map((i) => [i.slot, i.piece]));
  for (const cell of [...layout.cells].sort((a, b) => a.z - b.z)) {
    const piece = bySlot.get(cell.slot);
    if (!piece) continue;
    canvas.save();
    canvas.clipRect(
      Skia.XYWHRect(layout.right.x, 0, layout.right.w, layout.height),
      ClipOp.Intersect,
      true,
    );
    drawItem(canvas, cell.rect, piece);
    canvas.restore();
  }

  if (input.font) {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(CREDIT_COLOR));
    const w = input.font.measureText(APP_CREDIT).width;
    canvas.drawText(APP_CREDIT, layout.credit.x - w, layout.credit.y, p, input.font);
  }
  return layout;
}
