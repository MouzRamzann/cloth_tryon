import type { Fill } from '../outfitSpec';
import {
  colorAt,
  hexToRgb,
  luminance,
  mix,
  REPEATS,
  rgbToHex,
  stepFor,
  tileFor,
  tileKey,
  TILE_SIZE,
} from '../patterns';

const NAVY = '#1E3A5F';
const OFF = '#F2EEE4';
const RED = '#B3262E';
const BLACK = '#111111';

const two = (type: Fill['type'], extra: Partial<Fill> = {}): Fill => ({
  type,
  colors: [
    ['navy', NAVY],
    ['off-white', OFF],
  ],
  ...extra,
});

describe('colour math', () => {
  it('round-trips hex', () => {
    expect(rgbToHex(hexToRgb('#1e3a5f'))).toBe(NAVY);
    expect(() => hexToRgb('navy')).toThrow();
  });

  it('mixes linearly and rounds', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix(NAVY, OFF, 0)).toBe(NAVY);
    expect(mix(NAVY, OFF, 1)).toBe(OFF);
    expect(mix(NAVY, OFF, 0.5)).toBe('#8894A2'); // (30+242)/2, (58+238)/2, (95+228)/2
  });

  it('computes luminance', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1);
    expect(luminance('#000000')).toBeCloseTo(0);
    expect(luminance(OFF)).toBeGreaterThan(luminance(NAVY));
  });
});

describe('repeats and step', () => {
  it('uses 12 / 8 / 5 repeats per 768 px tile', () => {
    expect(TILE_SIZE).toBe(768);
    expect(REPEATS).toEqual({ small: 12, medium: 8, large: 5 });
    expect(stepFor('small')).toBe(64);
    expect(stepFor('medium')).toBe(96);
    expect(stepFor('large')).toBeCloseTo(153.6);
  });
});

describe('stripes', () => {
  it('draws colour[1] bands of step × ratio every step (default ratio 0.4)', () => {
    const t = tileFor(two('stripes', { direction: 'vertical', scale: 'medium' }));
    expect(t.background).toBe(NAVY);
    // step 96, band 38.4 wide at x = 0, 96, 192…
    expect(colorAt(t, 10, 300)).toBe(OFF);
    expect(colorAt(t, 38, 300)).toBe(OFF);
    expect(colorAt(t, 39, 300)).toBe(NAVY);
    expect(colorAt(t, 96 + 5, 0)).toBe(OFF);
    expect(colorAt(t, 96 + 60, 0)).toBe(NAVY);
    expect(t.ops).toHaveLength(8);
  });

  it('honours stripe_ratio and horizontal direction', () => {
    const t = tileFor(
      two('stripes', { direction: 'horizontal', scale: 'small', stripe_ratio: 0.25 }),
    );
    // step 64, band 16 tall
    expect(colorAt(t, 500, 15)).toBe(OFF);
    expect(colorAt(t, 500, 17)).toBe(NAVY);
    expect(colorAt(t, 500, 64 + 1)).toBe(OFF);
    expect(t.ops).toHaveLength(12);
  });
});

describe('gingham', () => {
  const t = tileFor({
    type: 'gingham',
    colors: [
      ['black', BLACK],
      ['off-white', OFF],
    ],
    scale: 'medium',
  });
  const cell = (r: number, c: number) => colorAt(t, c * 96 + 48, r * 96 + 48);

  it('is dark where row and column are both even', () => {
    expect(cell(0, 0)).toBe(BLACK);
    expect(cell(2, 4)).toBe(BLACK);
  });

  it('is a 50/50 blend where exactly one is even', () => {
    const half = mix(BLACK, OFF, 0.5);
    expect(cell(0, 1)).toBe(half);
    expect(cell(3, 2)).toBe(half);
  });

  it('is light where neither is even', () => {
    expect(cell(1, 1)).toBe(OFF);
    expect(cell(7, 5)).toBe(OFF);
  });
});

describe('tartan', () => {
  const base = NAVY;
  const band = '#2F4A36';
  const line = RED;
  const t = tileFor({
    type: 'tartan',
    colors: [
      ['navy', base],
      ['forest green', band],
      ['red', line],
    ],
    scale: 'medium',
  });
  // step 96: bands 33.6–62.4, line at 11.52 with width max(2, 3.84) = 3.84

  it('keeps the base outside bands and lines', () => {
    expect(colorAt(t, 25, 25)).toBe(base);
  });

  it('blends bands at 0.6 over the base, and twice where they cross', () => {
    const once = mix(base, band, 0.6);
    expect(colorAt(t, 48, 25)).toBe(once); // vertical band only
    expect(colorAt(t, 25, 48)).toBe(once); // horizontal band only
    expect(colorAt(t, 48, 48)).toBe(mix(once, band, 0.6));
  });

  it('draws thin line stripes at 0.12 of each step, both directions', () => {
    expect(colorAt(t, 13, 80)).toBe(line);
    expect(colorAt(t, 80, 96 + 13)).toBe(line);
    expect(colorAt(t, 16, 80)).toBe(base);
  });

  it('uses a minimum line width of 2 px', () => {
    const small = tileFor({
      type: 'tartan',
      colors: [
        ['navy', base],
        ['forest green', band],
        ['red', line],
      ],
      scale: 'small',
    });
    const lineOp = small.ops.at(-1)!;
    expect(lineOp.kind === 'rect' && lineOp.w).toBeCloseTo(Math.max(2, 0.04 * 64));
  });
});

describe('dots', () => {
  const t = tileFor(two('dots', { scale: 'large' }));
  const step = 768 / 5;

  it('centres a dot of radius 0.18 × step in each cell', () => {
    expect(colorAt(t, step / 2, step / 2)).toBe(OFF);
    expect(colorAt(t, step / 2 + 0.17 * step, step / 2)).toBe(OFF);
    expect(colorAt(t, step / 2 + 0.19 * step, step / 2)).toBe(NAVY);
    expect(colorAt(t, 2, 2)).toBe(NAVY);
    expect(t.ops).toHaveLength(25);
  });
});

describe('tileKey', () => {
  it('ignores fields that do not change pixels and includes ones that do', () => {
    expect(tileKey(two('dots'))).toBe(tileKey(two('dots', { scale: 'medium' })));
    expect(tileKey(two('dots'))).not.toBe(tileKey(two('dots', { scale: 'small' })));
    expect(tileKey(two('stripes'))).not.toBe(tileKey(two('stripes', { stripe_ratio: 0.3 })));
  });
});
