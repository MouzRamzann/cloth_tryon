/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 */
import { DEFAULT_BODY } from '../body';
import {
  FIGURE,
  bodyPiece,
  figurePieces,
  figurePlacement,
  fromFigure,
  garmentFillFor,
  hairPiece,
  hitTestSlot,
  toFigure,
} from '../figure';
import { DEFAULT_OUTFIT, newItem, solidFill, changeFillType } from '../outfit';
import { getGarment } from '../catalog';

describe('figurePlacement', () => {
  it.each([
    [320, 400],
    [360, 700],
    [800, 500],
  ])('keeps the tallest figure on a %ix%i canvas, centred', (w, h) => {
    const p = figurePlacement(w, h, 1.06);
    const [, top] = fromFigure(p, FIGURE.centerX, FIGURE.top);
    const [cx, sole] = fromFigure(p, FIGURE.centerX, FIGURE.sole);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(sole).toBeLessThanOrEqual(h);
    expect(cx).toBeCloseTo(w / 2, 6);
  });

  it('keeps feet in place across heights', () => {
    const sole = (s: number) => fromFigure(figurePlacement(360, 600, s), 200, 968)[1];
    expect(sole(0.93)).toBeCloseTo(sole(1.06), 6);
  });

  it('toFigure inverts fromFigure', () => {
    const p = figurePlacement(360, 640, 1.06);
    const [x, y] = fromFigure(p, 123, 456);
    const [fx, fy] = toFigure(p, x, y);
    expect(fx).toBeCloseTo(123, 6);
    expect(fy).toBeCloseTo(456, 6);
  });
});

describe('pieces', () => {
  it('paints the body with the skin tone and the hair with the hair colour', () => {
    expect(bodyPiece(DEFAULT_BODY).fillFor('skin').color).toBe('#C99470');
    expect(hairPiece(DEFAULT_BODY).fillFor('hair').color).toBe('#3A2619');
  });

  it('orders body, garments by draw order, hair, then cap and glasses', () => {
    const outfit = {
      ...DEFAULT_OUTFIT,
      outer: newItem(getGarment('zip-up-hoodie')),
      cap: newItem(getGarment('cap')),
      glasses: newItem(getGarment('sunglasses')),
    };
    expect(figurePieces(DEFAULT_BODY, outfit).map((p) => p.key)).toEqual([
      'body',
      'shoes',
      'bottom',
      'top',
      'outer',
      'hair',
      'cap',
      'glasses',
    ]);
  });

  it('skips flat-lay-only items', () => {
    const outfit = { ...DEFAULT_OUTFIT, watch: { ...newItem(getGarment('watch')), worn: false } };
    expect(figurePieces(DEFAULT_BODY, outfit).map((p) => p.key)).not.toContain('watch');
  });
});

describe('hitTestSlot', () => {
  const pieces = figurePieces(DEFAULT_BODY, {
    ...DEFAULT_OUTFIT,
    outer: newItem(getGarment('overshirt')),
  });

  it('finds the topmost garment under a point', () => {
    expect(hitTestSlot(pieces, 120, 420)).toBe('outer'); // overshirt panel
    expect(hitTestSlot(pieces, 200, 330)).toBe('top'); // open front shows the tee
    expect(hitTestSlot(pieces, 230, 700)).toBe('bottom');
    expect(hitTestSlot(pieces, 236, 962)).toBe('shoes');
  });

  it('ignores bare skin, hair and empty space', () => {
    expect(hitTestSlot(pieces, 200, 95)).toBeNull(); // face
    expect(hitTestSlot(pieces, 20, 500)).toBeNull();
  });
});

describe('garmentFillFor', () => {
  const tee = getGarment('crew-neck-tshirt');

  it('uses one colour for solid fills', () => {
    const f = garmentFillFor(tee, solidFill('navy'));
    expect(f('body')).toEqual({ color: '#1E3A5F' });
    expect(f('collar')).toEqual({ color: '#1E3A5F' });
  });

  it('paints accent regions with colour[1] for two-tone', () => {
    const f = garmentFillFor(tee, changeFillType(solidFill('navy'), 'two_tone'));
    expect(f('body').color).toBe('#1E3A5F');
    expect(f('collar').color).toBe('#F2EEE4');
  });

  it('uses a shader for patterns and for two-tone items without accent regions', () => {
    expect(
      garmentFillFor(tee, changeFillType(solidFill('navy'), 'dots'))('body').shader,
    ).toBeDefined();
    const watch = getGarment('watch');
    expect(
      garmentFillFor(watch, changeFillType(solidFill('navy'), 'two_tone'))('strap').shader,
    ).toBeDefined();
  });
});
