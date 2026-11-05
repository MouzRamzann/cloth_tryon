/**
 * v0 garment and accessory catalogue. Pure data, shared by the app and the template generator.
 *
 * `type` and fit `label`s are sent to the render backend in the outfit spec, so keep them plain
 * descriptive English. No brands or brand-like names.
 */
import type { Slot } from './outfitSpec';

export type FitDef = { readonly id: string; readonly label: string };

export type GarmentDef = {
  readonly id: string;
  readonly slot: Slot;
  /** Short UI name. */
  readonly name: string;
  /** Spec `type` label. */
  readonly type: string;
  /** Empty for items with no fit choice (most accessories). */
  readonly fits: readonly FitDef[];
  readonly defaultFit?: string;
  /** Paintable regions that take colour[1] when the fill is two-tone. */
  readonly accentRegions: readonly string[];
  /** Default colour (palette name) when first added. */
  readonly defaultColor: string;
  /** Worn art differs per body (presentation + build). False = one `any` file. */
  readonly perBody: boolean;
  /** Accessories can be shown in the flat-lay only (`worn: false`). */
  readonly canBeFlatOnly: boolean;
};

const fits = (...ids: string[]): FitDef[] => ids.map((id) => ({ id, label: id }));

export const GARMENTS = [
  // Tops
  {
    id: 'crew-neck-tshirt',
    slot: 'top',
    name: 'Crew tee',
    type: 'crew-neck t-shirt',
    fits: fits('slim', 'regular', 'oversized'),
    defaultFit: 'regular',
    accentRegions: ['collar'],
    defaultColor: 'white',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'camp-collar-shirt',
    slot: 'top',
    name: 'Camp shirt',
    type: 'camp-collar shirt',
    fits: fits('regular', 'relaxed'),
    defaultFit: 'regular',
    accentRegions: ['collar', 'pocket'],
    defaultColor: 'sky blue',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'tank-top',
    slot: 'top',
    name: 'Tank',
    type: 'tank top',
    fits: fits('slim', 'regular'),
    defaultFit: 'regular',
    accentRegions: ['trim'],
    defaultColor: 'black',
    perBody: true,
    canBeFlatOnly: false,
  },
  // Outer
  {
    id: 'zip-up-hoodie',
    slot: 'outer',
    name: 'Zip hoodie',
    type: 'zip-up hoodie',
    fits: fits('regular', 'oversized'),
    defaultFit: 'regular',
    accentRegions: ['hood', 'rib'],
    defaultColor: 'grey',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'overshirt',
    slot: 'outer',
    name: 'Overshirt',
    type: 'overshirt',
    fits: fits('regular', 'oversized'),
    defaultFit: 'regular',
    accentRegions: ['collar', 'pockets', 'cuffs'],
    defaultColor: 'olive',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'bomber-jacket',
    slot: 'outer',
    name: 'Bomber',
    type: 'bomber jacket',
    fits: fits('regular', 'oversized'),
    defaultFit: 'regular',
    accentRegions: ['rib'],
    defaultColor: 'black',
    perBody: true,
    canBeFlatOnly: false,
  },
  // Bottoms
  {
    id: 'cargo-pants',
    slot: 'bottom',
    name: 'Cargo pants',
    type: 'cargo pants',
    fits: fits('regular', 'relaxed'),
    defaultFit: 'relaxed',
    accentRegions: ['pockets'],
    defaultColor: 'olive',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'straight-jeans',
    slot: 'bottom',
    name: 'Jeans',
    type: 'straight jeans',
    fits: fits('slim', 'straight', 'relaxed'),
    defaultFit: 'straight',
    accentRegions: ['waistband'],
    defaultColor: 'denim blue',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'chinos',
    slot: 'bottom',
    name: 'Chinos',
    type: 'chinos',
    fits: fits('slim', 'regular'),
    defaultFit: 'regular',
    accentRegions: ['waistband'],
    defaultColor: 'beige',
    perBody: true,
    canBeFlatOnly: false,
  },
  // Shoes
  {
    id: 'low-top-sneakers',
    slot: 'shoes',
    name: 'Sneakers',
    type: 'low-top sneakers',
    fits: fits('regular', 'chunky'),
    defaultFit: 'regular',
    accentRegions: ['trim'],
    defaultColor: 'white',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'boots',
    slot: 'shoes',
    name: 'Boots',
    type: 'chelsea boots',
    fits: fits('regular', 'chunky'),
    defaultFit: 'regular',
    accentRegions: ['panel'],
    defaultColor: 'chocolate',
    perBody: true,
    canBeFlatOnly: false,
  },
  {
    id: 'loafers',
    slot: 'shoes',
    name: 'Loafers',
    type: 'penny loafers',
    fits: fits('regular', 'chunky'),
    defaultFit: 'regular',
    accentRegions: ['strap'],
    defaultColor: 'black',
    perBody: true,
    canBeFlatOnly: false,
  },
  // Accessories
  {
    id: 'backpack',
    slot: 'bag',
    name: 'Backpack',
    type: 'backpack',
    fits: [],
    accentRegions: ['straps'],
    defaultColor: 'black',
    perBody: true,
    canBeFlatOnly: true,
  },
  {
    id: 'watch',
    slot: 'watch',
    name: 'Watch',
    type: 'analog wristwatch',
    fits: [],
    accentRegions: [],
    defaultColor: 'brown',
    perBody: true,
    canBeFlatOnly: true,
  },
  {
    id: 'chain-necklace',
    slot: 'necklace',
    name: 'Chain',
    type: 'chain necklace',
    fits: [],
    accentRegions: [],
    defaultColor: 'mustard',
    perBody: true,
    canBeFlatOnly: true,
  },
  {
    id: 'sunglasses',
    slot: 'glasses',
    name: 'Sunglasses',
    type: 'sunglasses',
    fits: [],
    accentRegions: [],
    defaultColor: 'black',
    perBody: false,
    canBeFlatOnly: true,
  },
  {
    id: 'cap',
    slot: 'cap',
    name: 'Cap',
    type: 'baseball cap',
    fits: [],
    accentRegions: ['brim'],
    defaultColor: 'navy',
    perBody: false,
    canBeFlatOnly: true,
  },
] as const satisfies readonly GarmentDef[];

