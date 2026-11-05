/** v0 shoes: low-top sneakers, chelsea boots, penny loafers. Front view worn, side view flat. */
import { ellipsePath, mirrorX, pt, roundRectPath, smoothPath, type Pt } from './geometry.ts';
import { drawing, legAt, light, line, open, region, shade, stitch, type Drawing } from './kit.ts';
import { Y, legAxis, type Measurements } from './measurements.ts';

const SHOE_VB: [number, number, number, number] = [0, 0, 420, 200];
const SOLE_LIGHT = '#EFEBE3';
const SOLE_DARK = '#2A2420';
const SOLE_BROWN = '#3B2A20';

type ShoeFit = { widen: number; sole: number };
const FITS: Record<string, ShoeFit> = {
  regular: { widen: 0, sole: 8 },
  chunky: { widen: 4, sole: 15 },
};

/** Both feet: right-foot paths mirrored to the left. */
const pair = <T>(d: (mirror: boolean) => T): T[] => [d(false), d(true)];
const mx = (pts: Pt[], mirror: boolean) => (mirror ? mirrorX(pts) : pts);

function foot(m: Measurements, f: ShoeFit) {
  const cx = legAxis(m).ankle;
  const hw = m.ankle + 9 + f.widen;
  const base = Y.sole + 3;
  return { cx, hw, base, soleTop: base - f.sole };
}

// ---------------------------------------------------------------------------

export function sneakersWorn(m: Measurements, fit: string): Drawing {
  const f = FITS[fit]!;
  const { cx, hw, base, soleTop } = foot(m, f);
  const collarY = Y.ankle + 10;
  const upper = (mir: boolean) =>
    smoothPath(
      mx(
        [
          pt(cx - m.ankle - 3, collarY, true),
          pt(cx + m.ankle + 3, collarY, true),
          pt(cx + hw - 2, soleTop - 16),
          pt(cx + hw, soleTop + 1, true),
          pt(cx - hw, soleTop + 1, true),
          pt(cx - hw + 2, soleTop - 16),
        ],
        mir,
      ),
    );
  const sole = (mir: boolean) =>
    roundRectPath(mir ? 400 - cx - hw - 1 : cx - hw - 1, soleTop, (hw + 1) * 2, base - soleTop, 4);
  const toe = (mir: boolean) =>
    smoothPath(
      mx(
        [
          pt(cx - hw + 1, soleTop - 7),
          pt(cx, soleTop - 10),
          pt(cx + hw - 1, soleTop - 7),
          pt(cx + hw, soleTop + 1, true),
          pt(cx - hw, soleTop + 1, true),
        ],
        mir,
      ),
    );
  const lacing = (mir: boolean) => {
    let d = '';
    const top = collarY + 4;
    const bot = soleTop - 14;
    for (let y = top; y < bot; y += 6) {
      const pts = mx([pt(cx - m.ankle + 2, y), pt(cx + m.ankle - 2, y + 3)], mir);
      d += `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}L${pts[1]![0].toFixed(1)} ${pts[1]![1].toFixed(1)}`;
    }
    return d;
  };
  const uppers = pair(upper);
  return drawing(
    [
      region('upper', uppers),
      region('trim', pair(toe)),
      region('sole', pair(sole), { fixedColor: SOLE_LIGHT }),
    ],
    [
      ...pair((mir) =>
        shade(ellipsePath(mir ? 400 - cx : cx, collarY + 4, m.ankle + 2, 4), 0.35, 3),
      ),
      ...pair((mir) =>
        shade(ellipsePath(mir ? 400 - (cx + hw - 5) : cx + hw - 5, soleTop - 10, 5, 14), 0.25, 4),
      ),
      ...pair((mir) =>
        light(ellipsePath(mir ? 400 - (cx - 4) : cx - 4, soleTop - 18, 7, 6), 0.2, 4),
      ),
    ],
    [
      ...uppers.map((d) => line(d, 0.45, 1.1)),
      ...pair(sole).map((d) => line(d, 0.35, 0.9)),
      ...pair(toe).map((d) => stitch(d, 0.3)),
      ...pair(lacing).map((d) => line(d, 0.55, 1.2)),
    ],
  );
}

