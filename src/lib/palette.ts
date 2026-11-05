/**
 * Curated palette. Users pick from these 24 colours only (no free picker), which keeps the
 * future backend item cache small. Names are the human labels sent in the outfit spec.
 */

export type PaletteColor = { readonly name: string; readonly hex: string };

/** A colour as it appears in the outfit spec: `[name, hex]`. */
export type ColorPair = [name: string, hex: string];

export const PALETTE = [
  // Neutrals
  { name: 'black', hex: '#111111' },
  { name: 'charcoal', hex: '#3A3A3C' },
  { name: 'grey', hex: '#8E8E8E' },
  { name: 'white', hex: '#FAFAF7' },
  { name: 'off-white', hex: '#F2EEE4' },
  { name: 'cream', hex: '#EADFC8' },
  { name: 'beige', hex: '#D8C3A5' },
  { name: 'camel', hex: '#B8865B' },
  { name: 'tan', hex: '#A97C50' },
  { name: 'brown', hex: '#6B4A33' },
  { name: 'chocolate', hex: '#3E2A1E' },
  // Greens
  { name: 'olive', hex: '#5F6B3A' },
  { name: 'khaki', hex: '#A39E6E' },
  { name: 'sage', hex: '#9CAF94' },
  { name: 'forest green', hex: '#2F4A36' },
  // Blues
  { name: 'navy', hex: '#1E3A5F' },
  { name: 'denim blue', hex: '#4A6A8E' },
  { name: 'sky blue', hex: '#A9C7E2' },
  // Warm
  { name: 'burgundy', hex: '#6D1F2C' },
  { name: 'red', hex: '#B3262E' },
  { name: 'rust', hex: '#A4502A' },
  { name: 'mustard', hex: '#C9A13B' },
  { name: 'blush pink', hex: '#E7B9B3' },
  { name: 'lavender', hex: '#B8ADD3' },
] as const satisfies readonly PaletteColor[];

export type PaletteColorName = (typeof PALETTE)[number]['name'];

const BY_NAME = new Map<string, PaletteColor>(PALETTE.map((c) => [c.name, c]));
const BY_HEX = new Map<string, PaletteColor>(PALETTE.map((c) => [c.hex.toUpperCase(), c]));

export function getPaletteColor(name: string): PaletteColor | undefined {
  return BY_NAME.get(name);
}

export function isPaletteColor(pair: ColorPair): boolean {
  const byName = BY_NAME.get(pair[0]);
  return byName !== undefined && byName.hex.toUpperCase() === pair[1].toUpperCase();
}

/** `[name, hex]` pair for a palette colour. Throws on unknown names so typos fail loudly. */
export function colorPair(name: PaletteColorName): ColorPair {
  const c = BY_NAME.get(name);
  if (!c) throw new Error(`Unknown palette colour: ${name}`);
  return [c.name, c.hex];
}

export function paletteColorByHex(hex: string): PaletteColor | undefined {
  return BY_HEX.get(hex.toUpperCase());
}
