import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { MannequinView } from '@/components/three/MannequinView';
import { hairLabel } from '@/lib/body';
import { useBodyStore } from '@/store/bodyStore';
import { colors, radii, spacing, typography } from '@/theme/tokens';

import { BodyControls } from './BodyControls';

export function BodyBuilder() {
  const body = useBodyStore((s) => s.body);
  const setBody = useBodyStore((s) => s.setBody);
  const { width, height } = useWindowDimensions();
  const stageW = width - spacing.xl * 2;
  const stageH = Math.round(height * 0.46);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Your body</Text>
        <Text style={styles.caption} numberOfLines={1}>
          {hairLabel(body.hairStyle, body.hairColor)}
        </Text>
      </View>
      <View style={[styles.stage, { height: stageH }]} testID="mannequin-stage">
        <MannequinView body={body} width={stageW} height={stageH} />
      </View>
      <ScrollView style={styles.controls} contentContainerStyle={styles.controlsContent}>
        <BodyControls body={body} onChange={setBody} />
        <Button label="Done" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.xxs },
  title: { ...typography.title, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  stage: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  controls: { flex: 1 },
  controlsContent: { padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing.xxxl },
});
