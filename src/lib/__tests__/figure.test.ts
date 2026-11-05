/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 */
import { bodyPieces, FIGURE, figureTransform } from '../figure';
import { DEFAULT_BODY } from '../body';
import { applyToPoint, multiply, type Matrix3, IDENTITY } from '../templates/svgTransform';

/** Folds the Skia transform list into a 2D matrix (translate/scale only). */
function toMatrix(list: ReturnType<typeof figureTransform>): Matrix3 {
  return list.reduce<Matrix3>((m, t) => {
    const [[k, v]] = Object.entries(t) as [[string, number]];
    const op: Matrix3 =
      k === 'translateX'
        ? [1, 0, v, 0, 1, 0, 0, 0, 1]
        : k === 'translateY'
          ? [1, 0, 0, 0, 1, v, 0, 0, 1]
          : k === 'scale'
            ? [v, 0, 0, 0, v, 0, 0, 0, 1]
            : k === 'scaleX'
              ? [v, 0, 0, 0, 1, 0, 0, 0, 1]
              : [1, 0, 0, 0, v, 0, 0, 0, 1];
    return multiply(m, op);
  }, IDENTITY);
}

describe('figureTransform', () => {
  it.each([
    [320, 400],
    [360, 700],
    [800, 500],
  ])('keeps the tallest figure on a %ix%i canvas, centred', (w, h) => {
    const m = toMatrix(figureTransform(w, h, 1.06));
    const [, top] = applyToPoint(m, FIGURE.centerX, FIGURE.top);
    const [cx, sole] = applyToPoint(m, FIGURE.centerX, FIGURE.sole);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(sole).toBeLessThanOrEqual(h);
    expect(cx).toBeCloseTo(w / 2, 6);
  });

  it('keeps feet in place across heights', () => {
    const sole = (s: number) => applyToPoint(toMatrix(figureTransform(360, 600, s)), 200, 968)[1];
    expect(sole(0.93)).toBeCloseTo(sole(1.06), 6);
  });
});

describe('bodyPieces', () => {
  it('paints the body with the skin tone and the hair with the hair colour', () => {
    const { base, overlay } = bodyPieces(DEFAULT_BODY);
    expect(base[0]!.fillFor('skin').color).toBe('#C99470');
    expect(overlay[0]!.fillFor('hair').color).toBe('#3A2619');
  });
});
