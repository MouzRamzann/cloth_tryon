/** v0 outerwear: zip-up hoodie, overshirt (worn open), bomber jacket. */
import { flatTop, pocketRect, TOP_VB } from './flat.ts';
import { ellipsePath, mirrorX, pt, roundRectPath, smoothPath, type Pt } from './geometry.ts';
import {
  armAt,
  both,
  dot,
  drawing,
  fold,
  line,
  open,
  region,
  shade,
  sleeveEdge,
  sleeveRight,
  stitch,
  torsoHalf,
  type Drawing,
} from './kit.ts';
import { CX, Y, type Measurements } from './measurements.ts';
import { sleeveShading, topShading, topSide, type TopFit } from './tops.ts';

const ZIP = '#8C857A';
const CORD = '#EDE8DD';

/** Vertical rib lines inside a band, as one multi-subpath line. */
function ribLines(x0: number, x1: number, y0: number, y1: number, gap = 6): string {
  let d = '';
  for (let x = x0 + gap / 2; x < x1; x += gap)
    d += `M${x.toFixed(1)} ${y0.toFixed(1)}V${y1.toFixed(1)}`;
  return d || `M${x0} ${y0}V${y1}`;
}

/** Band around the end of the right sleeve (cuff), from `y0` down to `y1`. */
function cuffRight(m: Measurements, y0: number, y1: number, ease: number): Pt[] {
  const a0 = armAt(m, y0);
  const a1 = armAt(m, y1);
  return [
    pt(a0.cx - a0.hw - ease, y0, true),
    pt(a0.cx + a0.hw + ease, y0, true),
    pt(a1.cx + a1.hw + ease - 1, y1, true),
    pt(a1.cx - a1.hw - ease + 1, y1, true),
  ];
}

const zipLines = (top: number, bottom: number) => [
  line(open([pt(CX, top), pt(CX, bottom)]), 0.9, 2.6, { color: ZIP, dash: [2.2, 1.6] }),
  line(open([pt(CX - 3, top), pt(CX - 3, bottom)]), 0.25, 0.8),
  line(open([pt(CX + 3, top), pt(CX + 3, bottom)]), 0.25, 0.8),
  { d: roundRectPath(CX - 3.5, top - 2, 7, 15, 2), color: ZIP, opacity: 1 },
];

// ---------------------------------------------------------------------------
// Zip-up hoodie
// ---------------------------------------------------------------------------

const HOODIE: Record<string, TopFit> = {
  regular: { e: 14, se: 9, hem: Y.hip + 20, sleeveEnd: Y.wrist + 2, hang: 0.9, drop: 6 },
  oversized: { e: 25, se: 15, hem: Y.hip + 38, sleeveEnd: Y.wrist + 8, hang: 1, drop: 18 },
};

