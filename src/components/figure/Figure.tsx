import { Canvas, Group } from '@shopify/react-native-skia';
import { memo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { figureTransform, type FigurePiece } from '@/lib/figure';

import { DrawingLayer } from './DrawingLayer';

type Props = {
  pieces: FigurePiece[];
  width: number;
  height: number;
  /** Vertical scale for the body height option (1 = average). */
  heightScale?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Draws a stack of templates (body, garments, hair) in the shared figure viewBox.
 * All `back` layers are drawn first, then all `front` layers, in piece order.
 */
export const Figure = memo(function Figure({
  pieces,
  width,
  height,
  heightScale = 1,
  style,
}: Props) {
  const transform = figureTransform(width, height, heightScale);
  return (
    <Canvas style={[{ width, height }, style]}>
      <Group transform={transform}>
        {(['back', 'front'] as const).map((layer) =>
          pieces.map((piece) => (
            <DrawingLayer
              key={`${layer}-${piece.key}`}
              drawing={piece.drawing}
              layer={layer}
              fillFor={piece.fillFor}
            />
          )),
        )}
      </Group>
    </Canvas>
  );
});
