/** v0 accessories: backpack, watch, chain necklace, sunglasses, cap. */
import { ellipsePath, mirrorX, pt, roundRectPath, smoothPath, type Pt } from './geometry.ts';
import {
  armAt,
  both,
  dot,
  drawing,
  light,
  line,
  open,
  region,
  shade,
  stitch,
  type Drawing,
} from './kit.ts';
import { CX, Y, type Measurements } from './measurements.ts';

const METAL = '#B9B4AA';
const FACE = '#F4F1E8';
const LENS = '#1F1C1A';
const HARDWARE = '#3A3A3C';

// ---------------------------------------------------------------------------
// Backpack: worn on the back, so the bag shows behind the body and the straps in front.
// ---------------------------------------------------------------------------

export function backpackWorn(m: Measurements): Drawing {
  const half = Math.max(m.shoulder * 0.78, m.waist + 14);
  const bag = roundRectPath(CX - half, Y.neckBase - 10, half * 2, 270, 34);
  const handle = smoothPath([
    pt(CX - 18, Y.neckBase - 8),
    pt(CX - 16, Y.neckBase - 30),
    pt(CX + 16, Y.neckBase - 30),
    pt(CX + 18, Y.neckBase - 8),
    pt(CX + 10, Y.neckBase - 8),
    pt(CX + 9, Y.neckBase - 22),
    pt(CX - 9, Y.neckBase - 22),
    pt(CX - 10, Y.neckBase - 8),
  ]);
  const strapCenter: Pt[] = [
    pt(CX + m.neck + 22, Y.neckBase - 2),
    pt(CX + m.shoulder * 0.66, Y.shoulder + 26),
    pt(CX + m.chest * 0.86, Y.armpit + 44),
    pt(CX + m.chest + 4, Y.armpit + 100),
  ];
  const strap = (pts: Pt[]) =>
    smoothPath([
      ...pts.map((p) => pt(p[0] - 9, p[1])),
      ...pts.map((p) => pt(p[0] + 9, p[1])).reverse(),
    ]);
  const straps = [strap(strapCenter), strap(mirrorX(strapCenter))];
  const buckleY = Y.armpit + 52;
  const buckle = (s: 1 | -1) => roundRectPath(CX + s * m.chest * 0.88 - 11, buckleY - 5, 22, 10, 2);
  return drawing(
    [region('body', [handle, bag], { layer: 'back' }), region('straps', straps)],
    [shade(bag, 0.25, 10, { layer: 'back' }), ...straps.map((d) => shade(d, 0.12, 4))],
    [
      line(bag, 0.4, 1.1, { layer: 'back' }),
      line(handle, 0.4, 1, { layer: 'back' }),
      ...straps.map((d) => line(d, 0.45, 1.1)),
      ...both((s) => ({ d: buckle(s), color: HARDWARE, opacity: 0.9 })),
      ...straps.map((d) => stitch(d, 0.25)),
    ],
  );
}

export function backpackFlat(): Drawing {
  const body = roundRectPath(40, 50, 220, 290, 60);
  const pocket = roundRectPath(70, 200, 160, 120, 26);
  const handle = smoothPath([
    pt(120, 54),
    pt(124, 22),
    pt(176, 22),
    pt(180, 54),
    pt(168, 54),
    pt(166, 34),
    pt(134, 34),
    pt(132, 54),
  ]);
  const straps = [roundRectPath(22, 90, 20, 200, 8), roundRectPath(258, 90, 20, 200, 8)];
  return drawing(
    [region('straps', straps), region('body', [handle, body, pocket])],
    [
      shade(ellipsePath(150, 330, 110, 18), 0.2, 10),
      shade(ellipsePath(150, 206, 76, 6), 0.25, 4),
      light(ellipsePath(110, 120, 40, 50), 0.12, 18),
    ],
    [
      line(body),
      line(pocket, 0.4, 1),
      line(handle, 0.4, 1),
      ...straps.map((d) => line(d, 0.4, 1)),
      line(open([pt(84, 214), pt(216, 214)]), 0.8, 1.6, { color: HARDWARE }),
      line(open([pt(64, 80), pt(150, 64), pt(236, 80)]), 0.8, 1.6, { color: HARDWARE }),
      stitch(pocket, 0.25),
    ],
    [0, 0, 300, 360],
  );
}

// ---------------------------------------------------------------------------
// Watch: on the figure's left wrist (viewer's right).
// ---------------------------------------------------------------------------