export function hoodieWorn(m: Measurements, fit: string): Drawing {
  const f = HOODIE[fit]!;
  const { pts, hemHalf, shoulderX, armpitX } = topSide(m, f);
  const body = smoothPath([
    ...pts,
    pt(CX, f.hem + 2),
    ...mirrorX(pts).reverse(),
    pt(CX, Y.neckBase + 22),
  ]);
  const cuffTop = f.sleeveEnd - 22;
  const sl = sleeveRight(m, { ease: f.se, endY: cuffTop + 2, shoulderX, armpitX });
  const sleeves = [smoothPath(sl), smoothPath(mirrorX(sl))];
  const cuff = cuffRight(m, cuffTop, f.sleeveEnd, f.se - 3);
  const cuffs = [smoothPath(cuff), smoothPath(mirrorX(cuff))];
  const rib = smoothPath([
    pt(CX - hemHalf + 2, f.hem - 18, true),
    pt(CX + hemHalf - 2, f.hem - 18, true),
    pt(CX + hemHalf, f.hem, true),
    pt(CX, f.hem + 2),
    pt(CX - hemHalf, f.hem, true),
  ]);
  // Hood down: a soft roll lying around the back of the neck, peeking out beside it.
  const hoodBack = smoothPath([
    pt(CX - m.neck - 38, Y.neckBase + 14),
    pt(CX - m.neck - 30, Y.neckBase - 22),
    pt(CX - 30, 132),
    pt(CX, 128),
    pt(CX + 30, 132),
    pt(CX + m.neck + 30, Y.neckBase - 22),
    pt(CX + m.neck + 38, Y.neckBase + 14),
  ]);
  const rimOuter: Pt[] = [
    pt(CX - m.neck - 30, Y.neckBase + 4),
    pt(CX - 16, Y.neckBase + 30),
    pt(CX, Y.neckBase + 34),
    pt(CX + 16, Y.neckBase + 30),
    pt(CX + m.neck + 30, Y.neckBase + 4),
  ];
  const rimInner: Pt[] = [
    pt(CX + m.neck + 8, Y.neckBase - 16),
    pt(CX + 8, Y.neckBase + 14),
    pt(CX - 8, Y.neckBase + 14),
    pt(CX - m.neck - 8, Y.neckBase - 16),
  ];
  const rim = smoothPath([...rimOuter, ...rimInner]);
  const pTop = Y.waist + 24;
  const pBot = f.hem - 18;
  const pocket = smoothPath([
    pt(CX - m.waist * 0.5, pTop, true),
    pt(CX + m.waist * 0.5, pTop, true),
    pt(CX + hemHalf - 16, pBot - 26),
    pt(CX + hemHalf - 14, pBot, true),
    pt(CX - hemHalf + 14, pBot, true),
    pt(CX - hemHalf + 16, pBot - 26),
  ]);
  return drawing(
    [
      region('hood', [hoodBack], { layer: 'back' }),
      region('body', [body]),
      region('sleeves', sleeves),
      region('pocket', [pocket]),
      region('rib', [rib, ...cuffs]),
      region('hood', [rim]),
    ],
    [
      shade(hoodBack, 0.35, 8, { layer: 'back' }),
      ...topShading(m, pts, armpitX, f.hem, hemHalf),
      ...sleeveShading(sl),
      shade(ellipsePath(CX, Y.neckBase + 40, m.neck + 34, 12), 0.22, 7),
      shade(ellipsePath(CX, pTop + 4, m.waist * 0.5, 4), 0.22, 3),
      ...both((s) => shade(ellipsePath(CX + s * (hemHalf - 22), pBot - 30, 6, 26), 0.2, 5)),
      ...both((s) => {
        const a = armAt(m, Y.elbow + 10);
        return shade(ellipsePath(s * (a.cx - CX) + CX, Y.elbow + 10, a.hw + f.se - 4, 5), 0.18, 4);
      }),
      shade(ellipsePath(CX, f.hem - 20, hemHalf, 5), 0.22, 4),
    ],
    [
      line(body),
      line(sleeveEdge(sl)),
      line(sleeveEdge(mirrorX(sl))),
      ...cuffs.map((d) => line(d, 0.4, 1)),
      line(rib, 0.4, 1),
      line(rim, 0.45, 1.2),
      line(pocket, 0.4, 1.1),
      line(ribLines(CX - hemHalf + 4, CX + hemHalf - 4, f.hem - 16, f.hem - 2), 0.12, 0.8),
      ...zipLines(Y.neckBase + 32, f.hem),
      ...both((s) =>
        line(
          open([
            pt(CX + s * 10, Y.neckBase + 26),
            pt(CX + s * 12, Y.neckBase + 60),
            pt(CX + s * 13, Y.neckBase + 88),
          ]),
          0.95,
          2.4,
          { color: CORD },
        ),
      ),
      ...both((s) => dot(CX + s * 13, Y.neckBase + 92, 2.6, ZIP, 1)),
    ],
  );
}

export function hoodieFlat(fit: string): Drawing {
  const k = fit === 'oversized' ? 2 : 1;
  const t = flatTop({
    w: 104 + k * 10,
    len: 278 + k * 12,
    sleeve: 'long',
    sleeveLen: 176 + k * 6,
    sleeveW: 26 + k * 3,
    neck: 'hood',
    gather: 8,
  });
  const hood = smoothPath([
    pt(150, 66),
    pt(150, 22),
    pt(176, 4),
    pt(224, 4),
    pt(250, 22),
    pt(250, 66),
    pt(226, 60),
    pt(200, 92),
    pt(174, 60),
  ]);
  const pocket = smoothPath([
    pt(150, 236, true),
    pt(250, 236, true),
    pt(272, 300),
    pt(276, 330, true),
    pt(124, 330, true),
    pt(128, 300),
  ]);
  const rib = roundRectPath(200 - t.hemW, t.hemY - 22, t.hemW * 2, 22, 4);
  return drawing(
    [
      region('hood', [hood]),
      region('sleeves', t.sleeves),
      region('body', [t.body]),
      region('pocket', [pocket]),
      region('rib', [rib]),
    ],
    [...(t.shading ?? []), shade(ellipsePath(200, 64, 40, 10), 0.25, 6)],
    [
      ...(t.lineArt ?? []),
      line(hood),
      line(pocket, 0.4, 1),
      line(rib, 0.4, 1),
      ...zipLines(92, t.hemY),
    ],
    TOP_VB,
  );
}

