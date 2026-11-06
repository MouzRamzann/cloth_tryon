/**
 * Body builder options and their mapping to the outfit spec's `body` labels.
 * All lists here are the app's catalogue; labels are what the render backend reads.
 */
import type { Body, Build, Height, Presentation } from './outfitSpec';

export type Option<T extends string> = { readonly id: T; readonly label: string };

export const PRESENTATION_OPTIONS = [
  { id: 'woman', label: 'Woman' },
  { id: 'man', label: 'Man' },
  { id: 'person', label: 'Person' },
] as const satisfies readonly Option<Presentation>[];

/** Builds with v0 body templates. (`athletic` exists in the spec but has no art yet.) */
export const BUILD_OPTIONS = [
  { id: 'slim', label: 'Slim' },
  { id: 'average', label: 'Average' },
  { id: 'curvy', label: 'Curvy' },
  { id: 'broad', label: 'Broad' },
] as const satisfies readonly Option<Build>[];

export const HEIGHT_OPTIONS = [
  { id: 'short', label: 'Short' },
  { id: 'average height', label: 'Average' },
  { id: 'tall', label: 'Tall' },
] as const satisfies readonly Option<Height>[];

/** Vertical scale of the 2D figure per height label (the 3D body uses the height slider). */
export const HEIGHT_SCALE: Record<Height, number> = {
  short: 0.93,
  'average height': 1,
  tall: 1.06,
};

export const SKIN_TONES = [
  { id: 'fair', label: 'fair', hex: '#F3D9C6' },
  { id: 'light', label: 'light', hex: '#E6BFA0' },
  { id: 'light-brown', label: 'light brown', hex: '#C99470' },
  { id: 'medium-brown', label: 'medium brown', hex: '#A06D4B' },
  { id: 'brown', label: 'brown', hex: '#77492F' },
  { id: 'deep-brown', label: 'deep brown', hex: '#4B2E20' },
] as const;

/** `{color}` is replaced with the hair colour label. Ids match the 3D model's hair parts. */
export const HAIR_STYLES = [
  { id: 'messy', name: 'Messy', label: 'short messy {color} hair' },
  { id: 'crop', name: 'Crop', label: 'short cropped {color} hair' },
  { id: 'fringe', name: 'Swept fringe', label: 'short {color} hair with a long swept fringe' },
  { id: 'slicked', name: 'Slicked back', label: 'short slicked-back {color} hair' },
  { id: 'sidebob', name: 'Side bob', label: 'asymmetric {color} bob' },
  { id: 'wavy', name: 'Wavy bob', label: 'thick wavy {color} hair, medium length' },
  { id: 'long', name: 'Long', label: 'long straight {color} hair' },
  { id: 'ponytail', name: 'Ponytail', label: 'long {color} hair tied in a ponytail' },
  { id: 'braid', name: 'Side braid', label: '{color} hair swept into a side braid' },
  { id: 'curly', name: 'Afro', label: 'voluminous curly {color} hair, afro' },
] as const;

export const HAIR_COLORS = [
  { id: 'black', label: 'black', hex: '#1A1411' },
  { id: 'dark-brown', label: 'dark brown', hex: '#3A2619' },
  { id: 'brown', label: 'brown', hex: '#6B4A2B' },
  { id: 'auburn', label: 'auburn', hex: '#7E3A1E' },
  { id: 'blonde', label: 'blonde', hex: '#C9A56A' },
  { id: 'grey', label: 'grey', hex: '#9A958F' },
] as const;

export type SkinToneId = (typeof SKIN_TONES)[number]['id'];
export type HairStyleId = (typeof HAIR_STYLES)[number]['id'];

/** The 2D figure and generated mannequin only have four hairstyles; the nearest one for each id. */
export type BasicHairStyle = 'crop' | 'wavy' | 'long' | 'curly';
const BASIC_HAIR: Record<HairStyleId, BasicHairStyle> = {
  messy: 'crop',
  crop: 'crop',
  fringe: 'crop',
  slicked: 'crop',
  sidebob: 'wavy',
  wavy: 'wavy',
  long: 'long',
  ponytail: 'long',
  braid: 'long',
  curly: 'curly',
};
export const basicHairStyle = (id: HairStyleId): BasicHairStyle => BASIC_HAIR[id] ?? 'crop';
export type HairColorId = (typeof HAIR_COLORS)[number]['id'];
export type BodyBuild = (typeof BUILD_OPTIONS)[number]['id'];

// ---------------------------------------------------------------------------
// Body shape: every slider is -1..1 and drives one anatomical morph target pair in the 3D model.
// ---------------------------------------------------------------------------

export const SHAPE_AXES = [
  { id: 'height', label: 'Height', group: 'Overall' },
  { id: 'fat', label: 'Body fat', group: 'Overall' },
  { id: 'muscle', label: 'Muscle', group: 'Overall' },
  { id: 'bust', label: 'Bust', group: 'Overall', only: ['woman', 'person'] },
  { id: 'shoulders', label: 'Shoulder width', group: 'Upper body' },
  { id: 'chest', label: 'Chest', group: 'Upper body' },
  { id: 'back', label: 'V-taper', group: 'Upper body' },
  { id: 'arms', label: 'Arm muscle', group: 'Upper body' },
  { id: 'armSize', label: 'Arm size', group: 'Upper body' },
  { id: 'neck', label: 'Neck', group: 'Upper body' },
  { id: 'waist', label: 'Waist', group: 'Core' },
  { id: 'belly', label: 'Belly', group: 'Core' },
  { id: 'abs', label: 'Abs definition', group: 'Core' },
  { id: 'hips', label: 'Hips', group: 'Lower body' },
  { id: 'glutes', label: 'Glutes', group: 'Lower body' },
  { id: 'thighs', label: 'Thigh muscle', group: 'Lower body' },
  { id: 'thighSize', label: 'Thigh size', group: 'Lower body' },
  { id: 'calves', label: 'Calves', group: 'Lower body' },
] as const;

