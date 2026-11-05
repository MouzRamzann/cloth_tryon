import { Canvas, createPicture, Picture } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';

import { getGarment } from '@/lib/catalog';
import { drawPieces } from '@/lib/draw/drawFigure';
import { garmentFillFor } from '@/lib/figure';
import type { Fill } from '@/lib/outfitSpec';
import { prepareDrawing } from '@/lib/templates/prepare';
import { templates } from '@/lib/templates/loader';

type Props = { garmentId: string; fit?: string; fill: Fill; size: number };

/** Small flat-lay picture of a garment with a fill applied. */
export const FlatThumb = memo(function FlatThumb({ garmentId, fit, fill, size }: Props) {
  const picture = useMemo(() => {
    const g = getGarment(garmentId);
    const drawing = prepareDrawing(templates.flat(g.slot, g.id, fit).flat!);
    const [, , vw, vh] = drawing.viewBox;
    const s = Math.min(size / vw, size / vh) * 0.92;
    return createPicture((canvas) => {
      canvas.translate((size - vw * s) / 2, (size - vh * s) / 2);
      canvas.scale(s, s);
      drawPieces(canvas, [{ key: g.id, drawing, fillFor: garmentFillFor(g, fill, vw * 0.4) }]);
    });
  }, [garmentId, fit, fill, size]);
  return (
    <Canvas style={{ width: size, height: size }}>
      <Picture picture={picture} />
    </Canvas>
  );
});
