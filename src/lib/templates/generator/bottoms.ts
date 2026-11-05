/** v0 bottoms: cargo pants, straight jeans, chinos. */
import { flatPants, pocketRect, PANTS_VB } from './flat.ts';
import { ellipsePath, lerp, mirrorX, pt, roundRectPath, smoothPath, type Pt } from './geometry.ts';
import {
  both,
  dot,
  drawing,
  fold,
  light,
  line,
  open,
  region,
  shade,
  stitch,
  torsoHalf,
  legAt,
  type Drawing,
} from './kit.ts';
import { CX, Y, type Measurements } from './measurements.ts';

const RIVET = '#B08D57';
const WAIST_Y = 424;
const BAND = 16;

type LegFit = {
  /** Extra half-width at thigh and knee. */
  thigh: number;
  knee: number;
  /** Hem half-width: `taper` = follow the ankle, otherwise knee width + this. */
  hem: number | 'taper';
  hemY: number;
  /** Extra drop of the crotch seam. */
  drop: number;
};

type Pants = {
  outline: string;
  right: Pt[];
  waistHalf: number;
  hemHalf: number;
  hemCx: number;
  kneeCx: number;
  kneeHalf: number;
  band: string;
};

/** Trouser outline over both legs plus the waistband. */
function pants(m: Measurements, f: LegFit): Pants {
  const waistHalf = torsoHalf(m, WAIST_Y) + 3;
  const hipHalf = m.hip + 5 + f.thigh * 0.4;
  const thigh = legAt(m, Y.thigh);
  const knee = legAt(m, Y.knee);
  const calf = legAt(m, Y.calf);
  const hemLeg = legAt(m, Math.min(f.hemY, Y.ankle));
  const thighHalf = thigh.hw + f.thigh;
  const kneeHalf = knee.hw + f.knee;
  const hemHalf = f.hem === 'taper' ? hemLeg.hw + 9 : knee.hw + f.knee + f.hem;
  const calfHalf = Math.max(calf.hw + 3, lerp(kneeHalf, hemHalf, 0.4));
  const right: Pt[] = [
    pt(CX + waistHalf, WAIST_Y, true),
    pt(CX + hipHalf - 2, Y.hip - 10),
    pt(CX + hipHalf, Y.crotch),
    pt(thigh.cx + thighHalf, Y.thigh),
    pt(knee.cx + kneeHalf, Y.knee),
    pt(calf.cx + calfHalf, Y.calf),
    pt(hemLeg.cx + hemHalf, f.hemY, true),
    pt(hemLeg.cx - hemHalf, f.hemY, true),
    pt(calf.cx - calfHalf, Y.calf),
    pt(knee.cx - kneeHalf, Y.knee),
    pt(Math.max(CX + 4, thigh.cx - thighHalf), Y.thigh),
    pt(CX + 4, Y.crotch + 14 + f.drop),
  ];
  const outline = smoothPath([
    ...right,
    pt(CX, Y.crotch + 8 + f.drop, true),
    ...mirrorX(right).reverse(),
  ]);
  const bandHalf = waistHalf + 1;
  const band = smoothPath([
    pt(CX - bandHalf, WAIST_Y, true),
    pt(CX + bandHalf, WAIST_Y, true),
    pt(CX + bandHalf + 1.5, WAIST_Y + BAND, true),
    pt(CX - bandHalf - 1.5, WAIST_Y + BAND, true),
  ]);
  return { outline, right, waistHalf, hemHalf, hemCx: hemLeg.cx, kneeCx: knee.cx, kneeHalf, band };
}

