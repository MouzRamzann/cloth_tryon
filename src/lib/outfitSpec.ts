/**
 * The outfit spec: the contract between the app and the render backend.
 *
 * Field names and enum values here are consumed verbatim by the backend. Do not rename them.
 * The same schema is reused by the `render-look` Edge Function (phase 6).
 */
import { z } from 'zod';

import { sha256Hex } from './sha256';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const PRESENTATIONS = ['man', 'woman', 'person'] as const;
export const BUILDS = ['slim', 'average', 'athletic', 'curvy', 'broad'] as const;
export const HEIGHTS = ['short', 'average height', 'tall'] as const;
export const SLOTS = [
  'outer',
  'top',
  'bottom',
  'shoes',
  'bag',
  'watch',
  'necklace',
  'belt',
  'cap',
  'glasses',
  'earbuds_case',
] as const;
export const FILL_TYPES = ['solid', 'stripes', 'gingham', 'tartan', 'dots', 'two_tone'] as const;
export const DIRECTIONS = ['vertical', 'horizontal'] as const;
export const SCALES = ['small', 'medium', 'large'] as const;
export const SCENES = ['beige_mirror', 'street', 'cafe', 'studio'] as const;

/** Number of colours each non-solid fill type takes in `colors`. */
export const FILL_COLOR_COUNT = {
  stripes: 2, // [background, band]
  gingham: 2, // [dark, light]
  tartan: 3, // [base, band, line]
  dots: 2, // [background, dot]
  two_tone: 2,
} as const satisfies Record<Exclude<FillType, 'solid'>, number>;

/** Which optional fill fields apply to which fill type. */
const DIRECTION_TYPES: readonly FillType[] = ['stripes', 'two_tone'];
const SCALE_TYPES: readonly FillType[] = ['stripes', 'gingham', 'tartan', 'dots'];

export const DEFAULT_STRIPE_RATIO = 0.4;
export const DEFAULT_SCALE: Scale = 'medium';
export const DEFAULT_DIRECTION: Direction = 'vertical';

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const HEX = /^#[0-9A-Fa-f]{6}$/;

export const colorPairSchema = z.tuple([z.string().min(1), z.string().regex(HEX)]);

export const fillSchema = z
  .strictObject({
    type: z.enum(FILL_TYPES),
    color: colorPairSchema.optional(),
    colors: z.array(colorPairSchema).optional(),
    direction: z.enum(DIRECTIONS).optional(),
    scale: z.enum(SCALES).optional(),
    stripe_ratio: z.number().gt(0).lt(1).optional(),
  })
  .superRefine((fill, ctx) => {
    if (fill.type === 'solid') {
      if (!fill.color) ctx.addIssue({ code: 'custom', message: 'solid fill needs `color`' });
      if (fill.colors)
        ctx.addIssue({ code: 'custom', message: 'solid fill must not set `colors`' });
    } else {
      if (fill.color) {
        ctx.addIssue({ code: 'custom', message: `${fill.type} fill must use \`colors\`` });
      }
      const want = FILL_COLOR_COUNT[fill.type];
      if (fill.colors?.length !== want) {
        ctx.addIssue({ code: 'custom', message: `${fill.type} fill needs ${want} colours` });
      }
    }
    if (fill.direction && !DIRECTION_TYPES.includes(fill.type)) {
      ctx.addIssue({ code: 'custom', message: `\`direction\` does not apply to ${fill.type}` });
    }
    if (fill.scale && !SCALE_TYPES.includes(fill.type)) {
      ctx.addIssue({ code: 'custom', message: `\`scale\` does not apply to ${fill.type}` });
    }
    if (fill.stripe_ratio !== undefined && fill.type !== 'stripes') {
      ctx.addIssue({ code: 'custom', message: '`stripe_ratio` only applies to stripes' });
    }
  });

export const itemSchema = z.strictObject({
  slot: z.enum(SLOTS),
  type: z.string().min(1),
  fit: z.string().min(1).optional(),
  details: z.string().min(1).optional(),
  worn: z.boolean(),
  fill: fillSchema,
});