export function sneakersFlat(fit: string): Drawing {
  const f = FITS[fit]!;
  const s = f.sole * 1.6;
  const one = (dx: number) => {
    const upper = smoothPath([
      pt(dx + 20, 150 - s, true),
      pt(dx + 18, 110),
      pt(dx + 50, 82),
      pt(dx + 92, 74),
      pt(dx + 110, 58),
      pt(dx + 150, 56),
      pt(dx + 168, 80),
      pt(dx + 180, 150 - s, true),
    ]);
    const sole = roundRectPath(dx + 12, 150 - s, 176, s + 10, 6);
    const trim = smoothPath([
      pt(dx + 18, 150 - s, true),
      pt(dx + 20, 126),
      pt(dx + 60, 128),
      pt(dx + 72, 150 - s, true),
    ]);
    const laces = open([pt(dx + 70, 96), pt(dx + 112, 72)]);
    return { upper, sole, trim, laces };
  };
  const a = one(10);
  const b = one(214);
  return drawing(
    [
      region('upper', [a.upper, b.upper]),
      region('trim', [a.trim, b.trim]),
      region('sole', [a.sole, b.sole], { fixedColor: SOLE_LIGHT }),
    ],
    [
      shade(ellipsePath(110, 140 - s, 80, 10), 0.18, 8),
      shade(ellipsePath(314, 140 - s, 80, 10), 0.18, 8),
    ],
    [a.upper, b.upper, a.sole, b.sole]
      .map((d) => line(d, 0.42, 1))
      .concat([
        line(a.laces, 0.5, 6, { dash: [2, 5] }),
        line(b.laces, 0.5, 6, { dash: [2, 5] }),
        stitch(a.trim),
        stitch(b.trim),
      ]),
    SHOE_VB,
  );
}

// ---------------------------------------------------------------------------

export function bootsWorn(m: Measurements, fit: string): Drawing {
  const f = FITS[fit]!;
  const { cx, hw, base, soleTop } = foot(m, f);
  const shaftY = Y.calf + 46;
  const shaft = legAt(m, shaftY);
  const sw = shaft.hw + 5;
  const ankle = m.ankle + 6;
  const upperPts: Pt[] = [
    pt(shaft.cx - sw, shaftY, true),
    pt(shaft.cx + sw, shaftY, true),
    pt(cx + ankle, Y.ankle),
    pt(cx + hw - 1, soleTop - 18),
    pt(cx + hw, soleTop + 1, true),
    pt(cx - hw, soleTop + 1, true),
    pt(cx - hw + 1, soleTop - 18),
    pt(cx - ankle, Y.ankle),
  ];
  const upper = (mir: boolean) => smoothPath(mx(upperPts, mir));
  const panel = (mir: boolean, side: 1 | -1) =>
    smoothPath(
      mx(
        [
          pt(shaft.cx + side * (sw - 1), shaftY + 2),
          pt(shaft.cx + side * (sw - 9), shaftY + 2),
          pt(cx + side * (ankle - 6), Y.ankle + 4),
          pt(cx + side * (ankle - 1), Y.ankle + 6),
        ],
        mir,
      ),
    );
  const sole = (mir: boolean) =>
    roundRectPath(mir ? 400 - cx - hw - 1 : cx - hw - 1, soleTop, (hw + 1) * 2, base - soleTop, 3);
  return drawing(
    [
      region('upper', pair(upper)),
      region('panel', [...pair((mir) => panel(mir, 1)), ...pair((mir) => panel(mir, -1))]),
      region('sole', pair(sole), { fixedColor: SOLE_DARK }),
    ],
    [
      ...pair((mir) =>
        shade(
          smoothPath(
            mx(
              [
                pt(cx + ankle - 2, Y.ankle - 40),
                pt(cx + ankle + 2, Y.ankle),
                pt(cx + hw - 2, soleTop - 10),
                pt(cx + hw - 12, soleTop - 10),
                pt(cx + ankle - 12, Y.ankle),
              ],
              mir,
            ),
          ),
          0.3,
          6,
        ),
      ),
      ...pair((mir) =>
        light(ellipsePath(mir ? 400 - (cx - 5) : cx - 5, soleTop - 16, 8, 6), 0.22, 4),
      ),
      ...pair((mir) =>
        light(ellipsePath(mir ? 400 - (shaft.cx - 6) : shaft.cx - 6, shaftY + 40, 4, 22), 0.14, 5),
      ),
    ],
    [
      ...pair(upper).map((d) => line(d, 0.45, 1.1)),
      ...pair(sole).map((d) => line(d, 0.3, 0.9)),
      ...pair((mir) =>
        smoothPath(
          mx(
            [
              pt(shaft.cx - 4, shaftY - 8, true),
              pt(shaft.cx + 4, shaftY - 8, true),
              pt(shaft.cx + 4, shaftY + 4, true),
              pt(shaft.cx - 4, shaftY + 4, true),
            ],
            mir,
          ),
        ),
      ).map((d) => line(d, 0.45, 1)),
      ...pair((mir) =>
        open(mx([pt(cx - hw + 3, soleTop - 4), pt(cx + hw - 3, soleTop - 4)], mir)),
      ).map((d) => stitch(d, 0.3)),
    ],
  );
}

