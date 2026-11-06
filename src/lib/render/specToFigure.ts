/**
 * Reverse mapping: outfit spec (the backend contract) → the app's body config and outfit.
 * The mock render provider works from the spec alone, exactly like the real backend will, so a
 * spec that renders in the mock is a spec the app can produce and vice versa.
 */
import {
  BUILD_OPTIONS,
  DEFAULT_BODY,
  HAIR_COLORS,
  HAIR_STYLES,
  hairLabel,
  HEIGHT_FROM_LABEL,
  shapeForBuild,
  SKIN_TONES,
  type BodyConfig,
} from '../body';
import { GARMENTS } from '../catalog';
import type { ItemState, Outfit } from '../outfit';
import { parseSpec, type OutfitSpec } from '../outfitSpec';

export class SpecMappingError extends Error {}

export function specToFigure(input: OutfitSpec): { body: BodyConfig; outfit: Outfit } {
  const spec = parseSpec(input);
  const b = spec.body;

  const skin = SKIN_TONES.find((s) => s.label === b.skin_tone);
  if (!skin) throw new SpecMappingError(`Unknown skin tone: ${b.skin_tone}`);

  let hair: Pick<BodyConfig, 'hairStyle' | 'hairColor'> | undefined;
  for (const s of HAIR_STYLES) {
    for (const c of HAIR_COLORS) {
      if (hairLabel(s.id, c.id) === b.hair) hair = { hairStyle: s.id, hairColor: c.id };
    }
  }
  if (!hair) throw new SpecMappingError(`Unknown hair: ${b.hair}`);

  // `athletic` has no v0 art; draw it as `average`.
  const build = BUILD_OPTIONS.some((o) => o.id === b.build)
    ? (b.build as BodyConfig['build'])
    : DEFAULT_BODY.build;

  const body: BodyConfig = {
    presentation: b.presentation,
    build,
    height: b.height,
    skinTone: skin.id,
    ...hair,
    shape: { ...shapeForBuild(build), height: HEIGHT_FROM_LABEL[b.height] },
  };

  const outfit: Outfit = {};
  for (const item of spec.items) {
    const g = GARMENTS.find((x) => x.slot === item.slot && x.type === item.type);
    if (!g) throw new SpecMappingError(`Unknown ${item.slot} type: ${item.type}`);
    const fits: readonly { id: string; label: string }[] = g.fits;
    const fit = item.fit ? fits.find((f) => f.label === item.fit)?.id : undefined;
    if (item.fit && !fit) throw new SpecMappingError(`Unknown fit for ${g.id}: ${item.fit}`);
    const state: ItemState = {
      garmentId: g.id,
      fit: fit ?? ('defaultFit' in g ? g.defaultFit : undefined),
      fill: item.fill,
      worn: item.worn,
    };
    outfit[item.slot] = state;
  }
  return { body, outfit };
}
