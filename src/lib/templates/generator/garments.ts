/**
 * Garment generator registry: for each catalogue garment, how to draw it worn (per body and fit)
 * and flat (per fit). `generate-templates.mjs` walks this to write the JSON files.
 */
import { GARMENTS, variantName, type GarmentDef, type GarmentId } from '../../catalog.ts';
import type { TemplateInput } from '../format.ts';
import type { Drawing } from './kit.ts';
import {
  GEN_BUILDS,
  GEN_PRESENTATIONS,
  measurementsFor,
  type Measurements,
} from './measurements.ts';
import {
  backpackFlat,
  backpackWorn,
  capFlat,
  capWorn,
  chainFlat,
  chainWorn,
  sunglassesFlat,
  sunglassesWorn,
  watchFlat,
  watchWorn,
} from './accessories.ts';
import { cargoFlat, cargoWorn, chinosFlat, chinosWorn, jeansFlat, jeansWorn } from './bottoms.ts';
import {
  bomberFlat,
  bomberWorn,
  hoodieFlat,
  hoodieWorn,
  overshirtFlat,
  overshirtWorn,
} from './outer.ts';
import {
  bootsFlat,
  bootsWorn,
  loafersFlat,
  loafersWorn,
  sneakersFlat,
  sneakersWorn,
} from './shoes.ts';
import { campShirtFlat, campShirtWorn, tankFlat, tankWorn, teeFlat, teeWorn } from './tops.ts';

export type GarmentArt = {
  worn: (m: Measurements, fit: string) => Drawing;
  flat: (fit: string) => Drawing;
};

export const GARMENT_ART: Record<GarmentId, GarmentArt> = {
  'crew-neck-tshirt': { worn: teeWorn, flat: teeFlat },
  'camp-collar-shirt': { worn: campShirtWorn, flat: campShirtFlat },
  'tank-top': { worn: tankWorn, flat: tankFlat },
  'zip-up-hoodie': { worn: hoodieWorn, flat: hoodieFlat },
  overshirt: { worn: overshirtWorn, flat: overshirtFlat },
  'bomber-jacket': { worn: bomberWorn, flat: bomberFlat },
  'cargo-pants': { worn: cargoWorn, flat: cargoFlat },
  'straight-jeans': { worn: jeansWorn, flat: jeansFlat },
  chinos: { worn: chinosWorn, flat: chinosFlat },
  'low-top-sneakers': { worn: sneakersWorn, flat: sneakersFlat },
  boots: { worn: bootsWorn, flat: bootsFlat },
  loafers: { worn: loafersWorn, flat: loafersFlat },
  backpack: { worn: backpackWorn, flat: backpackFlat },
  watch: { worn: watchWorn, flat: watchFlat },
  'chain-necklace': { worn: chainWorn, flat: chainFlat },
  sunglasses: { worn: sunglassesWorn, flat: sunglassesFlat },
  cap: { worn: capWorn, flat: capFlat },
};

export type GeneratedFile = { path: string; template: TemplateInput };

const NO_FIT = '';

/** Every template file for one garment. */
export function garmentFiles(g: GarmentDef): GeneratedFile[] {
  const art = GARMENT_ART[g.id as GarmentId];
  const fits = g.fits.length ? g.fits.map((f) => f.id) : [NO_FIT];
  const base = { format: 'lookbook-template@1' as const, id: g.id, kind: g.slot };
  const files: GeneratedFile[] = [];
  for (const fit of fits) {
    const fitArg = fit || 'regular';
    files.push({
      path: `${g.slot}/${g.id}/${fit ? `flat.${fit}` : 'flat'}.json`,
      template: { ...base, build: 'any', presentation: 'any', flat: art.flat(fitArg) },
    });
    if (g.perBody) {
      for (const p of GEN_PRESENTATIONS) {
        for (const b of GEN_BUILDS) {
          files.push({
            path: `${g.slot}/${g.id}/${variantName(g, p, b, fit || undefined)}.json`,
            template: {
              ...base,
              build: b,
              presentation: p,
              worn: art.worn(measurementsFor(p, b), fitArg),
            },
          });
        }
      }
    } else {
      files.push({
        path: `${g.slot}/${g.id}/${variantName(g, 'any', 'any', fit || undefined)}.json`,
        template: {
          ...base,
          build: 'any',
          presentation: 'any',
          worn: art.worn(measurementsFor('person', 'average'), fitArg),
        },
      });
    }
  }
  return files;
}

export const allGarmentFiles = (): GeneratedFile[] => GARMENTS.flatMap((g) => garmentFiles(g));
