/**
 * v0 hair templates. One `hair` region painted with the chosen hair colour, split into a `back`
 * layer (behind the body) and a `front` layer (over the face edges and garments).
 * The head is the same size on every body, so hair is drawn once per style (`any` build).
 */
import type { TemplateInput } from '../format.ts';
import { bumpyArc, ellipsePath, mirrorX, pt, smoothPath, type Pt } from './geometry.ts';
import { CX } from './measurements.ts';

export const GEN_HAIR_STYLES = ['crop', 'wavy', 'long', 'curly'] as const;
export type GenHairStyle = (typeof GEN_HAIR_STYLES)[number];

const STRAND = '#000000';

/** Symmetric closed shape from right-side points (top → bottom). */
const sym = (right: Pt[]) => smoothPath([...right, ...mirrorX(right).reverse()]);

/** Face opening shared by medium/long styles: right side, bottom → part at the top. */
const faceOpening = (bottomY: number): Pt[] => [
  pt(CX + 36, bottomY),
  pt(CX + 35, 112),
  pt(CX + 28, 68),
  pt(CX + 6, 55),
  pt(CX - 8, 58),
  pt(CX - 26, 72),
  pt(CX - 33, 120),
  pt(CX - 36, bottomY),
];

function crop(): TemplateInput['worn'] {
  const shape = smoothPath([
    pt(CX - 39, 96, true),
    pt(CX - 42, 68),
    pt(CX - 33, 45),
    pt(CX - 14, 35),
    pt(CX + 12, 34),
    pt(CX + 33, 43),
    pt(CX + 42, 66),
    pt(CX + 39, 96, true),
    pt(CX + 35, 78),
    pt(CX + 25, 62),
    pt(CX + 6, 56),
    pt(CX - 14, 58),
    pt(CX - 30, 66),
    pt(CX - 36, 80),
  ]);
  return {
    viewBox: [0, 0, 400, 1000],
    regions: [{ id: 'hair', paths: [{ d: shape }] }],
    shading: [
      { d: ellipsePath(CX + 20, 62, 22, 22), color: '#606060', opacity: 0.3, blur: 8 },
      {
        d: ellipsePath(CX - 12, 44, 16, 6),
        color: '#FFFFFF',
        opacity: 0.25,
        blur: 4,
        blend: 'screen',
      },
    ],
    lineArt: [
      { d: shape, color: STRAND, opacity: 0.25, width: 1.2 },
      {
        d: smoothPath([pt(CX - 20, 44), pt(CX - 6, 52)], false),
        color: STRAND,
        opacity: 0.2,
        width: 1,
      },
      {
        d: smoothPath([pt(CX + 4, 40), pt(CX + 22, 50)], false),
        color: STRAND,
        opacity: 0.2,
        width: 1,
      },
    ],
  };
}

function wavy(): TemplateInput['worn'] {
  const back = sym([
    pt(CX, 34),
    pt(CX + 46, 64),
    pt(CX + 54, 120),
    pt(CX + 60, 160),
    pt(CX + 56, 196),
    pt(CX + 30, 206),
    pt(CX + 10, 200),
  ]);
  const outer: Pt[] = [
    pt(CX - 48, 186),
    pt(CX - 56, 158),
    pt(CX - 50, 128),
    pt(CX - 54, 96),
    pt(CX - 46, 58),
    pt(CX - 24, 36),
    pt(CX + 6, 30),
    pt(CX + 32, 38),
    pt(CX + 50, 62),
    pt(CX + 54, 98),
    pt(CX + 50, 130),
    pt(CX + 58, 160),
    pt(CX + 50, 188),
  ];
  const front = smoothPath([...faceOpening(176).reverse(), ...outer.reverse()]);
  return {
    viewBox: [0, 0, 400, 1000],
    regions: [{ id: 'hair', paths: [{ d: back, layer: 'back' }, { d: front }] }],
    shading: [
      { d: ellipsePath(CX, 180, 52, 26), color: '#505050', opacity: 0.4, blur: 10, layer: 'back' },
      { d: ellipsePath(CX + 42, 120, 14, 60), color: '#606060', opacity: 0.3, blur: 8 },
      {
        d: ellipsePath(CX - 16, 44, 20, 7),
        color: '#FFFFFF',
        opacity: 0.25,
        blur: 5,
        blend: 'screen',
      },
    ],
    lineArt: [
      { d: front, color: STRAND, opacity: 0.25, width: 1.2 },
      {
        d: smoothPath([pt(CX - 6, 56), pt(CX - 30, 70), pt(CX - 44, 110), pt(CX - 42, 150)], false),
        color: STRAND,
        opacity: 0.18,
        width: 1,
      },
      {
        d: smoothPath(
          [pt(CX + 10, 50), pt(CX + 36, 70), pt(CX + 44, 112), pt(CX + 48, 160)],
          false,
        ),
        color: STRAND,
        opacity: 0.18,
        width: 1,
      },
    ],
  };
}

