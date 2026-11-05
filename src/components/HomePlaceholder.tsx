import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { PaletteGrid } from '@/components/PaletteGrid';
import { Screen } from '@/components/Screen';
import { APP_NAME } from '@/constants/app';
import { specHash } from '@/lib/outfitSpec';
import { SAMPLE_SPEC } from '@/lib/sampleSpec';
import { colors, radii, shadow, spacing, typography } from '@/theme/tokens';

export function HomePlaceholder() {
  const hash = specHash(SAMPLE_SPEC);
  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Phase 3 · Outfit builder</Text>
        <Text style={styles.title}>{APP_NAME}</Text>
        <Text style={styles.body}>
          Build an outfit on a mannequin and turn it into a lookbook image.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Palette</Text>
        <PaletteGrid />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Sample outfit spec</Text>
        <Text style={styles.caption}>
          {SAMPLE_SPEC.items.length} items · scene {SAMPLE_SPEC.scene}
        </Text>
        <Text style={styles.mono} testID="spec-hash">
          {hash.slice(0, 16)}…
        </Text>
      </View>

      <View style={styles.actions}>
        <Button label="Build an outfit" onPress={() => router.push('/outfit')} />
        <Button label="Set up your body" variant="secondary" onPress={() => router.push('/body')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, paddingTop: spacing.xl },
  actions: { gap: spacing.md },
  eyebrow: { ...typography.caption, color: colors.textMuted, textTransform: 'uppercase' },
  title: { ...typography.display, color: colors.text },
  body: { ...typography.body, color: colors.textMuted },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  cardTitle: { ...typography.title, fontSize: 18, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  mono: { ...typography.caption, color: colors.text, fontVariant: ['tabular-nums'] },
});
