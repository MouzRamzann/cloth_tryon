import { applyToPoint, IDENTITY, parseSvgTransform } from '../svgTransform';

const close = (a: [number, number], b: [number, number]) => {
  expect(a[0]).toBeCloseTo(b[0], 6);
  expect(a[1]).toBeCloseTo(b[1], 6);
};

describe('parseSvgTransform', () => {
  it('returns identity for an empty string', () => {
    expect(parseSvgTransform('')).toEqual(IDENTITY);
  });

  it('handles translate, scale and matrix', () => {
    close(applyToPoint(parseSvgTransform('translate(10 20)'), 1, 1), [11, 21]);
    close(applyToPoint(parseSvgTransform('translate(5)'), 1, 1), [6, 1]);
    close(applyToPoint(parseSvgTransform('scale(2,3)'), 1, 1), [2, 3]);
    close(applyToPoint(parseSvgTransform('scale(-1 1)'), 4, 1), [-4, 1]);
    close(applyToPoint(parseSvgTransform('matrix(1 0 0 1 7 8)'), 0, 0), [7, 8]);
  });

  it('handles rotate about the origin and about a point', () => {
    close(applyToPoint(parseSvgTransform('rotate(90)'), 1, 0), [0, 1]);
    close(applyToPoint(parseSvgTransform('rotate(180 10 10)'), 0, 10), [20, 10]);
  });

  it('composes left to right like SVG (mirror around x=200)', () => {
    const m = parseSvgTransform('translate(400 0) scale(-1 1)');
    close(applyToPoint(m, 150, 5), [250, 5]);
  });

  it('rejects unsupported or malformed input', () => {
    expect(() => parseSvgTransform('perspective(3)')).toThrow();
    expect(() => parseSvgTransform('translate(a b)')).toThrow();
    expect(() => parseSvgTransform('translate(1 2) junk')).toThrow();
  });
});