/** Shading every pair of trousers shares. */
function pantsShading(m: Measurements, p: Pants, f: LegFit) {
  const outer = p.right.slice(2, 7);
  const inner = p.right.slice(7, 11);
  return [
    shade(smoothPath([...outer, ...outer.map((q) => pt(q[0] - 14, q[1])).reverse()]), 0.28, 8),
    shade(
      smoothPath([
        ...mirrorX(outer),
        ...mirrorX(outer)
          .map((q) => pt(q[0] + 10, q[1]))
          .reverse(),
      ]),
      0.14,
      8,
    ),
    shade(smoothPath([...inner, ...inner.map((q) => pt(q[0] + 10, q[1])).reverse()]), 0.24, 7),
    shade(
      smoothPath([
        ...mirrorX(inner),
        ...mirrorX(inner)
          .map((q) => pt(q[0] - 10, q[1]))
          .reverse(),
      ]),
      0.24,
      7,
    ),
    shade(
      smoothPath([
        pt(CX - 18, Y.crotch - 30),
        pt(CX + 18, Y.crotch - 30),
        pt(CX + 6, Y.crotch + 30 + f.drop),
        pt(CX - 6, Y.crotch + 30 + f.drop),
      ]),
      0.3,
      9,
    ),
    shade(ellipsePath(CX, WAIST_Y + BAND + 3, p.waistHalf, 4), 0.25, 3),
    // Knee and hem folds.
    ...both((s) =>
      shade(ellipsePath(CX + s * (p.kneeCx - CX), Y.knee - 6, p.kneeHalf * 0.7, 4), 0.14, 4),
    ),
    ...both((s) =>
      shade(ellipsePath(CX + s * (p.hemCx - CX), f.hemY - 22, p.hemHalf * 0.8, 4), 0.14, 4),
    ),
    ...both((s) =>
      shade(ellipsePath(CX + s * (p.hemCx - CX), f.hemY - 10, p.hemHalf * 0.7, 3), 0.12, 3),
    ),
    // Thigh highlight.
    light(ellipsePath(2 * CX - (p.kneeCx + 2), Y.thigh - 6, 10, 70), 0.14, 12),
    light(ellipsePath(p.kneeCx - 2, Y.thigh - 6, 8, 60), 0.07, 12),
  ];
}

/** Belt loops, fly and pockets every pair shares. */
function pantsDetails(p: Pants, opts: { pocket: 'scoop' | 'slant' }) {
  const loops = [-0.92, -0.45, 0.45, 0.92].map((k) => {
    const x = CX + k * p.waistHalf;
    return line(roundRectPath(x - 2.5, WAIST_Y - 2, 5, BAND + 4, 1.5), 0.4, 0.9);
  });
  const pocket = (s: 1 | -1) =>
    opts.pocket === 'scoop'
      ? open([
          pt(CX + s * (p.waistHalf - 30), WAIST_Y + BAND),
          pt(CX + s * (p.waistHalf - 16), WAIST_Y + BAND + 22),
          pt(CX + s * (p.waistHalf + 2), WAIST_Y + BAND + 30),
        ])
      : open([
          pt(CX + s * (p.waistHalf - 22), WAIST_Y + BAND),
          pt(CX + s * (p.waistHalf + 3), WAIST_Y + BAND + 44),
        ]);
  return [
    line(p.outline),
    line(p.band, 0.4, 1),
    ...loops,
    ...both((s) => line(pocket(s), 0.42, 1.1)),
    stitch(open([pt(CX - 2, WAIST_Y + BAND), pt(CX - 2, Y.crotch - 12)]), 0.4),
    stitch(
      open([
        pt(CX - 2, WAIST_Y + BAND + 2),
        pt(CX + 12, WAIST_Y + BAND + 2),
        pt(CX + 12, Y.crotch - 26),
        pt(CX - 1, Y.crotch - 10),
      ]),
      0.35,
    ),
    dot(CX, WAIST_Y + BAND / 2, 3, RIVET, 0.95),
  ];
}

const hemStitches = (p: Pants, hemY: number) =>
  both((s) =>
    stitch(
      open([
        pt(CX + s * (p.hemCx - CX) - p.hemHalf + 2, hemY - 6),
        pt(CX + s * (p.hemCx - CX) + p.hemHalf - 2, hemY - 6),
      ]),
    ),
  );

// ---------------------------------------------------------------------------

const JEANS: Record<string, LegFit> = {
  slim: { thigh: 4, knee: 4, hem: 'taper', hemY: Y.ankle + 12, drop: 0 },
  straight: { thigh: 7, knee: 9, hem: 0, hemY: Y.ankle + 16, drop: 2 },
  relaxed: { thigh: 13, knee: 15, hem: 3, hemY: Y.ankle + 18, drop: 8 },
};

