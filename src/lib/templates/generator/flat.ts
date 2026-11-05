/**
 * Flat-lay silhouettes (garment laid flat, photographed from above) for the lookbook's
 * right-hand column. Each has its own viewBox sized to the item.
 */
import { lerp, mirrorX, pt, roundRectPath, smoothPath, type Pt } from './geometry.ts';
import { both, fold, light, line, open, shade, stitch, type Line, type Shade } from './kit.ts';

export const TOP_VB: [number, number, number, number] = [0, 0, 400, 460];
export const PANTS_VB: [number, number, number, number] = [0, 0, 320, 520];

type Neck = 'crew' | 'v' | 'scoop' | 'hood' | 'stand';

export type FlatTopOpts = {
  /** Body half-width. */
  w: number;
  /** Body length (shoulder → hem). */
  len: number;
  sleeve: 'none' | 'short' | 'long';
  /** Sleeve length and opening half-width. */
  sleeveLen: number;
  sleeveW: number;
  neck: Neck;
  /** Hem gathers in (bomber/hoodie rib). */
  gather?: number;
  /** Open front (overshirt): gap half-width at hem. */
  openFront?: number;
};

const CXF = 200;
const TOP = 70;

/** Right half of the body outline, top → bottom. */
function flatBodyRight(o: FlatTopOpts): Pt[] {
  const neckW = o.neck === 'hood' ? 34 : 30;
  const sh = o.sleeve === 'none' ? CXF + o.w - 6 : CXF + o.w;
  const hemW = o.w - (o.gather ?? 0);
  const pts: Pt[] = [pt(CXF + neckW, TOP - 10, true), pt(sh - 10, TOP - 2), pt(sh, TOP + 4)];
  if (o.sleeve === 'none') pts.push(pt(CXF + o.w - 18, TOP + 40), pt(CXF + o.w, TOP + 78));
  else pts.push(pt(CXF + o.w, TOP + 80));
  pts.push(pt(CXF + o.w, TOP + o.len * 0.6));
  if (o.gather) pts.push(pt(CXF + o.w + 2, TOP + o.len - 22), pt(CXF + hemW, TOP + o.len - 14));
  pts.push(pt(CXF + hemW, TOP + o.len, true));
  return pts;
}

function neckDip(neck: Neck): Pt[] {
  switch (neck) {
    case 'crew':
      return [pt(CXF, TOP + 8)];
    case 'scoop':
      return [pt(CXF, TOP + 34)];
    case 'v':
      return [pt(CXF, TOP + 70, true)];
    case 'hood':
      return [pt(CXF, TOP + 22)];
    case 'stand':
      return [pt(CXF, TOP + 2)];
  }
}