// ---------------------------------------------------------------------------
// Overshirt (worn open)
// ---------------------------------------------------------------------------

const OVERSHIRT: Record<string, TopFit> = {
  regular: { e: 19, se: 12, hem: Y.hip + 36, sleeveEnd: Y.wrist + 4, hang: 0.95, drop: 8 },
  oversized: { e: 29, se: 18, hem: Y.hip + 52, sleeveEnd: Y.wrist + 10, hang: 1, drop: 20 },
};

export function overshirtWorn(m: Measurements, fit: string): Drawing {
  const f = OVERSHIRT[fit]!;
  const { pts, hemHalf, shoulderX, armpitX } = topSide(m, f);
  const gap = 24;
  const panelR: Pt[] = [
    pt(CX + m.neck + 4, Y.neckBase - 8, true),
    ...pts.slice(1),
    pt(CX + gap, f.hem + 2, true),
    pt(CX + gap - 4, Y.waist),
    pt(CX + 12, Y.chest + 8),
    pt(CX + m.neck - 2, Y.neckBase + 8),
  ];
  const panels = [smoothPath(panelR), smoothPath(mirrorX(panelR))];
  const cuffTop = f.sleeveEnd - 24;
  const sl = sleeveRight(m, { ease: f.se, endY: cuffTop + 2, shoulderX, armpitX });
  const sleeves = [smoothPath(sl), smoothPath(mirrorX(sl))];
  const cuff = cuffRight(m, cuffTop, f.sleeveEnd, f.se - 2);
  const cuffs = [smoothPath(cuff), smoothPath(mirrorX(cuff))];
  const collarR: Pt[] = [
    pt(CX + m.neck + 1, Y.neckBase - 15),
    pt(CX + m.neck + 14, Y.neckBase - 16),
    pt(CX + m.neck + 34, Y.neckBase + 20, true),
    pt(CX + 14, Y.chest + 6, true),
    pt(CX + m.neck - 2, Y.neckBase + 6),
  ];
  const collar = [smoothPath(collarR), smoothPath(mirrorX(collarR))];
  const backCollar = smoothPath([
    pt(CX - m.neck - 14, Y.neckBase - 14),
    pt(CX, Y.neckBase - 26),
    pt(CX + m.neck + 14, Y.neckBase - 14),
    pt(CX + m.neck + 14, Y.neckBase + 2),
    pt(CX - m.neck - 14, Y.neckBase + 2),
  ]);
  const px = CX + Math.max(m.chest * 0.5, gap + 26);
  const pocketR = roundRectPath(px - 18, Y.chest + 8, 36, 42, 3);
  const flapR = roundRectPath(px - 19, Y.chest - 2, 38, 15, 3);
  const pockets = [
    pocketR,
    flapR,
    roundRectPath(2 * CX - px - 18, Y.chest + 8, 36, 42, 3),
    roundRectPath(2 * CX - px - 19, Y.chest - 2, 38, 15, 3),
  ];
  const buttons = [Y.chest + 24, Y.waist - 24, Y.waist + 34, f.hem - 44];
  return drawing(
    [
      region('collar', [backCollar], { layer: 'back' }),
      region('body', panels),
      region('sleeves', sleeves),
      region('pockets', pockets),
      region('cuffs', cuffs),
      region('collar', collar),
    ],
    [
      ...topShading(m, pts, armpitX, f.hem, hemHalf).filter((_, i) => i !== 5),
      ...sleeveShading(sl),
      ...both((s) =>
        shade(
          smoothPath([
            pt(CX + s * gap, Y.chest + 20),
            pt(CX + s * (gap + 10), Y.chest + 20),
            pt(CX + s * (gap + 12), f.hem),
            pt(CX + s * gap, f.hem),
          ]),
          0.22,
          6,
        ),
      ),
      ...both((s) => shade(ellipsePath(CX + s * (px - CX), Y.chest + 15, 17, 3), 0.25, 2)),
      fold(CX + hemHalf * 0.55, Y.waist + 40, 50, 0.13),
      fold(CX - hemHalf * 0.6, Y.waist + 30, 44, 0.1),
      ...both((s) => {
        const a = armAt(m, Y.elbow + 8);
        return shade(ellipsePath(s * (a.cx - CX) + CX, Y.elbow + 8, a.hw + f.se - 4, 5), 0.18, 4);
      }),
    ],
    [
      ...panels.map((d) => line(d)),
      line(sleeveEdge(sl)),
      line(sleeveEdge(mirrorX(sl))),
      ...cuffs.map((d) => line(d, 0.4, 1)),
      ...collar.map((d) => line(d, 0.45, 1.1)),
      ...pockets.map((d) => line(d, 0.38, 1)),
      ...both((s) =>
        stitch(open([pt(CX + s * (gap + 6), Y.chest + 20), pt(CX + s * (gap + 7), f.hem - 2)])),
      ),
      ...buttons.flatMap((y) => [
        dot(CX + gap + 9, y, 3.6, '#D9D2C4', 1),
        line(ellipsePath(CX + gap + 9, y, 3.6, 3.6), 0.45, 0.8),
      ]),
      ...both((s) => dot(CX + s * (px - CX), Y.chest + 6, 2.6, '#D9D2C4', 1)),
      stitch(open([pt(CX + gap + 2, f.hem - 8), pt(CX + hemHalf - 4, f.hem - 8)])),
      stitch(open([pt(CX - gap - 2, f.hem - 8), pt(CX - hemHalf + 4, f.hem - 8)])),
    ],
  );
}

