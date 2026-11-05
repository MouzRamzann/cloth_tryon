import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useRenderJob } from '@/hooks/useRenderJob';
import { RENDER_STEPS } from '@/lib/render/RenderProvider';
import { useLookStore } from '@/store/lookStore';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/** "Styling your look…" with progress steps. Calls RenderProvider.render, then shows the result. */
export function Generating() {
  const spec = useLookStore((s) => s.spec);
  const format = useLookStore((s) => s.format);
  const setResult = useLookStore((s) => s.setResult);
  const { job, run, cancel } = useRenderJob();

  const start = () => {
    if (!spec) return;
    void run(spec, format).then((result) => {
      if (result) {
        setResult(format, result);
        router.replace('/result');
      }
    });
  };

  useEffect(start, []); // eslint-disable-line react-hooks/exhaustive-deps

  const progress = job.status === 'running' ? job.progress : null;
  const activeIndex = progress ? RENDER_STEPS.findIndex((s) => s.id === progress.step) : -1;

  return (
    <SafeAreaView style={styles.safe}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={styles.center}>
        <Text style={styles.title}>Styling your look…</Text>
        <View style={styles.bar}>
          <View
            style={[styles.fill, { width: `${Math.round((progress?.progress ?? 0) * 100)}%` }]}
          />
        </View>
        <View style={styles.steps}>
          {RENDER_STEPS.map((s, i) => {
            const done = activeIndex > i || job.status === 'done';
            const active = activeIndex === i;
            return (
              <View key={s.id} style={styles.step} testID={`step-${s.id}`}>
                <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive]}>
                  {active ? <ActivityIndicator size="small" color={colors.textOnAccent} /> : null}
                </View>
                <Text style={[styles.stepText, (done || active) && styles.stepTextOn]}>
                  {s.label}
                  {done ? '  ✓' : ''}
                </Text>
              </View>
            );
          })}
        </View>
        {job.status === 'error' ? (
          <View style={styles.error}>
            <Text style={styles.errorText}>Something went wrong: {job.message}</Text>
            <Button label="Try again" onPress={start} />
          </View>
        ) : null}
        {!spec ? <Text style={styles.errorText}>Nothing to style yet.</Text> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          cancel();
          router.back();
        }}
        style={styles.cancel}
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: 'center', padding: spacing.xxl, gap: spacing.xl },
  title: { ...typography.display, fontSize: 28, color: colors.text },
  bar: { height: 6, borderRadius: radii.pill, backgroundColor: colors.surface, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radii.pill, backgroundColor: colors.accent },
  steps: { gap: spacing.lg },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotActive: { backgroundColor: colors.accent },
  dotDone: { backgroundColor: colors.accentSoft },
  stepText: { ...typography.body, color: colors.textMuted },
  stepTextOn: { color: colors.text },
  error: { gap: spacing.md },
  errorText: { ...typography.body, color: colors.danger },
  cancel: { alignSelf: 'center', padding: spacing.lg },
  cancelText: { ...typography.label, color: colors.textMuted },
});
