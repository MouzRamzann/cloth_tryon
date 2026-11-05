/** v0 tops: crew-neck t-shirt, camp-collar shirt, tank top. */
import { flatTop, pocketRect, TOP_VB } from './flat.ts';
import { ellipsePath, lerp, mirrorX, pt, roundRectPath, smoothPath, type Pt } from './geometry.ts';
import {
  both,
  bandDown,
  dot,
  drawing,
  fold,
  light,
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

export type TopFit = {
  e: number;
  se: number;
  hem: number;
  sleeveEnd: number;
  hang: number;
  drop: number;
};

/** Right torso edge for a top, from the collar corner down to the hem corner. */
export function topSide(
  m: Measurements,
  f: TopFit,
): { pts: Pt[]; hemHalf: number; shoulderX: number; armpitX: number } {
  const shoulderX = CX + m.shoulder + f.e * 0.5 + f.drop * 0.4;
  const armpitX = CX + m.chest + f.e;
  const waistHalf = Math.max(
    lerp(m.waist, m.chest, f.hang) + f.e,
    torsoHalf(m, Y.waist) + f.e * 0.6,
  );
  const hemHalf = Math.max(torsoHalf(m, f.hem) + f.e * 0.7, waistHalf + 2);
  return {
    shoulderX,
    armpitX,
    hemHalf,
    pts: [
      pt(CX + m.neck + 6, Y.neckBase - 6, true),
      // More ease sits higher, so outerwear always covers the shoulder line of the top beneath.
      pt(CX + m.shoulder * 0.55 + f.e * 0.2, Y.neckBase + 5 - f.e * 0.3),
      pt(shoulderX, Y.shoulder + f.drop * 0.5 - f.e * 0.2),
      pt(armpitX, Y.armpit + 6 + f.drop),
      pt(CX + m.chest + m.bust * 0.3 + f.e, Y.chest + 6),
      pt(CX + waistHalf, Y.waist),
      pt(CX + hemHalf, f.hem, true),
    ],
  };
}

/** Shading every top shares: side shadows, armpit folds, bust, hem, highlight. */
export function topShading(
  m: Measurements,
  side: Pt[],
  armpitX: number,
  hem: number,
  hemHalf: number,
) {
  const s = side.slice(3);
  const pit = (sign: 1 | -1, op: number) =>
    shade(
      smoothPath(
        [
          pt(armpitX - 4, Y.armpit + 12),
          pt(armpitX - 26, Y.armpit + 30),
          pt(armpitX - 44, Y.armpit + 52),
          pt(armpitX - 38, Y.armpit + 54),
          pt(armpitX - 20, Y.armpit + 26),
        ].map((p) => (sign > 0 ? p : pt(2 * CX - p[0], p[1]))),
      ),
      op,
      4,
    );
  return [
    shade(smoothPath([...s, ...s.map((p) => pt(p[0] - 24, p[1])).reverse()]), 0.26, 10),
    shade(
      smoothPath([
        ...mirrorX(s),
        ...mirrorX(s)
          .map((p) => pt(p[0] + 18, p[1]))
          .reverse(),
      ]),
      0.12,
      10,
    ),
    pit(1, 0.2),
    pit(-1, 0.13),
    ...(m.bust > 0
      ? both((sg) =>
          shade(ellipsePath(CX + sg * m.chest * 0.4, Y.chest + 30, m.chest * 0.34, 7), 0.14, 8),
        )
      : []),
    shade(ellipsePath(CX, hem - 3, hemHalf, 6), 0.12, 5),
    light(ellipsePath(CX - m.chest * 0.38, Y.chest + 24, 24, 52), 0.12, 16),
  ];
}

export function sleeveShading(sl: Pt[]) {
  const outer = sl.slice(2, sl.length / 2 + 1);
  return [shade(smoothPath([...outer, ...outer.map((p) => pt(p[0] - 9, p[1])).reverse()]), 0.2, 6)];
}

/** Stitch line across a sleeve hem. `sl` is the right sleeve outline. */
export function sleeveHemStitch(sl: Pt[]): string[] {
  const ends = sl.filter((p) => p[2]);
  if (ends.length < 2) return [];
  const [o, i] = [ends[0]!, ends[1]!];
  const right = open([pt(o[0] - 2, o[1] - 7), pt(i[0] + 2, i[1] - 7)]);
  const left = open(mirrorX([pt(o[0] - 2, o[1] - 7), pt(i[0] + 2, i[1] - 7)]));
  return [right, left];
}

// ---------------------------------------------------------------------------
// Crew-neck t-shirt
// ---------------------------------------------------------------------------

const TEE: Record<string, TopFit> = {
  slim: { e: 3, se: 4, hem: Y.hip - 6, sleeveEnd: Y.shoulder + 78, hang: 0.3, drop: 0 },
  regular: { e: 8, se: 7, hem: Y.hip + 8, sleeveEnd: Y.shoulder + 94, hang: 0.6, drop: 0 },
  oversized: { e: 18, se: 14, hem: Y.hip + 30, sleeveEnd: Y.shoulder + 136, hang: 0.95, drop: 16 },
};

export function teeWorn(m: Measurements, fit: string): Drawing {
  const f = TEE[fit]!;
  const { pts, hemHalf, shoulderX, armpitX } = topSide(m, f);
  const dip = pt(CX, Y.neckBase + 12);
  const body = smoothPath([...pts, pt(CX, f.hem + 3), ...mirrorX(pts).reverse(), dip]);
  const sl = sleeveRight(m, { ease: f.se, endY: f.sleeveEnd, shoulderX, armpitX, flare: 3 });
  const sleeves = [smoothPath(sl), smoothPath(mirrorX(sl))];
  const collarOuter = [
    pt(CX - m.neck - 6, Y.neckBase - 6, true),
    dip,
    pt(CX + m.neck + 6, Y.neckBase - 6, true),
  ];
  const collarInner = [
    pt(CX + m.neck + 1, Y.neckBase - 12, true),
    pt(CX, Y.neckBase + 4),
    pt(CX - m.neck - 1, Y.neckBase - 12, true),
  ];
  const collar = smoothPath([...collarOuter, ...collarInner]);
  return drawing(
    [region('body', [body]), region('sleeves', sleeves), region('collar', [collar])],
    [
      ...topShading(m, pts, armpitX, f.hem, hemHalf),
      ...sleeveShading(sl),
      shade(ellipsePath(CX, Y.neckBase + 16, m.neck + 10, 7), 0.22, 5),
      ...(fit === 'oversized'
        ? [
            fold(CX + m.chest * 0.45, Y.waist + 20, 60),
            fold(CX - m.chest * 0.3, Y.waist + 30, 50, 0.12),
          ]
        : []),
    ],
    [
      line(body),
      line(sleeveEdge(sl)),
      line(sleeveEdge(mirrorX(sl))),
      line(collar, 0.4, 1.1),
      ...both((sg) =>
        line(
          open(
            [
              pt(shoulderX - 2, Y.shoulder - 2 + f.drop * 0.5),
              pt(shoulderX - 8, Y.shoulder + 32),
              pt(armpitX - 2, Y.armpit + 6 + f.drop),
            ].map((p) => (sg > 0 ? p : pt(2 * CX - p[0], p[1]))),
          ),
          0.28,
          1,
        ),
      ),
      stitch(
        open([pt(CX - hemHalf + 4, f.hem - 7), pt(CX, f.hem - 4), pt(CX + hemHalf - 4, f.hem - 7)]),
      ),
      ...sleeveHemStitch(sl).map((d) => stitch(d)),
    ],
  );
}

export function teeFlat(fit: string): Drawing {
  const k = { slim: 0, regular: 1, oversized: 2.4 }[fit] ?? 1;
  const t = flatTop({
    w: 92 + k * 10,
    len: 250 + k * 14,
    sleeve: 'short',
    sleeveLen: 64 + k * 10,
    sleeveW: 24 + k * 3,
    neck: 'crew',
  });
  const collar = smoothPath([
    pt(170, 60, true),
    pt(200, 78),
    pt(230, 60, true),
    pt(224, 56, true),
    pt(200, 70),
    pt(176, 56, true),
  ]);
  return drawing(
    [region('sleeves', t.sleeves), region('body', [t.body]), region('collar', [collar])],
    t.shading,
    [...t.lineArt, line(collar, 0.4, 1)],
    TOP_VB,
  );
}

// ---------------------------------------------------------------------------
// Camp-collar shirt
// ---------------------------------------------------------------------------

const SHIRT: Record<string, TopFit> = {
  regular: { e: 10, se: 10, hem: Y.hip + 12, sleeveEnd: Y.shoulder + 108, hang: 0.7, drop: 4 },
  relaxed: { e: 19, se: 15, hem: Y.hip + 24, sleeveEnd: Y.shoulder + 128, hang: 0.95, drop: 12 },
};

export function campShirtWorn(m: Measurements, fit: string): Drawing {
  const f = SHIRT[fit]!;
  const { pts, hemHalf, shoulderX, armpitX } = topSide(m, f);
  const vY = Y.chest - 14;
  const body = smoothPath([...pts, pt(CX, f.hem + 2), ...mirrorX(pts).reverse(), pt(CX, vY, true)]);
  const sl = sleeveRight(m, { ease: f.se, endY: f.sleeveEnd, shoulderX, armpitX, flare: 6 });
  const sleeves = [smoothPath(sl), smoothPath(mirrorX(sl))];
  const lapel: Pt[] = [
    pt(CX + m.neck + 1, Y.neckBase - 13),
    pt(CX + m.neck + 12, Y.neckBase - 14),
    pt(CX + m.neck + 36, Y.neckBase + 12, true),
    pt(CX + 18, vY - 22),
    pt(CX + 2, vY, true),
    pt(CX + m.neck - 3, Y.neckBase + 2),
  ];
  const lapels = [smoothPath(lapel), smoothPath(mirrorX(lapel))];
  const backCollar = smoothPath([
    pt(CX - m.neck - 12, Y.neckBase - 14),
    pt(CX, Y.neckBase - 24),
    pt(CX + m.neck + 12, Y.neckBase - 14),
    pt(CX + m.neck + 12, Y.neckBase),
    pt(CX - m.neck - 12, Y.neckBase),
  ]);
  const px = CX + m.chest * 0.42;
  const pocket = roundRectPath(px - 16, Y.chest + 4, 32, 36, 3);
  const buttons = [vY + 26, Y.waist - 34, Y.waist + 22, f.hem - 26];
  return drawing(
    [
      region('collar', [backCollar], { layer: 'back' }),
      region('body', [body]),
      region('sleeves', sleeves),
      region('pocket', [pocket]),
      region('collar', lapels),
    ],
    [
      ...topShading(m, pts, armpitX, f.hem, hemHalf),
      ...sleeveShading(sl),
      ...both((sg) => shade(ellipsePath(CX + sg * 20, vY - 10, 12, 28), 0.22, 6)),
      shade(ellipsePath(px, Y.chest + 6, 16, 3), 0.25, 2),
      fold(CX + m.chest * 0.5, Y.waist + 10, 46, 0.12),
    ],
    [
      line(body),
      line(sleeveEdge(sl)),
      line(sleeveEdge(mirrorX(sl))),
      ...lapels.map((d) => line(d, 0.45, 1.1)),
      line(pocket, 0.35, 1),
      stitch(open([pt(px - 14, Y.chest + 10), pt(px + 14, Y.chest + 10)])),
      line(open([pt(CX + 7, vY + 4), pt(CX + 7, f.hem)]), 0.25, 1),
      line(open([pt(CX - 5, vY + 4), pt(CX - 5, f.hem)]), 0.18, 1),
      ...buttons.flatMap((y) => [
        dot(CX + 1, y, 3.2, '#F2EEE4', 0.95),
        line(ellipsePath(CX + 1, y, 3.2, 3.2), 0.4, 0.8),
      ]),
      stitch(
        open([pt(CX - hemHalf + 4, f.hem - 7), pt(CX, f.hem - 5), pt(CX + hemHalf - 4, f.hem - 7)]),
      ),
      ...sleeveHemStitch(sl).map((d) => stitch(d)),
    ],
  );
}

export function campShirtFlat(fit: string): Drawing {
  const k = fit === 'relaxed' ? 1.6 : 0.6;
  const t = flatTop({
    w: 98 + k * 10,
    len: 268 + k * 10,
    sleeve: 'short',
    sleeveLen: 74 + k * 8,
    sleeveW: 28 + k * 3,
    neck: 'v',
  });
  const lapel: Pt[] = [
    pt(230, 58),
    pt(258, 78, true),
    pt(214, 128),
    pt(202, 140, true),
    pt(222, 70),
  ];
  const lapels = [smoothPath(lapel), smoothPath(mirrorX(lapel))];
  const pocket = pocketRect(232, 150, 36, 40);
  return drawing(
    [
      region('sleeves', t.sleeves),
      region('body', [t.body]),
      region('pocket', [pocket]),
      region('collar', lapels),
    ],
    t.shading,
    [
      ...t.lineArt,
      ...lapels.map((d) => line(d, 0.45, 1)),
      line(pocket, 0.35, 1),
      line(open([pt(206, 142), pt(206, t.hemY)]), 0.25, 1),
      ...[175, 225, 275, 320].map((y) => dot(201, y, 3.5, '#F2EEE4', 0.95)),
    ],
    TOP_VB,
  );
}

// ---------------------------------------------------------------------------
// Tank top
// ---------------------------------------------------------------------------

const TANK: Record<string, { e: number; hem: number; hang: number }> = {
  slim: { e: 2, hem: Y.hip - 2, hang: 0.2 },
  regular: { e: 7, hem: Y.hip + 10, hang: 0.5 },
};

export function tankWorn(m: Measurements, fit: string): Drawing {
  const f = TANK[fit]!;
  const waistHalf = Math.max(
    lerp(m.waist, m.chest, f.hang) + f.e,
    torsoHalf(m, Y.waist) + f.e * 0.6,
  );
  const hemHalf = Math.max(torsoHalf(m, f.hem) + f.e * 0.7, waistHalf + 2);
  const strapIn = CX + m.shoulder * 0.42;
  const strapOut = CX + m.shoulder * 0.66;
  const strapTop = Y.neckBase + 6;
  const armhole: Pt[] = [
    pt(strapOut, strapTop + 2, true),
    pt(strapOut + 3, Y.shoulder + 22),
    pt(CX + m.chest - 4 + f.e * 0.3, Y.armpit + 2),
    pt(CX + m.chest + f.e, Y.armpit + 22),
  ];
  const right: Pt[] = [
    pt(strapIn, strapTop, true),
    ...armhole,
    pt(CX + m.chest + m.bust * 0.3 + f.e, Y.chest + 10),
    pt(CX + waistHalf, Y.waist),
    pt(CX + hemHalf, f.hem, true),
  ];
  const dip = pt(CX, Y.neckBase + 46);
  const neckSide = pt(strapIn - 10, Y.neckBase + 32);
  const body = smoothPath([
    ...right,
    pt(CX, f.hem + 3),
    ...mirrorX(right).reverse(),
    pt(2 * CX - neckSide[0], neckSide[1]),
    dip,
    neckSide,
  ]);
  const neckLine: Pt[] = [
    pt(2 * CX - strapIn, strapTop, true),
    pt(2 * CX - neckSide[0], neckSide[1]),
    dip,
    neckSide,
    pt(strapIn, strapTop, true),
  ];
  const trimNeck = bandDown(neckLine, 5);
  const trimArm = smoothPath([...armhole, ...armhole.map((p) => pt(p[0] - 5, p[1] + 2)).reverse()]);
  const trims = [
    trimNeck,
    trimArm,
    smoothPath(mirrorX([...armhole, ...armhole.map((p) => pt(p[0] - 5, p[1] + 2)).reverse()])),
  ];
  return drawing(
    [region('body', [body]), region('trim', trims)],
    [
      ...topShading(m, right, CX + m.chest + f.e, f.hem, hemHalf).filter(
        (_, i) => i !== 2 && i !== 3,
      ),
      shade(ellipsePath(CX, Y.neckBase + 50, 30, 6), 0.18, 5),
    ],
    [
      line(body),
      ...trims.map((d) => line(d, 0.25, 0.8)),
      stitch(
        open([pt(CX - hemHalf + 4, f.hem - 7), pt(CX, f.hem - 4), pt(CX + hemHalf - 4, f.hem - 7)]),
      ),
    ],
  );
}

export function tankFlat(fit: string): Drawing {
  const k = fit === 'slim' ? 0 : 1;
  const t = flatTop({
    w: 84 + k * 8,
    len: 262 + k * 10,
    sleeve: 'none',
    sleeveLen: 0,
    sleeveW: 0,
    neck: 'scoop',
  });
  return drawing([region('body', [t.body])], t.shading, t.lineArt, TOP_VB);
}