export function overshirtFlat(fit: string): Drawing {
  const k = fit === 'oversized' ? 2 : 1;
  const t = flatTop({
    w: 108 + k * 10,
    len: 290 + k * 12,
    sleeve: 'long',
    sleeveLen: 178 + k * 6,
    sleeveW: 28 + k * 3,
    neck: 'v',
  });
  const lapel: Pt[] = [pt(228, 56), pt(262, 82, true), pt(212, 136, true), pt(222, 70)];
  const collar = [smoothPath(lapel), smoothPath(mirrorX(lapel))];
  const pockets = [
    pocketRect(234, 150, 40, 46),
    pocketRect(126, 150, 40, 46),
    pocketRect(232, 140, 44, 16),
    pocketRect(124, 140, 44, 16),
  ];
  return drawing(
    [
      region('sleeves', t.sleeves),
      region('body', [t.body]),
      region('pockets', pockets),
      region('collar', collar),
    ],
    t.shading,
    [
      ...(t.lineArt ?? []),
      ...collar.map((d) => line(d, 0.45, 1)),
      ...pockets.map((d) => line(d, 0.38, 1)),
      line(open([pt(204, 138), pt(204, t.hemY)]), 0.3, 1),
      ...[170, 220, 270, 320].map((y) => dot(196, y, 4, '#D9D2C4', 1)),
    ],
    TOP_VB,
  );
}

// ---------------------------------------------------------------------------
// Bomber jacket
// ---------------------------------------------------------------------------

const BOMBER: Record<string, { e: number; se: number; hem: number; drop: number }> = {
  regular: { e: 18, se: 14, hem: Y.hip - 2, drop: 4 },
  oversized: { e: 28, se: 20, hem: Y.hip + 12, drop: 16 },
};