export const bodySchema = z.strictObject({
  presentation: z.enum(PRESENTATIONS),
  build: z.enum(BUILDS),
  height: z.enum(HEIGHTS),
  skin_tone: z.string().min(1),
  hair: z.string().min(1),
});

export const outfitSpecSchema = z
  .strictObject({
    body: bodySchema,
    items: z.array(itemSchema),
    scene: z.enum(SCENES),
  })
  .superRefine((spec, ctx) => {
    const seen = new Set<string>();
    for (const item of spec.items) {
      if (seen.has(item.slot)) {
        ctx.addIssue({ code: 'custom', message: `duplicate slot: ${item.slot}` });
      }
      seen.add(item.slot);
    }
  });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Presentation = (typeof PRESENTATIONS)[number];
export type Build = (typeof BUILDS)[number];
export type Height = (typeof HEIGHTS)[number];
export type Slot = (typeof SLOTS)[number];
export type FillType = (typeof FILL_TYPES)[number];
export type Direction = (typeof DIRECTIONS)[number];
export type Scale = (typeof SCALES)[number];
export type Scene = (typeof SCENES)[number];

export type SpecColorPair = z.infer<typeof colorPairSchema>;
export type Fill = z.infer<typeof fillSchema>;
export type OutfitItem = z.infer<typeof itemSchema>;
export type Body = z.infer<typeof bodySchema>;
export type OutfitSpec = z.infer<typeof outfitSpecSchema>;

// ---------------------------------------------------------------------------
// Validation, canonical form, hashing
// ---------------------------------------------------------------------------

export function parseSpec(input: unknown): OutfitSpec {
  return outfitSpecSchema.parse(input);
}

export function safeParseSpec(input: unknown) {
  return outfitSpecSchema.safeParse(input);
}

const slotOrder = (slot: Slot) => SLOTS.indexOf(slot);
const normPair = ([name, hex]: SpecColorPair): SpecColorPair => [name, hex.toUpperCase()];

function canonicalFill(fill: Fill): Fill {
  if (fill.type === 'solid') {
    return { type: 'solid', color: normPair(fill.color!) };
  }
  const out: Fill = { type: fill.type, colors: fill.colors!.map(normPair) };
  if (DIRECTION_TYPES.includes(fill.type)) out.direction = fill.direction ?? DEFAULT_DIRECTION;
  if (SCALE_TYPES.includes(fill.type)) out.scale = fill.scale ?? DEFAULT_SCALE;
  if (fill.type === 'stripes') out.stripe_ratio = fill.stripe_ratio ?? DEFAULT_STRIPE_RATIO;
  return out;
}

/**
 * Validates the spec and returns its canonical form: defaults filled in, hex upper-cased,
 * items ordered by slot. Two specs that render the same look have the same canonical form.
 */
export function canonicalizeSpec(spec: OutfitSpec): OutfitSpec {
  const valid = parseSpec(spec);
  const items = [...valid.items]
    .sort((a, b) => slotOrder(a.slot) - slotOrder(b.slot))
    .map((item): OutfitItem => {
      const out: OutfitItem = {
        slot: item.slot,
        type: item.type,
        worn: item.worn,
        fill: item.fill,
      };
      if (item.fit) out.fit = item.fit;
      if (item.details) out.details = item.details;
      out.fill = canonicalFill(item.fill);
      return out;
    });
  return { body: { ...valid.body }, items, scene: valid.scene };
}

/** JSON.stringify with recursively sorted object keys (arrays keep their order). */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

/** Canonical JSON string sent to the render backend. Throws if the spec is invalid. */
export function specToJson(spec: OutfitSpec): string {
  return stableStringify(canonicalizeSpec(spec));
}

/** SHA-256 (hex) of `specToJson(spec)`. Stable across key order, defaults and item order. */
export function specHash(spec: OutfitSpec): string {
  return sha256Hex(specToJson(spec));
}