export type ShapeAxis = (typeof SHAPE_AXES)[number]['id'];
export type BodyShape = Record<ShapeAxis, number>;

export const NEUTRAL_SHAPE = Object.fromEntries(SHAPE_AXES.map((a) => [a.id, 0])) as BodyShape;

/** Builds are starting points; every slider can be adjusted afterwards. */
export const BUILD_PRESETS: Record<BodyBuild, Partial<BodyShape>> = {
  slim: {
    fat: -0.75,
    shoulders: -0.15,
    waist: -0.45,
    hips: -0.3,
    armSize: -0.45,
    thighSize: -0.45,
    glutes: -0.3,
    neck: -0.2,
  },
  average: {},
  curvy: {
    fat: 0.45,
    bust: 0.65,
    waist: -0.15,
    hips: 0.75,
    glutes: 0.8,
    thighSize: 0.55,
    armSize: 0.2,
  },
  broad: {
    fat: -0.15,
    muscle: 0.9,
    shoulders: 0.65,
    chest: 0.75,
    back: 0.8,
    arms: 0.8,
    abs: 0.7,
    thighs: 0.6,
    calves: 0.5,
    neck: 0.5,
  },
};

export const shapeForBuild = (build: BodyBuild): BodyShape => ({
  ...NEUTRAL_SHAPE,
  ...BUILD_PRESETS[build],
});

/** Height slider -1..1 → vertical scale (about ±9%, roughly ±15 cm). */
export const heightScaleOf = (shape: Pick<BodyShape, 'height'>) => 1 + shape.height * 0.09;

/** Spec height label from the slider. */
export const heightLabelOf = (shape: Pick<BodyShape, 'height'>): Height =>
  shape.height <= -0.33 ? 'short' : shape.height >= 0.33 ? 'tall' : 'average height';

/** Height slider value for a spec label (used when loading a spec). */
export const HEIGHT_FROM_LABEL: Record<Height, number> = {
  short: -0.6,
  'average height': 0,
  tall: 0.6,
};

export const axisApplies = (axis: (typeof SHAPE_AXES)[number], presentation: Presentation) =>
  !('only' in axis) || (axis.only as readonly string[]).includes(presentation);

/** What the body builder edits. Stored locally; converted to spec labels with `toSpecBody`. */
export type BodyConfig = {
  presentation: Presentation;
  build: BodyBuild;
  height: Height;
  skinTone: SkinToneId;
  hairStyle: HairStyleId;
  hairColor: HairColorId;
  /** Fine-grained shape, -1..1 per axis. `build` is the preset it started from. */
  shape: BodyShape;
};

export const DEFAULT_BODY: BodyConfig = {
  presentation: 'woman',
  build: 'average',
  height: 'average height',
  skinTone: 'light-brown',
  hairStyle: 'wavy',
  hairColor: 'dark-brown',
  shape: shapeForBuild('average'),
};

const byId = <T extends { id: string }>(list: readonly T[], id: string): T => {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`Unknown option: ${id}`);
  return found;
};

export const skinTone = (id: SkinToneId) => byId(SKIN_TONES, id);
export const hairStyle = (id: HairStyleId) => byId(HAIR_STYLES, id);
export const hairColor = (id: HairColorId) => byId(HAIR_COLORS, id);

export function hairLabel(style: HairStyleId, color: HairColorId): string {
  return hairStyle(style).label.replace('{color}', hairColor(color).label);
}

export function toSpecBody(config: BodyConfig): Body {
  return {
    presentation: config.presentation,
    build: config.build,
    height: config.height,
    skin_tone: skinTone(config.skinTone).label,
    hair: hairLabel(config.hairStyle, config.hairColor),
  };
}

/** Repairs a stored config (e.g. after an option is removed) by falling back to defaults. */
export function sanitizeBody(input: Partial<Record<keyof BodyConfig, unknown>>): BodyConfig {
  const pick = <K extends keyof BodyConfig>(key: K, list: readonly { id: string }[]) =>
    (list.some((o) => o.id === input[key]) ? input[key] : DEFAULT_BODY[key]) as BodyConfig[K];
  const build = pick('build', BUILD_OPTIONS);
  const height = pick('height', HEIGHT_OPTIONS);
  const raw = (input.shape && typeof input.shape === 'object' ? input.shape : null) as Record<
    string,
    unknown
  > | null;
  const shape = raw
    ? (Object.fromEntries(
        SHAPE_AXES.map((a) => {
          const v = raw[a.id];
          return [
            a.id,
            typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0,
          ];
        }),
      ) as BodyShape)
    : { ...shapeForBuild(build), height: HEIGHT_FROM_LABEL[height] };
  return {
    presentation: pick('presentation', PRESENTATION_OPTIONS),
    build,
    height: heightLabelOf(shape),
    skinTone: pick('skinTone', SKIN_TONES),
    hairStyle: pick('hairStyle', HAIR_STYLES),
    hairColor: pick('hairColor', HAIR_COLORS),
    shape,
  };
}

/** Applies a patch, keeping `height` (spec label) in step with the height slider and resetting the
 * shape to the preset when the build changes. */
export function applyBodyPatch(body: BodyConfig, patch: Partial<BodyConfig>): BodyConfig {
  const next = { ...body, ...patch };
  if (patch.build && patch.build !== body.build && !patch.shape) {
    next.shape = { ...shapeForBuild(patch.build), height: body.shape.height };
  }
  next.height = heightLabelOf(next.shape);
  return next;
}
