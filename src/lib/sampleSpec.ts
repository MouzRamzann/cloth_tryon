import { colorPair } from './palette';
import type { OutfitSpec } from './outfitSpec';

/** A valid example spec, used by tests and the placeholder home screen. No brands. */
export const SAMPLE_SPEC: OutfitSpec = {
  body: {
    presentation: 'man',
    build: 'average',
    height: 'average height',
    skin_tone: 'light brown',
    hair: 'thick wavy black hair, medium length',
  },
  items: [
    {
      slot: 'outer',
      type: 'zip-up hoodie',
      fit: 'oversized',
      worn: true,
      fill: { type: 'solid', color: colorPair('black') },
    },
    {
      slot: 'top',
      type: 'crew-neck t-shirt',
      fit: 'regular',
      worn: true,
      fill: {
        type: 'stripes',
        colors: [colorPair('navy'), colorPair('off-white')],
        direction: 'horizontal',
        scale: 'medium',
        stripe_ratio: 0.35,
      },
    },
    {
      slot: 'bottom',
      type: 'cargo pants',
      fit: 'relaxed',
      worn: true,
      fill: { type: 'solid', color: colorPair('olive') },
    },
    {
      slot: 'shoes',
      type: 'low-top sneakers',
      worn: true,
      fill: { type: 'solid', color: colorPair('white') },
    },
    {
      slot: 'watch',
      type: 'watch',
      worn: false,
      fill: { type: 'solid', color: colorPair('charcoal') },
    },
  ],
  scene: 'beige_mirror',
};
