import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Figure } from '@/components/figure/Figure';
import type { BodyConfig } from '@/lib/body';
import { figurePieces, figurePlacement, heightScaleFor, hitTestSlot, toFigure } from '@/lib/figure';
import type { Outfit } from '@/lib/outfit';
import type { Slot } from '@/lib/outfitSpec';
import { colors, radii } from '@/theme/tokens';

type Props = {
  body: BodyConfig;
  outfit: Outfit;
  width: number;
  height: number;
  onSelectSlot: (slot: Slot) => void;
};

/** Dressed mannequin. Tapping a garment reports its slot. */
export function OutfitStage({ body, outfit, width, height, onSelectSlot }: Props) {
  const pieces = useMemo(() => figurePieces(body, outfit), [body, outfit]);
  const heightScale = heightScaleFor(body);
  const placement = useMemo(
    () => figurePlacement(width, height, heightScale),
    [width, height, heightScale],
  );

  return (
    <Pressable
      accessibilityLabel="Mannequin. Tap a garment to edit it."
      testID="outfit-stage"
      style={[styles.stage, { width, height }]}
      onPress={(e) => {
        const [fx, fy] = toFigure(placement, e.nativeEvent.locationX, e.nativeEvent.locationY);
        const slot = hitTestSlot(pieces, fx, fy);
        if (slot) onSelectSlot(slot);
      }}
    >
      <Figure pieces={pieces} width={width} height={height} heightScale={heightScale} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: radii.xl, backgroundColor: colors.surface, overflow: 'hidden' },
});
