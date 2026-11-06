/**
 * Figure assembly: which templates make up the dressed mannequin, how each region is filled, how
 * the 400×1000 figure viewBox maps onto a canvas, and which garment a tap lands on.
 */
import { basicHairStyle, HEIGHT_SCALE, hairColor, skinTone, type BodyConfig } from './body';
import { DRAW_ORDER, getGarment, HAIR_AFTER, type GarmentDef } from './catalog';
import type { Piece, Placement, RegionFill } from './draw/drawFigure';
import { fillShader } from './draw/patternTile';
import type { ItemState, Outfit } from './outfit';
import type { Fill, Slot } from './outfitSpec';
import { prepareDrawing, type PreparedDrawing } from './templates/prepare';
import { templates as defaultLoader, type TemplateLoader } from './templates/loader';

export type { Piece, RegionFill };

export const FIGURE = { width: 400, height: 1000, centerX: 200, sole: 968, top: 20 } as const;

/** Largest height scale, so every option fits the same canvas without reflow. */
const MAX_HEIGHT_SCALE = Math.max(...Object.values(HEIGHT_SCALE));

/**
 * Maps figure coordinates onto a `width × height` canvas: centred, feet near the bottom, scaled
 * so the tallest option still fits. Height is applied around the feet; width grows a little too.
 */
export function figurePlacement(
  width: number,
  height: number,
  heightScale = 1,
  /** Horizontal viewBox units that must stay visible (420 = everything incl. wide sleeves). */
  spanUnits = 420,
): Placement {
  const contentH = (FIGURE.sole - FIGURE.top) * MAX_HEIGHT_SCALE + 24;
  const scale = Math.min(width / spanUnits, height / contentH);
  return {
    tx: width / 2 - FIGURE.centerX * scale,
    ty: height - 12 * scale - FIGURE.sole * scale,
    scale,
    heightScale,
    widthScale: 1 + (heightScale - 1) * 0.35,
    cx: FIGURE.centerX,
    sole: FIGURE.sole,
  };
}

/** Canvas point → figure viewBox point (inverse of `applyPlacement`). */
export function toFigure(p: Placement, x: number, y: number): [number, number] {
  const ux = (x - p.tx) / p.scale;
  const uy = (y - p.ty) / p.scale;
  return [p.cx + (ux - p.cx) / p.widthScale, p.sole + (uy - p.sole) / p.heightScale];
}

/** Figure viewBox point → canvas point. */
export function fromFigure(p: Placement, x: number, y: number): [number, number] {
  const ux = p.cx + (x - p.cx) * p.widthScale;
  const uy = p.sole + (y - p.sole) * p.heightScale;
  return [p.tx + ux * p.scale, p.ty + uy * p.scale];
}

// ---------------------------------------------------------------------------
// Fills
// ---------------------------------------------------------------------------

/**
 * Region fill function for a garment. Solid: one colour everywhere. Patterns: the tile shader
 * everywhere. Two-tone: accent regions take colour[1]; items with no accent regions get a
 * half-and-half split shader instead.
 */
export function garmentFillFor(
  garment: Pick<GarmentDef, 'accentRegions'>,
  fill: Fill,
  unitsPerTile?: number,
  tilePx?: number,
): (regionId: string) => RegionFill {
  if (fill.type === 'solid') {
    const color = fill.color![1];
    return () => ({ color });
  }
  const [c0, c1] = fill.colors!;
  if (fill.type === 'two_tone' && garment.accentRegions.length > 0) {
    const accents = new Set(garment.accentRegions);
    return (id) => ({ color: accents.has(id) ? c1![1] : c0![1] });
  }
  let shader: RegionFill['shader'];
  return () => {
    shader ??= fillShader(fill, unitsPerTile, tilePx);
    return { color: c0![1], shader };
  };
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

export function bodyPiece(body: BodyConfig, loader: TemplateLoader = defaultLoader): Piece {
  const skin = skinTone(body.skinTone).hex;
  return {
    key: 'body',
    drawing: prepareDrawing(loader.body(body.presentation, body.build).worn),
    fillFor: () => ({ color: skin }),
  };
}

export function hairPiece(body: BodyConfig, loader: TemplateLoader = defaultLoader): Piece {
  const hair = hairColor(body.hairColor).hex;
  return {
    key: 'hair',
    drawing: prepareDrawing(loader.hair(basicHairStyle(body.hairStyle)).worn),
    fillFor: () => ({ color: hair }),
  };
}

export function wornDrawing(
  slot: Slot,
  item: ItemState,
  body: BodyConfig,
  loader: TemplateLoader = defaultLoader,
): PreparedDrawing {
  const g = getGarment(item.garmentId);
  const t = loader.garment(slot, g.id, body.presentation, body.build, item.fit);
  return prepareDrawing(t.worn);
}

export function garmentPiece(
  slot: Slot,
  item: ItemState,
  body: BodyConfig,
  loader: TemplateLoader = defaultLoader,
): Piece {
  const g = getGarment(item.garmentId);
  return {
    key: slot,
    drawing: wornDrawing(slot, item, body, loader),
    fillFor: garmentFillFor(g, item.fill),
  };
}

/** All pieces for a dressed figure, in draw order. Items with `worn: false` are skipped. */
export function figurePieces(
  body: BodyConfig,
  outfit: Outfit,
  loader: TemplateLoader = defaultLoader,
): Piece[] {
  const pieces: Piece[] = [bodyPiece(body, loader)];
  for (const slot of DRAW_ORDER) {
    const item = outfit[slot];
    if (item?.worn) pieces.push(garmentPiece(slot, item, body, loader));
    if (slot === HAIR_AFTER) pieces.push(hairPiece(body, loader));
  }
  return pieces;
}

/** The garment slot under a figure-space point (topmost first), or null. */
export function hitTestSlot(pieces: readonly Piece[], fx: number, fy: number): Slot | null {
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i]!;
    if (p.key === 'body' || p.key === 'hair') continue;
    if (p.drawing.silhouette.contains(fx, fy)) return p.key as Slot;
  }
  return null;
}

export const heightScaleFor = (body: BodyConfig) => HEIGHT_SCALE[body.height];
