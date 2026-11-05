/**
 * Parses an SVG `transform` attribute into a 3×3 row-major matrix
 * `[a, c, e, b, d, f, 0, 0, 1]` (the layout Skia.Matrix expects).
 * Supports matrix, translate, scale, rotate (with optional centre), skewX, skewY.
 */
export type Matrix3 = [number, number, number, number, number, number, number, number, number];

export const IDENTITY: Matrix3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function multiply(m: Matrix3, n: Matrix3): Matrix3 {
  const out = new Array(9).fill(0) as Matrix3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let k = 0; k < 3; k++) sum += m[r * 3 + k]! * n[k * 3 + c]!;
      out[r * 3 + c] = sum;
    }
  }
  return out;
}

const affine = (a: number, b: number, c: number, d: number, e: number, f: number): Matrix3 => [
  a,
  c,
  e,
  b,
  d,
  f,
  0,
  0,
  1,
];

const rad = (deg: number) => (deg * Math.PI) / 180;

function op(name: string, args: number[]): Matrix3 {
  const [p = 0, q, r] = args;
  switch (name) {
    case 'matrix':
      if (args.length !== 6) throw new Error('matrix() needs 6 values');
      return affine(...(args as [number, number, number, number, number, number]));
    case 'translate':
      return affine(1, 0, 0, 1, p, q ?? 0);
    case 'scale':
      return affine(p, 0, 0, q ?? p, 0, 0);
    case 'rotate': {
      const cos = Math.cos(rad(p));
      const sin = Math.sin(rad(p));
      const rot = affine(cos, sin, -sin, cos, 0, 0);
      if (q === undefined) return rot;
      const cy = r ?? 0;
      return multiply(multiply(affine(1, 0, 0, 1, q, cy), rot), affine(1, 0, 0, 1, -q, -cy));
    }
    case 'skewX':
      return affine(1, 0, Math.tan(rad(p)), 1, 0, 0);
    case 'skewY':
      return affine(1, Math.tan(rad(p)), 0, 1, 0, 0);
    default:
      throw new Error(`Unsupported SVG transform: ${name}`);
  }
}

export function parseSvgTransform(input: string): Matrix3 {
  let result = IDENTITY;
  const re = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  let consumed = '';
  while ((match = re.exec(input))) {
    const args = match[2]!
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (args.some(Number.isNaN)) throw new Error(`Bad transform arguments: ${match[0]}`);
    result = multiply(result, op(match[1]!, args));
    consumed += match[0];
  }
  if (input.replace(/[\s,]/g, '') !== consumed.replace(/[\s,]/g, '')) {
    throw new Error(`Could not parse transform: ${input}`);
  }
  return result;
}

export function applyToPoint(m: Matrix3, x: number, y: number): [number, number] {
  return [m[0] * x + m[1] * y + m[2], m[3] * x + m[4] * y + m[5]];
}
