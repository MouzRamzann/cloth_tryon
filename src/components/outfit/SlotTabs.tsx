import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TABS, type TabId } from '@/lib/catalog';
import type { Outfit } from '@/lib/outfit';
import { colors, spacing, typography } from '@/theme/tokens';

type Props = { value: TabId; onChange: (tab: TabId) => void; outfit: Outfit };

/** Horizontal slot tab bar. A dot marks tabs that have something in them. */
export function SlotTabs({ value, onChange, outfit }: Props) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map((t) => {
        const selected = t.id === value;
        const filled = t.slots.some((s) => outfit[s]);
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t.label}
            onPress={() => onChange(t.id)}
            style={styles.tab}
            testID={`tab-${t.id}`}
          >
            <Text style={[styles.label, selected && styles.selected]} numberOfLines={1}>
              {t.label}
            </Text>
            <View style={[styles.dot, filled && styles.dotOn, selected && styles.underline]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  label: { ...typography.label, fontSize: 13, color: colors.textMuted },
  selected: { color: colors.text },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
  dotOn: { backgroundColor: colors.textMuted },
  underline: { width: 24, height: 2, borderRadius: 1, backgroundColor: colors.text },
});
