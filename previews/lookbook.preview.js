/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 *
 * Renders composed lookbooks (all three formats) through the real MockRenderProvider with an
 * in-memory image store, then writes them as PNGs. Run with `npm run templates:preview`.
 */
/* global test */
import { writeFileSync } from 'fs';
import { join } from 'path';

import { DEFAULT_BODY } from '@/lib/body';
import { buildSpec } from '@/lib/outfit';
import { MockRenderProvider } from '@/lib/render/MockRenderProvider';
import { PREVIEW_OUTFITS } from './outfits';

const OUT = process.env.PREVIEW_DIR || process.cwd();

function memoryStore() {
  const files = new Map();
  return {
    files,
    async write(rel, bytes) {
      files.set(rel, bytes);
      return `memory://${rel}`;
    },
    existing: (rel) => (files.has(rel) ? `memory://${rel}` : null),
    remove() {},
  };
}

test('lookbooks', async () => {
  const store = memoryStore();
  let t = 0;
  const provider = new MockRenderProvider({
    store,
    font: () => null,
    now: () => (t += 10),
    sleep: async () => {},
  });
  const cases = [
    [
      PREVIEW_OUTFITS[0],
      'studio',
      'pinterest',
      { presentation: 'woman', skinTone: 'light-brown', hairStyle: 'long' },
    ],
    [
      PREVIEW_OUTFITS[1],
      'street',
      'instagram',
      { presentation: 'man', build: 'broad', skinTone: 'brown', hairStyle: 'crop' },
    ],
    [
      PREVIEW_OUTFITS[2],
      'cafe',
      'story',
      { presentation: 'person', build: 'curvy', skinTone: 'fair', hairStyle: 'curly' },
    ],
    [
      PREVIEW_OUTFITS[1],
      'beige_mirror',
      'pinterest',
      { presentation: 'woman', build: 'slim', skinTone: 'deep-brown', hairStyle: 'wavy' },
    ],
  ];
  let i = 0;
  for (const [outfit, scene, format, body] of cases) {
    const spec = buildSpec({ ...DEFAULT_BODY, ...body }, outfit, scene);
    const res = await provider.render(spec, { format, quality: 'hd' });
    const rel = res.imageUri.replace('memory://', '');
    writeFileSync(join(OUT, `lookbook-${++i}-${format}-${scene}.png`), store.files.get(rel));
  }
  console.log(`wrote ${i} lookbooks to ${OUT}`);
}, 60000);
