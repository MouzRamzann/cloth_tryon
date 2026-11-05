/**
 * Small 2D helpers for generating v0 template art in code.
 * Pure functions, no React Native imports: runs in Node (scripts/generate-templates.mjs) and Jest.
 */

/** A point. A third element `true` marks a sharp corner (no smoothing through it). */
export type Pt = readonly [number, number] | readonly [number, number, true];

const r = (n: number) => Math.round(n * 10) / 10;
const f = (n: number) => String(r(n));

export function pt(x: number, y: number, corner = false): Pt {
  return corner ? [x, y, true] : [x, y];
}

/** Mirror points across the vertical line x = cx. */
export function mirrorX(points: readonly Pt[], cx = 200): Pt[] {
  return points.map((p) => (p[2] ? [2 * cx - p[0], p[1], true] : [2 * cx - p[0], p[1]]));
}

/**
 * Smooth path through points (Catmull-Rom converted to cubic Béziers).
 * `tension` 1 = standard Catmull-Rom, 0 = straight lines.
 */
export function smoothPath(points: readonly Pt[], closed = true, tension = 1): string {
  const n = points.length;
  if (n < 2) throw new Error('smoothPath needs at least 2 points');
  const at = (i: number): Pt => {
    if (closed) return points[((i % n) + n) % n]!;
    return points[Math.max(0, Math.min(n - 1, i))]!;
  };
  const k = tension / 6;
  let d = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1 = p1[2] ? p1 : ([p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k] as const);
    const c2 = p2[2] ? p2 : ([p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k] as const);
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** Straight polyline / polygon. */
export function polyPath(points: readonly Pt[], closed = true): string {
  const body = points.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('');
  return closed ? `${body}Z` : body;
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return (
    `M${f(cx - rx)} ${f(cy)}` +
    `A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}` +
    `A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`
  );
}

export function circlePath(cx: number, cy: number, radius: number): string {
  return ellipsePath(cx, cy, radius, radius);
}

/** Rounded rectangle. */
export function roundRectPath(x: number, y: number, w: number, h: number, rad: number): string {
  const q = Math.min(rad, w / 2, h / 2);
  return (
    `M${f(x + q)} ${f(y)}H${f(x + w - q)}Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + q)}` +
    `V${f(y + h - q)}Q${f(x + w)} ${f(y + h)} ${f(x + w - q)} ${f(y + h)}` +
    `H${f(x + q)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - q)}` +
    `V${f(y + q)}Q${f(x)} ${f(y)} ${f(x + q)} ${f(y)}Z`
  );
}

/** Linear interpolation. */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Point on the polyline through `pts` at parameter t in [0, 1] (by index, not arc length). */
export function along(pts: readonly Pt[], t: number): [number, number] {
  const x = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(x));
  const u = x - i;
  const a = pts[i]!;
  const b = pts[i + 1]!;
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
}

/**
 * Closed band between two polylines (e.g. a shadow strip along an edge): goes down `a`, back up `b`.
 */
export function bandPath(a: readonly Pt[], b: readonly Pt[]): string {
  return smoothPath([...a, ...[...b].reverse()], true);
}

/** Points around an ellipse arc with alternating radius, for wavy/curly edges. */
export function bumpyArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fromDeg: number,
  toDeg: number,
  count: number,
  bump: number,
): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= count; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / count) * Math.PI) / 180;
    const k = i % 2 === 0 ? 1 : 1 - bump;
    out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return out;
}
