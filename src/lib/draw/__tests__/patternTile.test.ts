/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 *
 * Renders real tiles with Skia (CanvasKit) and checks pixels against the backend swatch rules.
 */
import { AlphaType, ColorType } from '@shopify/react-native-skia';

import type { Fill } from '../../outfitSpec';
import { colorAt, hexToRgb, tileFor } from '../../patterns';
import { renderTile, tileCacheSize, tileImage } from '../patternTile';

const PX = 768; // full backend resolution so cell centres map 1:1

function pixel(fill: Fill, x: number, y: number): [number, number, number] {
  const img = renderTile(tileFor(fill), PX);
  const data = img.readPixels(x, y, {
    width: 1,
    height: 1,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  }) as Uint8Array;
  return [data[0]!, data[1]!, data[2]!];
}

const near = (a: readonly number[], b: readonly number[]) =>
  a.every((v, i) => Math.abs(v - b[i]!) <= 2);

const cases: [string, Fill, [number, number][]][] = [
  [
    'stripes',
    {
      type: 'stripes',
      colors: [
        ['navy', '#1E3A5F'],
        ['off-white', '#F2EEE4'],
      ],
      direction: 'horizontal',
      scale: 'small',
    },
    [
      [100, 10],
      [100, 40],
      [400, 64 + 12],
    ],
  ],
  [
    'gingham',
    {
      type: 'gingham',
      colors: [
        ['black', '#111111'],
        ['off-white', '#F2EEE4'],
      ],
      scale: 'medium',
    },
    [
      [48, 48],
      [144, 48],
      [144, 144],
    ],
  ],
  [
    'tartan',
    {
      type: 'tartan',
      colors: [
        ['navy', '#1E3A5F'],
        ['forest green', '#2F4A36'],
        ['red', '#B3262E'],
      ],
      scale: 'medium',
    },
    [
      [25, 25],
      [48, 25],
      [48, 48],
      [13, 80],
    ],
  ],
  [
    'dots',
    {
      type: 'dots',
      colors: [
        ['sage', '#9CAF94'],
        ['white', '#FAFAF7'],
      ],
      scale: 'large',
    },
    [
      [77, 77],
      [5, 5],
    ],
  ],
];

describe('renderTile', () => {
  it.each(cases)('%s pixels match the reference model', (_name, fill, points) => {
    const tile = tileFor(fill);
    for (const [x, y] of points) {
      expect(near(pixel(fill, x, y), hexToRgb(colorAt(tile, x + 0.5, y + 0.5)))).toBe(true);
    }
  });
});

describe('tileImage cache', () => {
  it('reuses images for identical fills and bounds the cache', () => {
    const fill: Fill = {
      type: 'dots',
      colors: [
        ['navy', '#1E3A5F'],
        ['red', '#B3262E'],
      ],
    };
    expect(tileImage(fill)).toBe(tileImage({ ...fill, scale: 'medium' }));
    expect(tileCacheSize()).toBeLessThanOrEqual(48);
  });
});