export type GarmentId = (typeof GARMENTS)[number]['id'];

export function getGarment(id: string): GarmentDef {
  const g = GARMENTS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown garment: ${id}`);
  return g;
}

export const garmentsForSlot = (slot: Slot): GarmentDef[] =>
  GARMENTS.filter((g) => g.slot === slot);

/** Builder tabs. Accessories groups several spec slots. */
export const TABS = [
  { id: 'outer', label: 'Outer', slots: ['outer'] },
  { id: 'top', label: 'Top', slots: ['top'] },
  { id: 'bottom', label: 'Bottom', slots: ['bottom'] },
  { id: 'shoes', label: 'Shoes', slots: ['shoes'] },
  {
    id: 'accessories',
    label: 'Accessories',
    slots: ['bag', 'watch', 'necklace', 'glasses', 'cap'],
  },
] as const satisfies readonly { id: string; label: string; slots: readonly Slot[] }[];

export type TabId = (typeof TABS)[number]['id'];

export const ACCESSORY_LABELS: Partial<Record<Slot, string>> = {
  bag: 'Bag',
  watch: 'Watch',
  necklace: 'Necklace',
  glasses: 'Glasses',
  cap: 'Cap',
};

export function tabForSlot(slot: Slot): TabId {
  return TABS.find((t) => (t.slots as readonly Slot[]).includes(slot))?.id ?? 'accessories';
}

/**
 * Draw order on the mannequin, bottom to top. Hair is drawn between `HAIR_AFTER` and the rest.
 * Shoes sit under trouser hems; the necklace sits on the top but under outerwear.
 */
export const DRAW_ORDER: readonly Slot[] = [
  'shoes',
  'bottom',
  'belt',
  'top',
  'necklace',
  'outer',
  'watch',
  'bag',
  'earbuds_case',
  'cap',
  'glasses',
];
/** Hair goes after this slot (so caps and glasses sit on top of it). */
export const HAIR_AFTER: Slot = 'earbuds_case';

/** Template variant file name for a garment on a body (without `.json`). */
export function variantName(
  garment: Pick<GarmentDef, 'perBody'>,
  presentation: string,
  build: string,
  fit?: string,
): string {
  const base = garment.perBody ? `${presentation}-${build}` : 'any';
  return fit ? `${base}.${fit}` : base;
}
