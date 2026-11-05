/**
 * Outfit editing model. All edits are pure functions returning a new outfit, so undo/redo is a
 * simple stack of snapshots and nothing here can touch the network.
 */
import { toSpecBody, type BodyConfig } from './body';
import { getGarment, type GarmentDef } from './catalog';
import {
  DEFAULT_DIRECTION,
  DEFAULT_SCALE,
  FILL_COLOR_COUNT,
  SLOTS,
  type Direction,
  type Fill,
  type FillType,
  type OutfitItem,
  type OutfitSpec,
  type Scale,
  type Scene,
  type Slot,
} from './outfitSpec';
import { colorPair, getPaletteColor, type ColorPair, type PaletteColorName } from './palette';
import { luminance } from './patterns';

export type ItemState = {
  garmentId: string;
  fit?: string;
  fill: Fill;
  worn: boolean;
};

export type Outfit = Partial<Record<Slot, ItemState>>;

// ---------------------------------------------------------------------------
// Fills
// ---------------------------------------------------------------------------

export const FILL_TYPE_OPTIONS: readonly { id: FillType; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'gingham', label: 'Gingham' },
  { id: 'tartan', label: 'Tartan' },
  { id: 'dots', label: 'Dots' },
  { id: 'two_tone', label: 'Two-tone' },
];

/** Labels for each colour slot of a fill type, for the picker UI. */
export const FILL_COLOR_LABELS: Record<FillType, readonly string[]> = {
  solid: ['Colour'],
  stripes: ['Base', 'Stripe'],
  gingham: ['Dark', 'Light'],
  tartan: ['Base', 'Band', 'Line'],
  dots: ['Base', 'Dot'],
  two_tone: ['Main', 'Accent'],
};

export const fillColors = (fill: Fill): ColorPair[] =>
  fill.type === 'solid' ? [fill.color!] : fill.colors!.map((c) => [c[0], c[1]] as ColorPair);

/** A palette colour that reads well next to `name`. */
export function contrastColor(name: string): ColorPair {
  const c = getPaletteColor(name);
  if (!c) return colorPair('off-white');
  return luminance(c.hex) > 0.35 ? colorPair('navy') : colorPair('off-white');
}

export const solidFill = (name: PaletteColorName): Fill => ({
  type: 'solid',
  color: colorPair(name),
});

/** Switch fill type, keeping the colours the user already chose where possible. */
export function changeFillType(fill: Fill, type: FillType): Fill {
  if (type === fill.type) return fill;
  const current = fillColors(fill);
  const first = current[0]!;
  if (type === 'solid') return { type, color: first };

  const want = FILL_COLOR_COUNT[type];
  const colors: ColorPair[] = [first];
  colors.push(current[1] ?? contrastColor(first[0]));
  if (want === 3) colors.push(current[2] ?? colorPair(first[0] === 'red' ? 'mustard' : 'red'));

  const out: Fill = { type, colors: colors.slice(0, want) };
  if (type === 'stripes' || type === 'two_tone') {
    out.direction = fill.direction ?? DEFAULT_DIRECTION;
  }
  if (type !== 'two_tone') out.scale = fill.scale ?? DEFAULT_SCALE;
  return out;
}

export function setFillColor(fill: Fill, index: number, name: PaletteColorName): Fill {
  const pair = colorPair(name);
  if (fill.type === 'solid') return { ...fill, color: pair };
  const colors = fillColors(fill);
  if (index < 0 || index >= colors.length) return fill;
  colors[index] = pair;
  return { ...fill, colors };
}

export function setFillScale(fill: Fill, scale: Scale): Fill {
  return fill.type === 'solid' || fill.type === 'two_tone' ? fill : { ...fill, scale };
}

export function setFillDirection(fill: Fill, direction: Direction): Fill {
  return fill.type === 'stripes' || fill.type === 'two_tone' ? { ...fill, direction } : fill;
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export function newItem(garment: GarmentDef): ItemState {
  return {
    garmentId: garment.id,
    fit: garment.defaultFit,
    fill: solidFill(garment.defaultColor as PaletteColorName),
    worn: true,
  };
}

/** Put a garment in its slot. Keeps the slot's current fill; keeps the fit if the new garment has it. */
export function setGarment(outfit: Outfit, garmentId: string): Outfit {
  const g = getGarment(garmentId);
  const prev = outfit[g.slot];
  if (prev?.garmentId === garmentId) return outfit;
  const item = newItem(g);
  if (prev) {
    item.fill = prev.fill;
    item.worn = g.canBeFlatOnly ? prev.worn : true;
    if (prev.fit && g.fits.some((f) => f.id === prev.fit)) item.fit = prev.fit;
  }
  return { ...outfit, [g.slot]: item };
}

export function updateItem(outfit: Outfit, slot: Slot, patch: Partial<ItemState>): Outfit {
  const prev = outfit[slot];
  if (!prev) return outfit;
  return { ...outfit, [slot]: { ...prev, ...patch } };
}

export function updateFill(outfit: Outfit, slot: Slot, fn: (fill: Fill) => Fill): Outfit {
  const prev = outfit[slot];
  if (!prev) return outfit;
  const fill = fn(prev.fill);
  return fill === prev.fill ? outfit : { ...outfit, [slot]: { ...prev, fill } };
}

export function removeItem(outfit: Outfit, slot: Slot): Outfit {
  if (!outfit[slot]) return outfit;
  const next = { ...outfit };
  delete next[slot];
  return next;
}

export const DEFAULT_OUTFIT: Outfit = {
  top: { ...newItem(getGarment('crew-neck-tshirt')) },
  bottom: { ...newItem(getGarment('straight-jeans')) },
  shoes: { ...newItem(getGarment('low-top-sneakers')) },
};

/** Drops items that reference unknown garments or fits (e.g. after a catalogue change). */
export function sanitizeOutfit(input: unknown): Outfit {
  if (!input || typeof input !== 'object') return DEFAULT_OUTFIT;
  const out: Outfit = {};
  for (const [slot, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!(SLOTS as readonly string[]).includes(slot) || !raw || typeof raw !== 'object') continue;
    const item = raw as ItemState;
    try {
      const g = getGarment(item.garmentId);
      if (g.slot !== slot) continue;
      const fit = g.fits.some((f) => f.id === item.fit) ? item.fit : g.defaultFit;
      out[slot as Slot] = { garmentId: g.id, fit, fill: item.fill, worn: item.worn !== false };
    } catch {
      continue;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

export function toSpecItem(slot: Slot, item: ItemState): OutfitItem {
  const g = getGarment(item.garmentId);
  const out: OutfitItem = { slot, type: g.type, worn: item.worn, fill: item.fill };
  const fit = g.fits.find((f) => f.id === item.fit);
  if (fit) out.fit = fit.label;
  return out;
}

export function buildSpec(body: BodyConfig, outfit: Outfit, scene: Scene): OutfitSpec {
  const items = SLOTS.flatMap((slot) => {
    const item = outfit[slot];
    return item ? [toSpecItem(slot, item)] : [];
  });
  return { body: toSpecBody(body), items, scene };
}