export function jeansWorn(m: Measurements, fit: string): Drawing {
  const f = JEANS[fit]!;
  const p = pants(m, f);
  return drawing(
    [region('body', [p.outline]), region('waistband', [p.band])],
    [
      ...pantsShading(m, p, f),
      // Whiskers.
      ...both((s) =>
        shade(open([pt(CX + s * 12, Y.crotch - 14), pt(CX + s * 34, Y.crotch - 24)]), 0.18, 2.5),
      ),
      ...both((s) =>
        shade(open([pt(CX + s * 10, Y.crotch - 2), pt(CX + s * 30, Y.crotch - 8)]), 0.14, 2.5),
      ),
    ],
    [
      ...pantsDetails(p, { pocket: 'scoop' }),
      line(roundRectPath(CX + p.waistHalf - 30, WAIST_Y + BAND + 4, 14, 12, 2), 0.3, 0.8),
      ...both((s) => dot(CX + s * (p.waistHalf - 2), WAIST_Y + BAND + 28, 1.8, RIVET, 0.95)),
      ...both((s) =>
        stitch(
          open(
            p.right
              .slice(2, 7)
              .map((q) => (s > 0 ? pt(q[0] - 3, q[1]) : pt(2 * CX - q[0] + 3, q[1]))),
          ),
          0.35,
          { color: '#C9A13B' },
        ),
      ),
      ...hemStitches(p, f.hemY),
    ],
  );
}

export function jeansFlat(fit: string): Drawing {
  const k = { slim: 0, straight: 1, relaxed: 2 }[fit] ?? 1;
  const fp = flatPants({
    waistW: 70,
    hipW: 80 + k * 4,
    hemW: 18 + k * 4,
    len: 440,
    gap: 6 + k * 2,
  });
  const band = pocketRect(90, fp.waistY, 140, 16, 3);
  return drawing(
    [region('body', [fp.body]), region('waistband', [band])],
    [
      shade(ellipsePath(160, fp.crotchY, 14, 40), 0.22, 8),
      fold(120, fp.crotchY + 140, 90, 0.12),
      fold(200, fp.crotchY + 150, 90, 0.12),
    ],
    [
      line(fp.body),
      line(band, 0.4, 1),
      ...both((s) =>
        line(
          open([
            pt(160 + s * 40, fp.waistY + 16),
            pt(160 + s * 58, fp.waistY + 40),
            pt(160 + s * 76, fp.waistY + 48),
          ]),
          0.4,
          1,
        ),
      ),
      stitch(open([pt(158, fp.waistY + 16), pt(158, fp.crotchY - 10)])),
      dot(160, fp.waistY + 8, 3, RIVET, 0.95),
    ],
    PANTS_VB,
  );
}

// ---------------------------------------------------------------------------

const CARGO: Record<string, LegFit> = {
  regular: { thigh: 10, knee: 11, hem: -1, hemY: Y.ankle + 14, drop: 4 },
  relaxed: { thigh: 16, knee: 17, hem: 2, hemY: Y.ankle + 16, drop: 10 },
};

export function cargoWorn(m: Measurements, fit: string): Drawing {
  const f = CARGO[fit]!;
  const p = pants(m, f);
  const thigh = legAt(m, Y.thigh + 20);
  const outerX = thigh.cx + thigh.hw + f.thigh;
  const pk = (s: 1 | -1) => {
    const x = s > 0 ? outerX - 34 : 2 * CX - outerX + 2;
    return [
      roundRectPath(x, Y.thigh - 8, 32, 64, 4),
      roundRectPath(x - 1, Y.thigh - 14, 34, 16, 3),
    ];
  };
  const pockets = [...pk(1), ...pk(-1)];
  return drawing(
    [region('body', [p.outline]), region('waistband', [p.band]), region('pockets', pockets)],
    [
      ...pantsShading(m, p, f),
      ...both((s) => shade(ellipsePath(CX + s * (outerX - 18 - CX), Y.thigh + 2, 15, 3), 0.25, 2)),
      ...both((s) => fold(CX + s * (p.kneeCx - CX + 6), Y.knee + 50, 30, 0.14)),
    ],
    [
      ...pantsDetails(p, { pocket: 'slant' }),
      ...pockets.map((d) => line(d, 0.4, 1)),
      ...both((s) => dot(CX + s * (outerX - 18 - CX), Y.thigh - 6, 2.4, '#3A3A3C', 0.8)),
      ...both((s) =>
        line(
          open([
            pt(CX + s * (p.kneeCx - CX) - p.kneeHalf + 2, Y.knee + 6),
            pt(CX + s * (p.kneeCx - CX), Y.knee + 12),
            pt(CX + s * (p.kneeCx - CX) + p.kneeHalf - 2, Y.knee + 6),
          ]),
          0.3,
          1,
        ),
      ),
      ...hemStitches(p, f.hemY),
    ],
  );
}

