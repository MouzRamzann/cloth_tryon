/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 */
import { Skia } from '@shopify/react-native-skia';

import {
  DEFAULT_BODY,
  BUILD_OPTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  shapeForBuild,
} from '../../body';
import { GARMENTS, getGarment } from '../../catalog';
import {
  buildSpec,
  changeFillType,
  DEFAULT_OUTFIT,
  newItem,
  solidFill,
  type Outfit,
} from '../../outfit';
import { canonicalizeSpec, specHash, specToJson } from '../../outfitSpec';
import type { ImageStore } from '../fileStore';
import { MockRenderProvider } from '../MockRenderProvider';
import { RemoteRenderProvider } from '../RemoteRenderProvider';
import { RenderAbortedError, type RenderProgress } from '../RenderProvider';
import { specToFigure, SpecMappingError } from '../specToFigure';

function memoryStore() {
  const files = new Map<string, Uint8Array>();
  const store: ImageStore = {
    async write(rel, bytes) {
      files.set(rel, bytes);
      return `file:///docs/lookbooks/${rel}`;
    },
    existing: (rel) => (files.has(rel) ? `file:///docs/lookbooks/${rel}` : null),
    remove() {},
  };
  return { store, files };
}

function fakeClock() {
  let t = 1000;
  return {
    now: () => t,
    sleep: async (ms: number, signal?: AbortSignal) => {
      if (signal?.aborted) throw new RenderAbortedError();
      t += ms;
    },
  };
}

const sizeOf = (bytes: Uint8Array) => {
  const img = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(bytes))!;
  return [img.width(), img.height()];
};

const outfit: Outfit = {
  ...DEFAULT_OUTFIT,
  outer: { ...newItem(getGarment('overshirt')), fill: changeFillType(solidFill('navy'), 'tartan') },
  watch: { ...newItem(getGarment('watch')), worn: false },
};
const spec = buildSpec(DEFAULT_BODY, outfit, 'street');

