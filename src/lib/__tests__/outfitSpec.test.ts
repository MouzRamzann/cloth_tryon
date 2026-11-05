import {
  canonicalizeSpec,
  type OutfitSpec,
  parseSpec,
  safeParseSpec,
  specHash,
  specToJson,
} from '../outfitSpec';
import { SAMPLE_SPEC } from '../sampleSpec';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe('outfitSpecSchema', () => {
  it('accepts the sample spec', () => {
    expect(() => parseSpec(SAMPLE_SPEC)).not.toThrow();
  });

  it('accepts the exact example shape from the backend contract', () => {
    const contractExample = {
      body: {
        presentation: 'person',
        build: 'athletic',
        height: 'tall',
        skin_tone: 'light brown',
        hair: 'thick wavy black hair, medium length',
      },
      items: [
        {
          slot: 'earbuds_case',
          type: 'earbuds case',
          worn: false,
          fill: {
            type: 'two_tone',
            colors: [
              ['navy', '#1E3A5F'],
              ['off-white', '#F2EEE4'],
            ],
          },
        },
        {
          slot: 'top',
          type: 'zip-up hoodie',
          fit: 'oversized',
          details: 'kangaroo pocket',
          worn: true,
          fill: { type: 'solid', color: ['black', '#111111'] },
        },
      ],
      scene: 'studio',
    };
    expect(safeParseSpec(contractExample).success).toBe(true);
  });

  it.each([
    ['unknown top-level field', (s: any) => (s.extra = 1)],
    ['renamed body field', (s: any) => ((s.body.skinTone = 'x'), delete s.body.skin_tone)],
    ['unknown slot', (s: any) => (s.items[0].slot = 'scarf')],
    ['unknown scene', (s: any) => (s.scene = 'beach')],
    ['bad height label', (s: any) => (s.body.height = 'average')],
    ['bad hex', (s: any) => (s.items[0].fill.color = ['black', '111111'])],
    ['solid without color', (s: any) => delete s.items[0].fill.color],
    ['solid with colors', (s: any) => (s.items[0].fill.colors = [['black', '#111111']])],
    ['stripes with color', (s: any) => (s.items[1].fill.color = ['black', '#111111'])],
    ['stripes with 1 colour', (s: any) => s.items[1].fill.colors.pop()],
    ['stripe_ratio out of range', (s: any) => (s.items[1].fill.stripe_ratio = 1.2)],
    ['scale on solid', (s: any) => (s.items[0].fill.scale = 'small')],
    ['duplicate slot', (s: any) => s.items.push(clone(s.items[0]))],
    ['missing worn', (s: any) => delete s.items[0].worn],
  ])('rejects %s', (_label, mutate) => {
    const s = clone(SAMPLE_SPEC);
    mutate(s);
    expect(safeParseSpec(s).success).toBe(false);
  });

  it('requires 3 colours for tartan', () => {
    const s = clone(SAMPLE_SPEC);
    s.items[0]!.fill = {
      type: 'tartan',
      colors: [
        ['navy', '#1E3A5F'],
        ['forest green', '#2F4A36'],
      ],
    };
    expect(safeParseSpec(s).success).toBe(false);
    s.items[0]!.fill.colors!.push(['red', '#B3262E']);
    expect(safeParseSpec(s).success).toBe(true);
  });
});

describe('canonicalizeSpec', () => {
  it('fills pattern defaults and upper-cases hex', () => {
    const s = clone(SAMPLE_SPEC);
    s.items[1]!.fill = {
      type: 'stripes',
      colors: [
        ['navy', '#1e3a5f'],
        ['off-white', '#f2eee4'],
      ],
    };
    const fill = canonicalizeSpec(s).items.find((i) => i.slot === 'top')!.fill;
    expect(fill).toEqual({
      type: 'stripes',
      colors: [
        ['navy', '#1E3A5F'],
        ['off-white', '#F2EEE4'],
      ],
      direction: 'vertical',
      scale: 'medium',
      stripe_ratio: 0.4,
    });
  });

  it('orders items by slot', () => {
    const s = clone(SAMPLE_SPEC);
    s.items.reverse();
    expect(canonicalizeSpec(s).items.map((i) => i.slot)).toEqual([
      'outer',
      'top',
      'bottom',
      'shoes',
      'watch',
    ]);
  });
});

describe('specToJson', () => {
  it('round-trips through JSON.parse to a valid spec with the contract field names', () => {
    const parsed = JSON.parse(specToJson(SAMPLE_SPEC)) as OutfitSpec;
    expect(parseSpec(parsed)).toEqual(canonicalizeSpec(SAMPLE_SPEC));
    expect(Object.keys(parsed).sort()).toEqual(['body', 'items', 'scene']);
    expect(Object.keys(parsed.body).sort()).toEqual([
      'build',
      'hair',
      'height',
      'presentation',
      'skin_tone',
    ]);
    expect(parsed.items[1]!.fill.colors![0]).toEqual(['navy', '#1E3A5F']);
  });

  it('is independent of key order', () => {
    const reordered = {
      scene: SAMPLE_SPEC.scene,
      items: SAMPLE_SPEC.items.map((i) => Object.fromEntries(Object.entries(i).reverse())),
      body: { ...SAMPLE_SPEC.body },
    } as OutfitSpec;
    expect(specToJson(reordered)).toBe(specToJson(SAMPLE_SPEC));
  });

  it('throws on an invalid spec', () => {
    const s = clone(SAMPLE_SPEC);
    (s as any).scene = 'moon';
    expect(() => specToJson(s)).toThrow();
  });
});

describe('specHash', () => {
  it('is a 64-char hex digest', () => {
    expect(specHash(SAMPLE_SPEC)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is stable across item order, key order, hex case and explicit defaults', () => {
    const a = clone(SAMPLE_SPEC);
    const b = clone(SAMPLE_SPEC);
    b.items.reverse();
    b.items.find((i) => i.slot === 'outer')!.fill.color = ['black', '#111111'.toLowerCase()];
    expect(specHash(b)).toBe(specHash(a));

    const c = clone(SAMPLE_SPEC);
    c.items[1]!.fill = { type: 'dots', colors: c.items[1]!.fill.colors! };
    const d = clone(c);
    d.items[1]!.fill.scale = 'medium';
    expect(specHash(c)).toBe(specHash(d));
  });

  it('changes when anything visible changes', () => {
    const base = specHash(SAMPLE_SPEC);
    const changes: ((s: OutfitSpec) => void)[] = [
      (s) => (s.scene = 'cafe'),
      (s) => (s.body.build = 'slim'),
      (s) => (s.items[0]!.fill.color = ['navy', '#1E3A5F']),
      (s) => (s.items[1]!.fill.scale = 'large'),
      (s) => (s.items[4]!.worn = true),
      (s) => (s.items[0]!.fit = 'regular'),
    ];
    for (const change of changes) {
      const s = clone(SAMPLE_SPEC);
      change(s);
      expect(specHash(s)).not.toBe(base);
    }
  });
});