export function watchWorn(m: Measurements): Drawing {
  const y = Y.wrist - 12;
  const a = armAt(m, y);
  const strap = roundRectPath(a.cx - a.hw - 2, y - 6, (a.hw + 2) * 2, 12, 4);
  const r = Math.max(7, a.hw * 0.75);
  return drawing(
    [
      region('strap', [strap]),
      region('case', [ellipsePath(a.cx, y, r + 2, r + 2)], { fixedColor: METAL }),
      region('face', [ellipsePath(a.cx, y, r, r)], { fixedColor: FACE }),
    ],
    [
      shade(ellipsePath(a.cx + 2, y + 3, r, r), 0.2, 2),
      light(ellipsePath(a.cx - 2, y - 3, r * 0.5, r * 0.35), 0.4, 1.5),
    ],
    [
      line(strap, 0.4, 0.8),
      line(ellipsePath(a.cx, y, r + 2, r + 2), 0.5, 0.7),
      line(open([pt(a.cx, y), pt(a.cx, y - r * 0.65)]), 0.8, 0.9),
      line(open([pt(a.cx, y), pt(a.cx + r * 0.5, y)]), 0.8, 0.9),
    ],
  );
}

export function watchFlat(): Drawing {
  const strap = roundRectPath(42, 10, 36, 280, 14);
  return drawing(
    [
      region('strap', [strap]),
      region('case', [ellipsePath(60, 150, 34, 34)], { fixedColor: METAL }),
      region('face', [ellipsePath(60, 150, 28, 28)], { fixedColor: FACE }),
    ],
    [shade(strap, 0.1, 4), light(ellipsePath(52, 140, 12, 8), 0.4, 3)],
    [
      line(strap, 0.4, 1),
      line(ellipsePath(60, 150, 34, 34), 0.5, 1),
      line(open([pt(60, 150), pt(60, 130)]), 0.8, 1.6),
      line(open([pt(60, 150), pt(74, 150)]), 0.8, 1.6),
      ...[60, 80, 220, 240].map((yy) => dot(60, yy, 2.5, HARDWARE, 0.5)),
      stitch(roundRectPath(46, 14, 28, 272, 12), 0.3),
    ],
    [0, 0, 120, 300],
  );
}

// ---------------------------------------------------------------------------
// Chain necklace
// ---------------------------------------------------------------------------

export function chainWorn(m: Measurements): Drawing {
  const curve: Pt[] = [
    pt(CX - m.neck - 3, Y.neckBase - 6),
    pt(CX - m.neck + 2, Y.neckBase + 16),
    pt(CX, Y.neckBase + 34),
    pt(CX + m.neck - 2, Y.neckBase + 16),
    pt(CX + m.neck + 3, Y.neckBase - 6),
  ];
  const chain = smoothPath([...curve, ...curve.map((p) => pt(p[0], p[1] + 3)).reverse()]);
  return drawing(
    [region('chain', [chain])],
    [light(chain, 0.3, 1)],
    [line(open(curve.map((p) => pt(p[0], p[1] + 1.5))), 0.5, 1.2, { dash: [2.5, 2] })],
  );
}

export function chainFlat(): Drawing {
  const outer = ellipsePath(130, 110, 100, 84);
  // Inner ellipse wound the other way so the ring has a hole under non-zero fill.
  const inner = 'M34 110A96 80 0 1 1 226 110A96 80 0 1 1 34 110Z';
  return drawing(
    [region('chain', [`${outer}${inner}`])],
    [light(outer, 0.25, 2)],
    [
      line(ellipsePath(130, 110, 98, 82), 0.5, 1.6, { dash: [4, 3] }),
      { d: roundRectPath(122, 188, 16, 10, 3), color: '#8C857A', opacity: 1 },
    ],
    [0, 0, 260, 220],
  );
}

// ---------------------------------------------------------------------------
// Sunglasses
// ---------------------------------------------------------------------------

export function sunglassesWorn(): Drawing {
  const y = Y.headCy - 4;
  const lens = (s: 1 | -1) => roundRectPath(CX + s * 17 - 14, y - 8, 28, 17, 7);
  const frame = (s: 1 | -1) => roundRectPath(CX + s * 17 - 16, y - 10, 32, 21, 8);
  const bridge = smoothPath([
    pt(CX - 4, y - 5),
    pt(CX, y - 8),
    pt(CX + 4, y - 5),
    pt(CX + 4, y - 2),
    pt(CX, y - 5),
    pt(CX - 4, y - 2),
  ]);
  return drawing(
    [
      region('frame', [frame(1), frame(-1), bridge]),
      region('lenses', [lens(1), lens(-1)], { fixedColor: LENS }),
    ],
    both((s) =>
      light(
        smoothPath([
          pt(CX + s * 17 - 10, y - 4),
          pt(CX + s * 17 - 2, y - 7),
          pt(CX + s * 17 + 2, y - 5),
          pt(CX + s * 17 - 8, y + 2),
        ]),
        0.35,
        1.5,
      ),
    ),
    [
      ...both((s) => line(frame(s), 0.5, 0.8)),
      ...both((s) => line(open([pt(CX + s * 33, y - 4), pt(CX + s * 38, y - 2)]), 0.7, 2)),
    ],
  );
}