describe('MockRenderProvider', () => {
  const fetchSpy = jest.fn();
  beforeAll(() => {
    (globalThis as { fetch?: unknown }).fetch = fetchSpy;
  });

  it('reports progress in order, takes ~2.5 s and writes the images', async () => {
    const { store, files } = memoryStore();
    const provider = new MockRenderProvider({ store, font: () => null, ...fakeClock() });
    const events: RenderProgress[] = [];
    const res = await provider.render(spec, {
      format: 'instagram',
      quality: 'hd',
      onProgress: (p) => events.push(p),
    });

    expect(events.map((e) => e.step)).toEqual(['preparing', 'styling', 'finishing', 'finishing']);
    expect(events.map((e) => e.progress)).toEqual(
      [...events.map((e) => e.progress)].sort((a, b) => a - b),
    );
    expect(events.at(-1)!.progress).toBe(1);
    expect(res.meta.provider).toBe('mock');
    expect(res.meta.ms).toBe(2500);
    expect(res.itemImageUris).toHaveLength(spec.items.length);
    expect(res.imageUri).toMatch(/^file:\/\/\/docs\/lookbooks\/looks\/.+-instagram-hd-\d+\.png$/);

    const lookBytes = files.get(res.imageUri.replace('file:///docs/lookbooks/', ''))!;
    expect(sizeOf(lookBytes)).toEqual([1080, 1350]);
    const itemBytes = files.get(res.itemImageUris[0]!.replace('file:///docs/lookbooks/', ''))!;
    expect(sizeOf(itemBytes)).toEqual([512, 512]);
  }, 30000);

  it('renders previews at half size and reuses cached item images', async () => {
    const { store, files } = memoryStore();
    const provider = new MockRenderProvider({ store, font: () => null, ...fakeClock() });
    const first = await provider.render(spec, { format: 'story', quality: 'preview' });
    expect(first.meta.cached).toEqual([]);
    expect(sizeOf(files.get(first.imageUri.replace('file:///docs/lookbooks/', ''))!)).toEqual([
      540, 960,
    ]);

    const second = await provider.render(spec, { format: 'pinterest', quality: 'preview' });
    expect(second.meta.cached).toHaveLength(spec.items.length);
    expect(second.itemImageUris).toEqual(first.itemImageUris);
  }, 30000);

  it('can be cancelled', async () => {
    const { store } = memoryStore();
    const provider = new MockRenderProvider({ store, font: () => null, ...fakeClock() });
    const ac = new AbortController();
    const p = provider.render(spec, {
      format: 'pinterest',
      quality: 'preview',
      signal: ac.signal,
      onProgress: (e) => e.step === 'styling' && ac.abort(),
    });
    await expect(p).rejects.toBeInstanceOf(RenderAbortedError);
  }, 30000);

  it('rejects invalid specs', async () => {
    const { store } = memoryStore();
    const provider = new MockRenderProvider({ store, font: () => null, ...fakeClock() });
    await expect(
      provider.render({ ...spec, scene: 'moon' as never }, { format: 'story', quality: 'hd' }),
    ).rejects.toThrow();
  });

  it('never touches the network', () => {
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('specToFigure', () => {
  it('round-trips every garment, fit, body option and fill type', () => {
    for (const g of GARMENTS) {
      const fits: (string | undefined)[] = g.fits.length ? g.fits.map((f) => f.id) : [undefined];
      for (const fit of fits) {
        const o: Outfit = {
          [g.slot]: { ...newItem(g), fit, fill: changeFillType(solidFill('rust'), 'gingham') },
        };
        const body = {
          ...DEFAULT_BODY,
          build: BUILD_OPTIONS[2]!.id,
          skinTone: SKIN_TONES[5]!.id,
          hairStyle: HAIR_STYLES[3]!.id,
          hairColor: HAIR_COLORS[4]!.id,
          shape: shapeForBuild(BUILD_OPTIONS[2]!.id),
        };
        const back = specToFigure(buildSpec(body, o, 'cafe'));
        expect(back.body).toEqual(body);
        expect(back.outfit).toEqual(o);
      }
    }
  });

  it('maps athletic to average and rejects unknown labels', () => {
    const s = canonicalizeSpec(spec);
    expect(specToFigure({ ...s, body: { ...s.body, build: 'athletic' } }).body.build).toBe(
      'average',
    );
    expect(() => specToFigure({ ...s, body: { ...s.body, skin_tone: 'green' } })).toThrow(
      SpecMappingError,
    );
    expect(() => specToFigure({ ...s, items: [{ ...s.items[0]!, type: 'tuxedo' }] })).toThrow(
      SpecMappingError,
    );
  });
});

describe('RemoteRenderProvider', () => {
  const ok = {
    imageUri: 'https://x/look.png',
    itemImageUris: ['https://x/a.png'],
    meta: { provider: 'gemini', ms: 900, cached: [] },
  };

  it('POSTs the canonical spec with its hash and returns the response', async () => {
    const fetchImpl = jest.fn(
      async () => ({ ok: true, status: 200, json: async () => ok }) as unknown as Response,
    );
    const p = new RemoteRenderProvider(
      'https://render.test/render-look',
      fetchImpl,
      async () => 'tok',
    );
    const res = await p.render(spec, { format: 'story', quality: 'hd' });
    expect(res).toEqual(ok);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://render.test/render-look');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      spec: JSON.parse(specToJson(spec)),
      spec_hash: specHash(spec),
      format: 'story',
      quality: 'hd',
    });
  });

  it('fails clearly without a URL, on HTTP errors and on bad responses', async () => {
    await expect(
      new RemoteRenderProvider('').render(spec, { format: 'story', quality: 'hd' }),
    ).rejects.toThrow(/EXPO_PUBLIC_RENDER_URL/);
    const bad = (r: object) => new RemoteRenderProvider('https://x', async () => r as Response);
    await expect(
      bad({ ok: false, status: 500 }).render(spec, { format: 'story', quality: 'hd' }),
    ).rejects.toThrow(/500/);
    await expect(
      bad({ ok: true, status: 200, json: async () => ({ nope: 1 }) }).render(spec, {
        format: 'story',
        quality: 'hd',
      }),
    ).rejects.toThrow();
  });
});