export function bomberWorn(m: Measurements, fit: string): Drawing {
  const f = BOMBER[fit]!;
  const shoulderX = CX + m.shoulder + f.e * 0.5 + f.drop * 0.4;
  const armpitX = CX + m.chest + f.e;
  const bulge = Math.max(m.chest, m.waist) + f.e + 4;
  const ribTop = f.hem - 20;
  const ribHalf = torsoHalf(m, f.hem) + 3;
  const right: Pt[] = [
    pt(CX + m.neck + 12, Y.neckBase - 2, true),
    pt(CX + m.shoulder * 0.55 + f.e * 0.2, Y.neckBase + 5 - f.e * 0.3),
    pt(shoulderX, Y.shoulder + f.drop * 0.5 - f.e * 0.2),
    pt(armpitX, Y.armpit + 6 + f.drop),
    pt(CX + bulge, Y.waist - 14),
    pt(CX + bulge - 6, ribTop - 6),
    pt(CX + ribHalf + 4, ribTop, true),
  ];
  const body = smoothPath([
    ...right,
    pt(CX, ribTop + 1),
    ...mirrorX(right).reverse(),
    pt(CX, Y.neckBase + 18),
  ]);
  const rib = smoothPath([
    pt(CX - ribHalf - 4, ribTop, true),
    pt(CX + ribHalf + 4, ribTop, true),
    pt(CX + ribHalf, f.hem, true),
    pt(CX - ribHalf, f.hem, true),
  ]);
  const collar = smoothPath([
    pt(CX - m.neck - 14, Y.neckBase - 2, true),
    pt(CX, Y.neckBase + 20),
    pt(CX + m.neck + 14, Y.neckBase - 2, true),
    pt(CX + m.neck + 5, Y.neckBase - 17, true),
    pt(CX, Y.neckBase + 4),
    pt(CX - m.neck - 5, Y.neckBase - 17, true),
  ]);
  const cuffTop = Y.wrist - 18;
  const sl = sleeveRight(m, {
    ease: f.se,
    endY: cuffTop + 2,
    shoulderX,
    armpitX,
    flare: -(f.se - 6),
  });
  const sleeves = [smoothPath(sl), smoothPath(mirrorX(sl))];
  const cuff = cuffRight(m, cuffTop, Y.wrist + 2, 4);
  const cuffs = [smoothPath(cuff), smoothPath(mirrorX(cuff))];
  const pa = armAt(m, Y.shoulder + 70);
  const sleevePocket = roundRectPath(2 * CX - pa.cx - 12, Y.shoulder + 58, 24, 30, 3);
  const sideR = right.slice(3);
  return drawing(
    [region('body', [body]), region('sleeves', sleeves), region('rib', [rib, collar, ...cuffs])],
    [
      shade(smoothPath([...sideR, ...sideR.map((p) => pt(p[0] - 26, p[1])).reverse()]), 0.28, 10),
      shade(
        smoothPath([
          ...mirrorX(sideR),
          ...mirrorX(sideR)
            .map((p) => pt(p[0] + 18, p[1]))
            .reverse(),
        ]),
        0.14,
        10,
      ),
      ...[-0.55, -0.15, 0.25, 0.6].map((k) =>
        shade(ellipsePath(CX + k * bulge, ribTop - 10, 12, 9), 0.2, 6),
      ),
      shade(ellipsePath(CX, ribTop - 2, bulge - 6, 5), 0.25, 4),
      shade(ellipsePath(CX, Y.neckBase + 26, m.neck + 18, 7), 0.25, 5),
      ...sleeveShading(sl),
      ...both((s) => {
        const a = armAt(m, cuffTop - 10);
        return shade(ellipsePath(s * (a.cx - CX) + CX, cuffTop - 8, a.hw + f.se - 6, 6), 0.22, 5);
      }),
      ...both((s) => {
        const a = armAt(m, Y.elbow);
        return shade(ellipsePath(s * (a.cx - CX) + CX, Y.elbow, a.hw + f.se - 4, 5), 0.18, 4);
      }),
      shade(ellipsePath(CX - m.chest * 0.38, Y.chest + 26, 26, 54), 0.14, 18, {
        color: '#FFFFFF',
        blend: 'screen',
      }),
    ],
    [
      line(body),
      line(sleeveEdge(sl)),
      line(sleeveEdge(mirrorX(sl))),
      line(rib, 0.4, 1),
      line(collar, 0.45, 1),
      ...cuffs.map((d) => line(d, 0.4, 1)),
      line(ribLines(CX - ribHalf, CX + ribHalf, ribTop + 2, f.hem - 2), 0.14, 0.8),
      ...zipLines(Y.neckBase + 20, f.hem),
      line(sleevePocket, 0.38, 1),
      line(
        open([pt(2 * CX - pa.cx - 8, Y.shoulder + 64), pt(2 * CX - pa.cx + 8, Y.shoulder + 64)]),
        0.8,
        1.6,
        { color: ZIP },
      ),
      ...both((s) =>
        line(open([pt(CX + s * 24, Y.waist - 6), pt(CX + s * 38, Y.waist + 40)]), 0.35, 1.1),
      ),
    ],
  );
}

export function bomberFlat(fit: string): Drawing {
  const k = fit === 'oversized' ? 2 : 1;
  const t = flatTop({
    w: 112 + k * 10,
    len: 236 + k * 10,
    sleeve: 'long',
    sleeveLen: 168 + k * 6,
    sleeveW: 28 + k * 2,
    neck: 'stand',
    gather: 14,
  });
  const rib = roundRectPath(200 - t.hemW, t.hemY - 24, t.hemW * 2, 24, 4);
  const collar = smoothPath([
    pt(168, 72, true),
    pt(200, 82),
    pt(232, 72, true),
    pt(228, 56, true),
    pt(200, 66),
    pt(172, 56, true),
  ]);
  return drawing(
    [region('sleeves', t.sleeves), region('body', [t.body]), region('rib', [rib, collar])],
    t.shading,
    [
      ...(t.lineArt ?? []),
      line(rib, 0.4, 1),
      line(collar, 0.4, 1),
      line(ribLines(200 - t.hemW + 4, 200 + t.hemW - 4, t.hemY - 22, t.hemY - 2), 0.14, 0.8),
      ...zipLines(80, t.hemY),
    ],
    TOP_VB,
  );
}
