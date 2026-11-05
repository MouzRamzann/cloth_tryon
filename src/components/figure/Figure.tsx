import { Canvas, createPicture, Picture } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { applyPlacement, drawPieces, type Piece } from '@/lib/draw/drawFigure';
import { figurePlacement } from '@/lib/figure';

type Props = {
  pieces: readonly Piece[];
  width: number;
  height: number;
  /** Vertical scale for the body height option (1 = average). */
  heightScale?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Draws a stack of templates (body, garments, hair). The whole figure is recorded into one
 * SkPicture with the shared imperative renderer, so an edit re-records ~100 paths and nothing else.
 */
export const Figure = memo(function Figure({
  pieces,
  width,
  height,
  heightScale = 1,
  style,
}: Props) {
  const picture = useMemo(
    () =>
      createPicture((canvas) => {
        canvas.save();
        applyPlacement(canvas, figurePlacement(width, height, heightScale));
        drawPieces(canvas, pieces);
        canvas.restore();
      }),
    [pieces, width, height, heightScale],
  );
  return (
    <Canvas style={[{ width, height }, style]}>
      <Picture picture={picture} />
    </Canvas>
  );
});