export function bootsFlat(fit: string): Drawing {
  const f = FITS[fit]!;
  const s = f.sole * 1.5;
  const one = (dx: number) => {
    const upper = smoothPath([
      pt(dx + 24, 150 - s, true),
      pt(dx + 30, 60),
      pt(dx + 34, 12, true),
      pt(dx + 92, 12, true),
      pt(dx + 96, 74),
      pt(dx + 150, 96),
      pt(dx + 182, 124),
      pt(dx + 184, 150 - s, true),
    ]);
    const panel = smoothPath([pt(dx + 58, 14), pt(dx + 82, 14), pt(dx + 78, 92), pt(dx + 62, 92)]);
    const sole = roundRectPath(dx + 18, 150 - s, 172, s + 8, 4);
    return { upper, panel, sole };
  };
  const a = one(8);
  const b = one(212);
  return drawing(
    [
      region('upper', [a.upper, b.upper]),
      region('panel', [a.panel, b.panel]),
      region('sole', [a.sole, b.sole], { fixedColor: SOLE_DARK }),
    ],
    [
      shade(ellipsePath(120, 120, 60, 18), 0.18, 10),
      shade(ellipsePath(324, 120, 60, 18), 0.18, 10),
    ],
    [a.upper, b.upper, a.panel, b.panel, a.sole, b.sole].map((d) => line(d, 0.42, 1)),
    SHOE_VB,
  );
}

// ---------------------------------------------------------------------------

export function loafersWorn(m: Measurements, fit: string): Drawing {
  const f = FITS[fit]!;
  const { cx, hw, base, soleTop } = foot(m, f);
  const topY = soleTop - 30;
  const upper = (mir: boolean) =>
    smoothPath(
      mx(
        [
          pt(cx - hw + 3, topY, true),
          pt(cx, topY + 5),
          pt(cx + hw - 3, topY, true),
          pt(cx + hw, soleTop + 1, true),
          pt(cx - hw, soleTop + 1, true),
        ],
        mir,
      ),
    );
  const strap = (mir: boolean) =>
    smoothPath(
      mx(
        [
          pt(cx - hw + 3, topY + 7, true),
          pt(cx + hw - 3, topY + 7, true),
          pt(cx + hw - 2, topY + 15, true),
          pt(cx - hw + 2, topY + 15, true),
        ],
        mir,
      ),
    );
  const sole = (mir: boolean) =>
    roundRectPath(mir ? 400 - cx - hw - 1 : cx - hw - 1, soleTop, (hw + 1) * 2, base - soleTop, 3);
  return drawing(
    [
      region('upper', pair(upper)),
      region('strap', pair(strap)),
      region('sole', pair(sole), { fixedColor: SOLE_BROWN }),
    ],
    [
      ...pair((mir) => shade(ellipsePath(mir ? 400 - cx : cx, topY + 3, hw - 5, 3), 0.3, 2)),
      ...pair((mir) =>
        light(ellipsePath(mir ? 400 - (cx - 4) : cx - 4, soleTop - 8, 9, 4), 0.25, 3),
      ),
    ],
    [
      ...pair(upper).map((d) => line(d, 0.45, 1.1)),
      ...pair(strap).map((d) => line(d, 0.4, 0.9)),
      ...pair((mir) =>
        smoothPath(
          mx(
            [
              pt(cx - 4, topY + 9, true),
              pt(cx + 4, topY + 9, true),
              pt(cx + 4, topY + 13, true),
              pt(cx - 4, topY + 13, true),
            ],
            mir,
          ),
        ),
      ).map((d) => line(d, 0.6, 0.8)),
      ...pair(sole).map((d) => line(d, 0.3, 0.9)),
    ],
  );
}

export function loafersFlat(fit: string): Drawing {
  const f = FITS[fit]!;
  const s = f.sole * 1.5;
  const one = (dx: number) => {
    const upper = smoothPath([
      pt(dx + 20, 150 - s, true),
      pt(dx + 22, 104),
      pt(dx + 70, 98),
      pt(dx + 120, 92),
      pt(dx + 160, 104),
      pt(dx + 184, 150 - s, true),
    ]);
    const strap = smoothPath([
      pt(dx + 92, 96, true),
      pt(dx + 140, 94, true),
      pt(dx + 146, 108, true),
      pt(dx + 90, 112, true),
    ]);
    const sole = roundRectPath(dx + 14, 150 - s, 176, s + 8, 4);
    return { upper, strap, sole };
  };
  const a = one(8);
  const b = one(212);
  return drawing(
    [
      region('upper', [a.upper, b.upper]),
      region('strap', [a.strap, b.strap]),
      region('sole', [a.sole, b.sole], { fixedColor: SOLE_BROWN }),
    ],
    [shade(ellipsePath(110, 130, 70, 10), 0.16, 8), shade(ellipsePath(314, 130, 70, 10), 0.16, 8)],
    [a.upper, b.upper, a.strap, b.strap, a.sole, b.sole].map((d) => line(d, 0.42, 1)),
    SHOE_VB,
  );
}
