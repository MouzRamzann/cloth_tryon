import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme/tokens';

type Props<T extends string> = {
  options: readonly { id: T; label: string; hex: string }[];
  value: T;
  onChange: (id: T) => void;
  size?: number;
};

/** A row of round colour swatches; the selected one gets a ring. */
export function SwatchRow<T extends string>({ options, value, onChange, size = 36 }: Props<T>) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            hitSlop={4}
            onPress={() => onChange(o.id)}
            style={[
              styles.ring,
              { width: size + 8, height: size + 8 },
              selected && styles.ringSelected,
            ]}
          >
            <View style={[styles.swatch, { width: size, height: size, backgroundColor: o.hex }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ring: {
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringSelected: { borderColor: colors.text },
  swatch: {
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
