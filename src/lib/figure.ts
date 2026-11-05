/**
 * Figure assembly: which templates make up the mannequin, how they are coloured, and how the
 * 400×1000 figure viewBox maps onto a canvas.
 */
import type { ReactElement } from 'react';
import type { Transforms3d } from '@shopify/react-native-skia';

import { HEIGHT_SCALE, hairColor, skinTone, type BodyConfig } from './body';
import { prepareDrawing, type PreparedDrawing } from './templates/prepare';
import { templates as defaultLoader, type TemplateLoader } from './templates/loader';

export type RegionFill = { color: string; shader?: ReactElement };

export type FigurePiece = {
  key: string;
  drawing: PreparedDrawing;
  fillFor: (regionId: string) => RegionFill;
};

export const FIGURE = { width: 400, height: 1000, centerX: 200, sole: 968, top: 20 } as const;

/** Largest height scale, so every option fits the same canvas without reflow. */
const MAX_HEIGHT_SCALE = Math.max(...Object.values(HEIGHT_SCALE));

/**
 * Maps figure coordinates onto a `width × height` canvas: centred, feet near the bottom, scaled
 * so the tallest option still fits. Height is applied around the feet; width grows a little too.
 */
export function figureTransform(width: number, height: number, heightScale = 1): Transforms3d {
  const contentH = (FIGURE.sole - FIGURE.top) * MAX_HEIGHT_SCALE + 24;
  const s = Math.min(width / 420, height / contentH);
  const tx = width / 2 - FIGURE.centerX * s;
  const ty = height - 12 * s - FIGURE.sole * s;
  const sx = 1 + (heightScale - 1) * 0.35;
  return [
    { translateX: tx },
    { translateY: ty },
    { scale: s },
    { translateX: FIGURE.centerX },
    { translateY: FIGURE.sole },
    { scaleX: sx },
    { scaleY: heightScale },
    { translateX: -FIGURE.centerX },
    { translateY: -FIGURE.sole },
  ];
}

/** Body and hair pieces for a body config. Garments slot in between (phase 3). */
export function bodyPieces(
  body: BodyConfig,
  loader: TemplateLoader = defaultLoader,
): { base: FigurePiece[]; overlay: FigurePiece[] } {
  const skin = skinTone(body.skinTone).hex;
  const hair = hairColor(body.hairColor).hex;
  return {
    base: [
      {
        key: 'body',
        drawing: prepareDrawing(loader.body(body.presentation, body.build).worn),
        fillFor: () => ({ color: skin }),
      },
    ],
    overlay: [
      {
        key: 'hair',
        drawing: prepareDrawing(loader.hair(body.hairStyle).worn),
        fillFor: () => ({ color: hair }),
      },
    ],
  };
}
