import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/controls/Chip';
import { Field } from '@/components/controls/Field';
import { Segmented } from '@/components/controls/Segmented';
import { SwatchRow } from '@/components/controls/SwatchRow';
import {
  changeFillType,
  FILL_COLOR_LABELS,
  FILL_TYPE_OPTIONS,
  fillColors,
  setFillColor,
  setFillDirection,
  setFillScale,
} from '@/lib/outfit';
import { DEFAULT_DIRECTION, DEFAULT_SCALE, type Fill } from '@/lib/outfitSpec';
import { PALETTE, type PaletteColorName } from '@/lib/palette';
import { spacing } from '@/theme/tokens';

type Props = { fill: Fill; onChange: (fn: (fill: Fill) => Fill) => void };

const SWATCHES = PALETTE.map((c) => ({ id: c.name, label: c.name, hex: c.hex }));
const SCALE_OPTIONS = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
] as const;
const DIRECTION_OPTIONS = [
  { id: 'vertical', label: 'Vertical' },
  { id: 'horizontal', label: 'Horizontal' },
] as const;

/** Fill type, colours (from the palette only), scale and direction. All edits are local. */
export function FillEditor({ fill, onChange }: Props) {
  const [colorIndex, setColorIndex] = useState(0);
  const colors = fillColors(fill);
  const labels = FILL_COLOR_LABELS[fill.type];
  const index = Math.min(colorIndex, colors.length - 1);
  const current = colors[index]!;

  return (
    <View style={styles.stack}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {FILL_TYPE_OPTIONS.map((o) => (
          <Chip
            key={o.id}
            label={o.label}
            selected={fill.type === o.id}
            onPress={() => onChange((f) => changeFillType(f, o.id))}
            testID={`fill-${o.id}`}
          />
        ))}
      </ScrollView>

      {labels.length > 1 ? (
        <Segmented
          options={labels.map((label, i) => ({ id: String(i), label }))}
          value={String(index)}
          onChange={(id) => setColorIndex(Number(id))}
          testID="color-slot"
        />
      ) : null}

      <Field label={labels[index] ?? 'Colour'} value={current[0]}>
        <SwatchRow
          options={SWATCHES}
          value={current[0]}
          onChange={(name) => onChange((f) => setFillColor(f, index, name as PaletteColorName))}
          size={28}
        />
      </Field>

      {fill.type !== 'solid' && fill.type !== 'two_tone' ? (
        <Field label="Scale">
          <Segmented
            options={SCALE_OPTIONS}
            value={fill.scale ?? DEFAULT_SCALE}
            onChange={(scale) => onChange((f) => setFillScale(f, scale))}
            testID="scale"
          />
        </Field>
      ) : null}

      {fill.type === 'stripes' || fill.type === 'two_tone' ? (
        <Field label={fill.type === 'stripes' ? 'Direction' : 'Split'}>
          <Segmented
            options={DIRECTION_OPTIONS}
            value={fill.direction ?? DEFAULT_DIRECTION}
            onChange={(direction) => onChange((f) => setFillDirection(f, direction))}
          />
        </Field>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  row: { gap: spacing.sm },
});
