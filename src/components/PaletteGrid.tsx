import { StyleSheet, View } from 'react-native';

import { PALETTE } from '@/lib/palette';
import { colors, radii, spacing } from '@/theme/tokens';

/** Read-only grid of the curated palette (placeholder; the real picker arrives in phase 3). */
export function PaletteGrid() {
  return (
    <View style={styles.grid}>
      {PALETTE.map((c) => (
        <View
          key={c.name}
          accessibilityLabel={c.name}
          testID={`swatch-${c.name}`}
          style={[styles.swatch, { backgroundColor: c.hex }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