export function cargoFlat(fit: string): Drawing {
  const k = fit === 'relaxed' ? 2 : 1;
  const fp = flatPants({
    waistW: 72,
    hipW: 86 + k * 4,
    hemW: 22 + k * 3,
    len: 440,
    gap: 8 + k * 2,
  });
  const band = pocketRect(88, fp.waistY, 144, 16, 3);
  const pockets = [
    pocketRect(244 + k * 2, 230, 34, 70),
    pocketRect(42 - k * 2, 230, 34, 70),
    pocketRect(242 + k * 2, 222, 38, 16),
    pocketRect(40 - k * 2, 222, 38, 16),
  ];
  return drawing(
    [region('body', [fp.body]), region('waistband', [band]), region('pockets', pockets)],
    [
      shade(ellipsePath(160, fp.crotchY, 14, 40), 0.22, 8),
      fold(110, fp.crotchY + 160, 80, 0.12),
      fold(210, fp.crotchY + 160, 80, 0.12),
    ],
    [
      line(fp.body),
      line(band, 0.4, 1),
      ...pockets.map((d) => line(d, 0.4, 1)),
      stitch(open([pt(158, fp.waistY + 16), pt(158, fp.crotchY - 10)])),
    ],
    PANTS_VB,
  );
}

// ---------------------------------------------------------------------------

const CHINOS: Record<string, LegFit> = {
  slim: { thigh: 5, knee: 5, hem: 'taper', hemY: Y.ankle - 4, drop: 0 },
  regular: { thigh: 8, knee: 8, hem: -2, hemY: Y.ankle + 4, drop: 2 },
};

export function chinosWorn(m: Measurements, fit: string): Drawing {
  const f = CHINOS[fit]!;
  const p = pants(m, f);
  return drawing(
    [region('body', [p.outline]), region('waistband', [p.band])],
    pantsShading(m, p, f),
    [
      ...pantsDetails(p, { pocket: 'slant' }),
      ...both((s) =>
        line(
          open([
            pt(CX + s * (legAt(m, Y.crotch + 30).cx - CX), Y.crotch + 30),
            pt(CX + s * (p.kneeCx - CX), Y.knee),
            pt(CX + s * (p.hemCx - CX), f.hemY - 4),
          ]),
          0.12,
          1,
        ),
      ),
      ...hemStitches(p, f.hemY),
    ],
  );
}

export function chinosFlat(fit: string): Drawing {
  const k = fit === 'regular' ? 1 : 0;
  const fp = flatPants({
    waistW: 70,
    hipW: 80 + k * 4,
    hemW: 18 + k * 3,
    len: 420,
    gap: 6 + k * 2,
  });
  const band = pocketRect(90, fp.waistY, 140, 16, 3);
  return drawing(
    [region('body', [fp.body]), region('waistband', [band])],
    [
      shade(ellipsePath(160, fp.crotchY, 14, 40), 0.22, 8),
      fold(118, fp.crotchY + 150, 90, 0.1),
      fold(202, fp.crotchY + 150, 90, 0.1),
    ],
    [
      line(fp.body),
      line(band, 0.4, 1),
      ...both((s) =>
        line(open([pt(160 + s * 44, fp.waistY + 16), pt(160 + s * 72, fp.waistY + 60)]), 0.4, 1),
      ),
      stitch(open([pt(158, fp.waistY + 16), pt(158, fp.crotchY - 10)])),
    ],
    PANTS_VB,
  );
}
