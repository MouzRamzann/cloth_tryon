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

/** Vertical scale of the figure per height. Applied around the feet. */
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

/** `{color}` is replaced with the hair colour label. */
export const HAIR_STYLES = [
  { id: 'crop', name: 'Crop', label: 'short cropped {color} hair' },
  { id: 'wavy', name: 'Wavy', label: 'thick wavy {color} hair, medium length' },
  { id: 'long', name: 'Long', label: 'long straight {color} hair' },
  { id: 'curly', name: 'Curly', label: 'voluminous curly {color} hair, shoulder length' },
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
export type HairColorId = (typeof HAIR_COLORS)[number]['id'];
export type BodyBuild = (typeof BUILD_OPTIONS)[number]['id'];

/** What the body builder edits. Stored locally; converted to spec labels with `toSpecBody`. */
export type BodyConfig = {
  presentation: Presentation;
  build: BodyBuild;
  height: Height;
  skinTone: SkinToneId;
  hairStyle: HairStyleId;
  hairColor: HairColorId;
};

export const DEFAULT_BODY: BodyConfig = {
  presentation: 'woman',
  build: 'average',
  height: 'average height',
  skinTone: 'light-brown',
  hairStyle: 'wavy',
  hairColor: 'dark-brown',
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
  return {
    presentation: pick('presentation', PRESENTATION_OPTIONS),
    build: pick('build', BUILD_OPTIONS),
    height: pick('height', HEIGHT_OPTIONS),
    skinTone: pick('skinTone', SKIN_TONES),
    hairStyle: pick('hairStyle', HAIR_STYLES),
    hairColor: pick('hairColor', HAIR_COLORS),
  };
}