function long(): TemplateInput['worn'] {
  const back = sym([
    pt(CX, 34),
    pt(CX + 46, 64),
    pt(CX + 52, 140),
    pt(CX + 56, 230),
    pt(CX + 58, 316),
    pt(CX + 20, 322),
  ]);
  const outer: Pt[] = [
    pt(CX - 54, 292),
    pt(CX - 54, 220),
    pt(CX - 50, 130),
    pt(CX - 46, 62),
    pt(CX - 22, 36),
    pt(CX + 6, 31),
    pt(CX + 30, 38),
    pt(CX + 46, 62),
    pt(CX + 50, 130),
    pt(CX + 56, 220),
    pt(CX + 56, 294),
  ];
  // Inner edge, tapered tip, outer edge (both sides), so strands end in soft points.
  const front = smoothPath([
    ...faceOpening(292).reverse(),
    pt(CX + 46, 324),
    ...outer.reverse(),
    pt(CX - 45, 322),
  ]);
  return {
    viewBox: [0, 0, 400, 1000],
    regions: [{ id: 'hair', paths: [{ d: back, layer: 'back' }, { d: front }] }],
    shading: [
      { d: ellipsePath(CX + 44, 200, 8, 90), color: '#606060', opacity: 0.3, blur: 7 },
      { d: ellipsePath(CX - 40, 210, 6, 80), color: '#606060', opacity: 0.18, blur: 7 },
      {
        d: ellipsePath(CX - 14, 46, 22, 7),
        color: '#FFFFFF',
        opacity: 0.28,
        blur: 5,
        blend: 'screen',
      },
    ],
    lineArt: [
      { d: front, color: STRAND, opacity: 0.25, width: 1.2 },
      ...[-44, -40, 40, 45].map((dx) => ({
        d: smoothPath([pt(CX + dx * 0.7, 70), pt(CX + dx, 150), pt(CX + dx * 1.05, 290)], false),
        color: STRAND,
        opacity: 0.14,
        width: 1,
      })),
    ],
  };
}

function curly(): TemplateInput['worn'] {
  const back = smoothPath(bumpyArc(CX, 118, 76, 94, 0, 360, 26, 0.09).slice(0, -1));
  const crown = bumpyArc(CX, 98, 56, 68, 180, 360, 14, 0.12);
  const hairline: Pt[] = [
    pt(CX + 38, 104),
    pt(CX + 30, 72),
    pt(CX + 4, 62),
    pt(CX - 26, 70),
    pt(CX - 38, 104),
  ];
  const front = smoothPath([...crown, ...hairline]);
  return {
    viewBox: [0, 0, 400, 1000],
    regions: [{ id: 'hair', paths: [{ d: back, layer: 'back' }, { d: front }] }],
    shading: [
      { d: ellipsePath(CX, 190, 60, 26), color: '#505050', opacity: 0.4, blur: 10, layer: 'back' },
      ...[
        [-50, 70],
        [-30, 46],
        [0, 38],
        [30, 46],
        [50, 70],
      ].map(([dx, y]) => ({
        d: ellipsePath(CX + dx!, y!, 9, 7),
        color: '#FFFFFF',
        opacity: 0.18,
        blur: 3,
        blend: 'screen' as const,
      })),
    ],
    lineArt: [
      { d: front, color: STRAND, opacity: 0.22, width: 1.1 },
      { d: back, color: STRAND, opacity: 0.22, width: 1.1, layer: 'back' },
    ],
  };
}

const BUILDERS: Record<GenHairStyle, () => TemplateInput['worn']> = { crop, wavy, long, curly };

export function hairTemplate(style: GenHairStyle): TemplateInput {
  return {
    format: 'lookbook-template@1',
    id: `hair-${style}`,
    kind: 'hair',
    build: 'any',
    presentation: 'any',
    worn: BUILDERS[style](),
  };
}
