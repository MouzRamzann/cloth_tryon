/**
 * Shared helpers for garment generators: body measurements at any height, shading/line-art
 * factories and drawing assembly. Everything is in the 400×1000 figure viewBox.
 */
import type { TemplateInput } from '../format.ts';
import { torsoRight } from './bodyShape.ts';
import { ellipsePath, lerp, mirrorX, pt, smoothPath, type Pt } from './geometry.ts';
import { CX, Y, armAxis, legAxis, type Measurements } from './measurements.ts';

export type Drawing = NonNullable<TemplateInput['worn']>;
export type Region = Drawing['regions'][number];
export type Shade = NonNullable<Drawing['shading']>[number];
export type Line = NonNullable<Drawing['lineArt']>[number];

export const FIGURE_VB: [number, number, number, number] = [0, 0, 400, 1000];
export const INK = '#2A2420';
export const STITCH: [number, number] = [4, 3];

// ---------------------------------------------------------------------------
// Body at a given y
// ---------------------------------------------------------------------------

function interp(points: readonly Pt[], y: number): number {
  const first = points[0]!;
  const last = points.at(-1)!;
  if (y <= first[1]) return first[0];
  if (y >= last[1]) return last[0];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    if (y >= a[1] && y <= b[1]) return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1] || 1));
  }
  return last[0];
}

/** Half-width of the torso at y (shoulder → hip; clamped outside that range). */
export function torsoHalf(m: Measurements, y: number): number {
  return interp(torsoRight(m).slice(4), y) - CX;
}

/** Right arm axis x and half-width at y (shoulder → wrist). */
export function armAt(m: Measurements, y: number): { cx: number; hw: number } {
  const a = armAxis(m);
  if (y <= Y.elbow) {
    const t = Math.max(0, (y - Y.shoulder) / (Y.elbow - Y.shoulder));
    return { cx: lerp(a.shoulder, a.elbow, t), hw: lerp(m.upperArm, m.elbow, t) };
  }
  const t = Math.min(1, (y - Y.elbow) / (Y.wrist - Y.elbow));
  return { cx: lerp(a.elbow, a.wrist, t), hw: lerp(m.elbow * 1.05, m.wrist, t) };
}

/** Right leg axis x and half-width at y (crotch → ankle). */
export function legAt(m: Measurements, y: number): { cx: number; hw: number } {
  const a = legAxis(m);
  const stops: [number, number, number][] = [
    [Y.crotch, a.top, m.thigh * 1.05],
    [Y.thigh, a.top, m.thigh],
    [Y.knee, a.knee, m.knee],
    [Y.calf, lerp(a.knee, a.ankle, 0.35), m.calf * 0.9],
    [Y.ankle, a.ankle, m.ankle],
  ];
  if (y <= stops[0]![0]) return { cx: stops[0]![1], hw: stops[0]![2] };
  for (let i = 0; i < stops.length - 1; i++) {
    const [y0, x0, w0] = stops[i]!;
    const [y1, x1, w1] = stops[i + 1]!;
    if (y <= y1) {
      const t = (y - y0) / (y1 - y0);
      return { cx: lerp(x0, x1, t), hw: lerp(w0, w1, t) };
    }
  }
  return { cx: a.ankle, hw: m.ankle };
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** Closed symmetric outline from right-side points (top → bottom), closing across the top. */
export function symOutline(right: Pt[], bottomMid?: Pt): string {
  const mid = bottomMid ? [bottomMid] : [];
  return smoothPath([...right, ...mid, ...mirrorX(right).reverse()]);
}

/** Band (ribbon) of constant thickness along a polyline, offset straight down by `t`. */
export function bandDown(pts: Pt[], t: number): string {
  return smoothPath([...pts, ...pts.map((p) => pt(p[0], p[1] + t)).reverse()]);
}

/** Band along a polyline offset horizontally (positive = right). */
export function bandSide(pts: Pt[], t: number): string {
  return smoothPath([...pts, ...pts.map((p) => pt(p[0] + t, p[1])).reverse()]);
}

/** Sleeve outline for the right arm from shoulder to `endY`. `ease` is extra half-width. */
export function sleeveRight(
  m: Measurements,
  opts: { ease: number; endY: number; shoulderX: number; armpitX: number; flare?: number },
): Pt[] {
  const { ease, endY, shoulderX, armpitX, flare = 0 } = opts;
  const ys = [Y.shoulder + 30, Y.shoulder + 80, Y.elbow, Y.elbow + 60]
    .filter((y) => y < endY - 8)
    .concat(endY);
  const outer = ys.map((y, i) => {
    const a = armAt(m, y);
    const extra = i === ys.length - 1 ? flare : 0;
    return pt(a.cx + a.hw + ease + extra, y, i === ys.length - 1);
  });
  const inner = [...ys]
    .reverse()
    .filter((y) => y > Y.armpit + 4)
    .map((y, i) => {
      const a = armAt(m, y);
      const extra = i === 0 ? flare : 0;
      return pt(a.cx - a.hw - ease - extra, y + (i === 0 ? 2 : 0), i === 0);
    });
  return [
    pt(shoulderX - 20, Y.shoulder - 2),
    pt(shoulderX + 2, Y.shoulder + 6),
    ...outer,
    ...inner,
    pt(armpitX, Y.armpit + 8),
    pt(armpitX - 16, Y.armpit - 6),
  ];
}

/** Outline of the visible part of a sleeve (skips the points tucked under the body). */
export const sleeveEdge = (sl: Pt[]) => smoothPath(sl.slice(1, -1), false);

// ---------------------------------------------------------------------------
// Shading and line art factories
// ---------------------------------------------------------------------------

export const shade = (
  d: string,
  opacity: number,
  blur: number,
  extra: Partial<Shade> = {},
): Shade => ({ d, color: '#6A6A6A', opacity, blur, ...extra });

export const light = (d: string, opacity: number, blur: number, extra: Partial<Shade> = {}) =>
  shade(d, opacity, blur, { color: '#FFFFFF', blend: 'screen', ...extra });

export const line = (d: string, opacity = 0.42, width = 1.3, extra: Partial<Line> = {}): Line => ({
  d,
  color: INK,
  opacity,
  width,
  ...extra,
});

export const stitch = (d: string, opacity = 0.3, extra: Partial<Line> = {}): Line =>
  line(d, opacity, 0.9, { dash: STITCH, ...extra });

export const dot = (x: number, y: number, r: number, color = INK, opacity = 0.6): Line => ({
  d: ellipsePath(x, y, r, r),
  color,
  opacity,
});

export const open = (pts: Pt[]) => smoothPath(pts, false);

/** Soft vertical fold: a thin blurred ellipse. */
export const fold = (x: number, y: number, h: number, opacity = 0.16, w = 4, blur = 5) =>
  shade(ellipsePath(x, y, w, h), opacity, blur);

/** Both sides: mirrored copy of a shading or line entry built from right-side points. */
export function both<T>(make: (sign: 1 | -1) => T): T[] {
  return [make(1), make(-1)];
}

export const region = (id: string, ds: string[], extra: Partial<Region> = {}): Region => ({
  id,
  paths: ds.map((d) => ({ d })),
  ...extra,
});

export const outlineAll = (ds: string[], opacity = 0.42) => ds.map((d) => line(d, opacity));

export function drawing(
  regions: Region[],
  shading: Shade[] | undefined,
  lineArt: Line[] | undefined,
  viewBox: [number, number, number, number] = FIGURE_VB,
): Drawing {
  return { viewBox, regions, shading: shading ?? [], lineArt: lineArt ?? [] };
}