/** Right sleeve quad, angled down and out. */
function flatSleeveRight(o: FlatTopOpts): Pt[] {
  const angle = o.sleeve === 'long' ? 62 : 32;
  const rad = (angle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const a = [CXF + o.w - 4, TOP] as const;
  const b = [CXF + o.w - 2, TOP + 78] as const;
  const L = o.sleeveLen;
  const endA = [a[0] + dx * L, a[1] + dy * L] as const;
  // Opening perpendicular to the sleeve direction.
  const nx = -dy;
  const ny = dx;
  const endB = [endA[0] + nx * o.sleeveW * 2, endA[1] + ny * o.sleeveW * 2] as const;
  return [
    pt(a[0], a[1]),
    pt(lerp(a[0], endA[0], 0.5) + 2, lerp(a[1], endA[1], 0.5) - 2),
    pt(endA[0], endA[1], true),
    pt(endB[0], endB[1], true),
    pt(lerp(b[0], endB[0], 0.5), lerp(b[1], endB[1], 0.5)),
    pt(b[0], b[1]),
  ];
}

export type FlatTop = {
  body: string;
  sleeves: string[];
  sleeveRight: Pt[];
  bodyRight: Pt[];
  hemY: number;
  hemW: number;
  shading: Shade[];
  lineArt: Line[];
};

/** Common flat top: body + sleeves with basic shading and outline. */
export function flatTop(o: FlatTopOpts): FlatTop {
  const right = flatBodyRight(o);
  const hemY = TOP + o.len;
  const hemW = o.w - (o.gather ?? 0);
  let body: string;
  if (o.openFront) {
    const gap = o.openFront;
    // Two panels meeting at the neck: draw as one outline with a V notch from the hem.
    body = smoothPath([
      ...right,
      pt(CXF + gap, hemY, true),
      pt(CXF + 2, TOP + 60),
      pt(CXF - gap, hemY, true),
      ...mirrorX(right).reverse(),
      ...neckDip(o.neck),
    ]);
  } else {
    body = smoothPath([
      ...right,
      pt(CXF, hemY + 3),
      ...mirrorX(right).reverse(),
      ...neckDip(o.neck),
    ]);
  }
  const sleeveRight = o.sleeve === 'none' ? [] : flatSleeveRight(o);
  const sleeves =
    o.sleeve === 'none' ? [] : [smoothPath(sleeveRight), smoothPath(mirrorX(sleeveRight))];
  const side = right.slice(3);
  return {
    body,
    sleeves,
    sleeveRight,
    bodyRight: right,
    hemY,
    hemW,
    shading: [
      shade(smoothPath([...side, ...side.map((p) => pt(p[0] - 28, p[1])).reverse()]), 0.18, 12),
      shade(
        smoothPath([
          ...mirrorX(side),
          ...mirrorX(side)
            .map((p) => pt(p[0] + 20, p[1]))
            .reverse(),
        ]),
        0.1,
        12,
      ),
      fold(CXF + o.w * 0.35, TOP + o.len * 0.62, o.len * 0.22, 0.12, 5, 7),
      fold(CXF - o.w * 0.45, TOP + o.len * 0.5, o.len * 0.18, 0.1, 4, 7),
      light(
        smoothPath([
          pt(CXF - o.w * 0.6, TOP + 40),
          pt(CXF - o.w * 0.1, TOP + 60),
          pt(CXF - o.w * 0.3, TOP + o.len * 0.6),
          pt(CXF - o.w * 0.7, TOP + o.len * 0.5),
        ]),
        0.12,
        18,
      ),
    ],
    lineArt: [
      line(body),
      ...sleeves.map((d) => line(d)),
      stitch(open([pt(CXF - hemW + 4, hemY - 8), pt(CXF, hemY - 6), pt(CXF + hemW - 4, hemY - 8)])),
      ...(o.sleeve === 'none'
        ? []
        : both((s) =>
            line(
              open(
                s > 0
                  ? [pt(CXF + o.w - 4, TOP + 2), pt(CXF + o.w - 2, TOP + 78)]
                  : mirrorX([pt(CXF + o.w - 4, TOP + 2), pt(CXF + o.w - 2, TOP + 78)]),
              ),
              0.25,
              1,
            ),
          )),
    ],
  };
}

/** Flat trousers: two straight legs. */
export function flatPants(o: {
  waistW: number;
  hipW: number;
  hemW: number;
  len: number;
  gap: number;
}): { body: string; right: Pt[]; waistY: number; hemY: number; crotchY: number } {
  const waistY = 50;
  const hemY = waistY + o.len;
  const crotchY = waistY + 150;
  const cx = 160;
  const right: Pt[] = [
    pt(cx + o.waistW, waistY, true),
    pt(cx + o.hipW, waistY + 70),
    pt(cx + o.hipW + 2, crotchY + 40),
    pt(cx + o.gap + o.hemW * 2, hemY, true),
    pt(cx + o.gap, hemY, true),
    pt(cx + 6, crotchY + 30),
  ];
  const body = smoothPath([...right, pt(cx, crotchY, true), ...mirrorX(right, cx).reverse()]);
  return { body, right, waistY, hemY, crotchY };
}

export const pocketRect = (x: number, y: number, w: number, h: number, r = 4) =>
  roundRectPath(x, y, w, h, r);
