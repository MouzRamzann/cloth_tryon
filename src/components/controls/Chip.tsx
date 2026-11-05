import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Optional visual above the label (e.g. a garment thumbnail). */
  children?: ReactNode;
  badge?: boolean;
  testID?: string;
};

export function Chip({ label, selected = false, onPress, children, badge, testID }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      style={[styles.chip, children ? styles.tall : null, selected && styles.selected]}
    >
      {children}
      <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
        {label}
        {badge ? ' •' : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tall: { borderRadius: radii.md, paddingVertical: spacing.sm, gap: spacing.xs, minWidth: 84 },
  selected: { backgroundColor: colors.card, borderColor: colors.text },
  label: { ...typography.label, color: colors.textMuted },
  labelSelected: { color: colors.text },
});