export function sunglassesFlat(): Drawing {
  const lens = (s: 1 | -1) => roundRectPath(150 + s * 62 - 52, 34, 104, 62, 26);
  const frame = (s: 1 | -1) => roundRectPath(150 + s * 62 - 58, 28, 116, 74, 30);
  const bridge = smoothPath([
    pt(134, 44),
    pt(150, 36),
    pt(166, 44),
    pt(166, 54),
    pt(150, 46),
    pt(134, 54),
  ]);
  return drawing(
    [
      region('frame', [frame(1), frame(-1), bridge]),
      region('lenses', [lens(1), lens(-1)], { fixedColor: LENS }),
    ],
    both((s) =>
      light(
        smoothPath([
          pt(150 + s * 62 - 36, 50),
          pt(150 + s * 62 - 8, 40),
          pt(150 + s * 62, 46),
          pt(150 + s * 62 - 30, 70),
        ]),
        0.3,
        3,
      ),
    ),
    both((s) => line(frame(s), 0.5, 1.2)),
    [0, 0, 300, 120],
  );
}

// ---------------------------------------------------------------------------
// Cap
// ---------------------------------------------------------------------------

export function capWorn(): Drawing {
  const crownR: Pt[] = [pt(CX + 22, 32), pt(CX + 40, 50), pt(CX + 45, 80, true)];
  const crown = smoothPath([pt(CX, 27), ...crownR, ...mirrorX(crownR).reverse()]);
  const brim = smoothPath([
    pt(CX - 46, 78, true),
    pt(CX, 76),
    pt(CX + 46, 78, true),
    pt(CX + 52, 90),
    pt(CX, 100),
    pt(CX - 52, 90),
  ]);
  return drawing(
    [region('crown', [crown, ellipsePath(CX, 28, 4, 3)]), region('brim', [brim])],
    [
      shade(ellipsePath(CX + 26, 60, 18, 26), 0.22, 8),
      shade(ellipsePath(CX, 82, 44, 4), 0.3, 3),
      light(ellipsePath(CX - 16, 44, 14, 9), 0.18, 6),
      shade(ellipsePath(CX, 96, 40, 4), 0.2, 3),
    ],
    [
      line(crown),
      line(brim),
      line(open([pt(CX, 28), pt(CX, 77)]), 0.3, 1),
      ...both((s) =>
        line(open([pt(CX + s * 4, 29), pt(CX + s * 26, 50), pt(CX + s * 32, 78)]), 0.25, 1),
      ),
      ...both((s) => dot(CX + s * 16, 52, 1.6)),
      stitch(open([pt(CX - 44, 86), pt(CX, 92), pt(CX + 44, 86)]), 0.3),
    ],
  );
}

export function capFlat(): Drawing {
  const crown = smoothPath([
    pt(40, 140, true),
    pt(48, 80),
    pt(100, 36),
    pt(160, 30),
    pt(200, 60),
    pt(214, 140, true),
  ]);
  const brim = smoothPath([
    pt(200, 128, true),
    pt(250, 132),
    pt(290, 152),
    pt(270, 162),
    pt(214, 150, true),
  ]);
  return drawing(
    [region('crown', [crown]), region('brim', [brim])],
    [
      shade(ellipsePath(170, 100, 30, 40), 0.2, 10),
      light(ellipsePath(96, 70, 26, 16), 0.16, 8),
      shade(ellipsePath(240, 150, 30, 5), 0.2, 4),
    ],
    [
      line(crown),
      line(brim),
      line(open([pt(130, 32), pt(140, 140)]), 0.3, 1),
      line(open([pt(80, 50), pt(90, 140)]), 0.25, 1),
      dot(132, 32, 5, '#2A2420', 0.5),
      stitch(open([pt(44, 132), pt(210, 132)]), 0.3),
    ],
    [0, 0, 300, 180],
  );
}
