/**
 * v0 mannequin body templates: a faceless fashion mannequin, one region (`skin`) painted with the
 * chosen skin tone, soft multiply shading and a light outline.
 */
import type { TemplateInput } from '../format.ts';
import { armRight, headOutline, legRight, torsoAndLegsOutline, torsoRight } from './bodyShape.ts';
import { bandPath, ellipsePath, mirrorX, pt, smoothPath, type Pt } from './geometry.ts';
import {
  CX,
  HEAD,
  Y,
  legAxis,
  measurementsFor,
  type GenBuild,
  type GenPresentation,
} from './measurements.ts';

const VIEWBOX: [number, number, number, number] = [0, 0, 400, 1000];
const INK = '#3B2F28';

const inward = (pts: readonly Pt[], dx: number): Pt[] => pts.map((p) => pt(p[0] - dx, p[1]));

export function bodyTemplate(presentation: GenPresentation, build: GenBuild): TemplateInput {
  const m = measurementsFor(presentation, build);
  const outline = torsoAndLegsOutline(m);
  const torso = smoothPath(outline);
  // Outline stroke without the neck-top closing segment (it would show across the chin).
  const torsoLine = smoothPath(outline.slice(1, -1), false);
  const armR = smoothPath(armRight(m));
  const armL = smoothPath(mirrorX(armRight(m)));
  const head = smoothPath(headOutline());
  const earR = ellipsePath(CX + HEAD.rx - 1, Y.headCy + 6, 6, 11);
  const earL = ellipsePath(CX - HEAD.rx + 1, Y.headCy + 6, 6, 11);

  // Torso side edge from armpit to hip, for shadow bands.
  const side = torsoRight(m).slice(5);
  const leg = legRight(m, 0, false);
  const legOuter = leg.slice(0, 5);
  const legInner = leg.slice(5, 9);
  const arm = armRight(m, 0, false);
  const armOuter = arm.slice(1, 6);
  const armInner = arm.slice(6, 10);
  const a = legAxis(m);

  const shade = (d: string, opacity: number, blur: number, color = '#707070') => ({
    d,
    color,
    opacity,
    blur,
  });
  const light = (d: string, opacity: number, blur: number) => ({
    d,
    color: '#FFFFFF',
    opacity,
    blur,
    blend: 'screen' as const,
  });

  const chestY = Y.chest + 22;
  const chestShadow =
    m.bust > 0
      ? [
          shade(
            ellipsePath(CX + m.chest * 0.4, chestY + 4, m.chest * 0.3, 6 + m.bust * 0.3),
            0.2,
            9,
          ),
          shade(
            ellipsePath(CX - m.chest * 0.4, chestY + 4, m.chest * 0.3, 6 + m.bust * 0.3),
            0.14,
            9,
          ),
        ]
      : [
          shade(ellipsePath(CX + m.chest * 0.4, chestY, m.chest * 0.3, 5), 0.07, 7),
          shade(ellipsePath(CX - m.chest * 0.4, chestY, m.chest * 0.3, 5), 0.05, 7),
        ];

  return {
    format: 'lookbook-template@1',
    id: `body-${presentation}`,
    kind: 'body',
    build,
    presentation,
    worn: {
      viewBox: VIEWBOX,
      regions: [
        {
          id: 'skin',
          paths: [{ d: torso }, { d: armR }, { d: armL }, { d: earR }, { d: earL }, { d: head }],
        },
      ],
      shading: [
        // Under the chin.
        shade(ellipsePath(CX, Y.chin + 12, m.neck + 6, 14), 0.45, 6),
        // Torso sides (light from upper left).
        shade(bandPath(side, inward(side, 24)), 0.34, 12),
        shade(bandPath(mirrorX(side), inward(mirrorX(side), -20)), 0.16, 12),
        ...chestShadow,
        // Between the legs and along leg edges.
        shade(
          smoothPath([
            pt(CX - 16, Y.crotch - 14),
            pt(CX + 16, Y.crotch - 14),
            pt(CX + 10, Y.thigh + 20),
            pt(CX - 10, Y.thigh + 20),
          ]),
          0.3,
          11,
        ),
        shade(bandPath(legOuter, inward(legOuter, 14)), 0.3, 9),
        shade(bandPath(legInner, inward(legInner, -10)), 0.18, 8),
        shade(bandPath(mirrorX(legOuter), inward(mirrorX(legOuter), -10)), 0.14, 9),
        shade(ellipsePath(a.knee, Y.knee + 4, m.knee * 0.7, 10), 0.14, 5),
        shade(ellipsePath(2 * CX - a.knee, Y.knee + 4, m.knee * 0.7, 10), 0.12, 5),
        // Arms.
        shade(bandPath(armOuter, inward(armOuter, 10)), 0.3, 7),
        shade(bandPath(mirrorX(armInner), inward(mirrorX(armInner), 8)), 0.22, 7),
        // Head.
        shade(
          ellipsePath(CX + HEAD.rx * 0.58, Y.headCy + 6, HEAD.rx * 0.5, HEAD.ry * 0.85),
          0.2,
          12,
        ),
        // Highlights.
        light(ellipsePath(CX - m.chest * 0.35, Y.chest + 26, 22, 62), 0.16, 18),
        light(ellipsePath(CX - 14, Y.headCy - 16, 12, 20), 0.2, 9),
        light(ellipsePath(2 * CX - a.knee + 3, Y.calf + 26, 7, 46), 0.12, 8),
        light(ellipsePath(a.knee - 3, Y.calf + 26, 6, 40), 0.07, 8),
      ],
      lineArt: [
        { d: torsoLine, color: INK, opacity: 0.22, width: 1.4 },
        { d: armR, color: INK, opacity: 0.22, width: 1.4 },
        { d: armL, color: INK, opacity: 0.22, width: 1.4 },
        { d: head, color: INK, opacity: 0.22, width: 1.4 },
        // Collarbones.
        {
          d: smoothPath(
            [pt(CX + 8, Y.neckBase + 12), pt(CX + m.shoulder * 0.62, Y.neckBase + 6)],
            false,
          ),
          color: INK,
          opacity: 0.16,
          width: 1.2,
        },
        {
          d: smoothPath(
            [pt(CX - 8, Y.neckBase + 12), pt(CX - m.shoulder * 0.62, Y.neckBase + 6)],
            false,
          ),
          color: INK,
          opacity: 0.16,
          width: 1.2,
        },
      ],
    },
  };
}
