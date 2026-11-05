import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Segmented } from '@/components/controls/Segmented';
import { useRenderJob } from '@/hooks/useRenderJob';
import { specHash } from '@/lib/outfitSpec';
import { FORMAT_IDS, FORMATS } from '@/lib/render/composeLookbook';
import type { RenderFormat } from '@/lib/render/RenderProvider';
import { useLookStore } from '@/store/lookStore';
import { colors, radii, shadow, spacing, typography } from '@/theme/tokens';

const FORMAT_OPTIONS = FORMAT_IDS.map((id) => ({
  id,
  label: FORMATS[id].label.split(' ')[0]!,
}));

/** The lookbook card with format switch and actions. */
export function Result() {
  const spec = useLookStore((s) => s.spec);
  const format = useLookStore((s) => s.format);
  const results = useLookStore((s) => s.results);
  const setFormat = useLookStore((s) => s.setFormat);
  const setResult = useLookStore((s) => s.setResult);
  const regenerate = useLookStore((s) => s.regenerate);
  const { job, run, cancel } = useRenderJob();
  /** Set when navigating away, so clearing results doesn't trigger a render here. */
  const leaving = useRef(false);
  const { width } = useWindowDimensions();

  const result = results[format];
  const f = FORMATS[format];
  const cardW = width - spacing.xl * 2;

  // Switching to a format we haven't rendered yet renders it (locally, in the mock).
  useEffect(() => {
    if (!spec || result || job.status === 'running' || leaving.current) return;
    void run(spec, format).then((r) => r && setResult(format, r));
  }, [spec, format, result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!spec) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.caption}>No look yet.</Text>
      </SafeAreaView>
    );
  }

  const later = (what: string) => () => Alert.alert(what, 'Arrives in the next phase.');

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.dismissTo('/outfit')}
          hitSlop={8}
        >
          <Text style={styles.link}>‹ Edit outfit</Text>
        </Pressable>
        <Text style={styles.title}>Your look</Text>
        <View style={{ width: 80 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Segmented
          options={FORMAT_OPTIONS}
          value={format}
          onChange={(id) => setFormat(id as RenderFormat)}
          testID="format"
        />
        <View
          style={[styles.card, { width: cardW, height: (cardW * f.height) / f.width }]}
          testID="lookbook-card"
        >
          {result ? (
            <Image
              source={{ uri: result.imageUri }}
              style={styles.image}
              accessibilityLabel={`Lookbook image, ${f.label}`}
            />
          ) : (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.textMuted} />
              <Text style={styles.caption}>Composing {f.label}…</Text>
            </View>
          )}
        </View>
        {result ? (
          <Text style={styles.caption} testID="result-meta">
            {f.width}×{f.height} · {result.meta.provider} · {(result.meta.ms / 1000).toFixed(1)} s ·{' '}
            {result.meta.cached.length}/{result.itemImageUris.length} items cached · spec{' '}
            {specHash(spec).slice(0, 8)}
          </Text>
        ) : null}
        {job.status === 'error' ? <Text style={styles.error}>{job.message}</Text> : null}
        <View style={styles.actions}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button label="Save" onPress={later('Save to wardrobe')} />
            </View>
            <View style={styles.flex}>
              <Button label="Share" variant="secondary" onPress={later('Share')} />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button
                label="Regenerate"
                variant="secondary"
                onPress={() => {
                  leaving.current = true;
                  cancel();
                  regenerate();
                  router.replace('/generating');
                }}
              />
            </View>
            <View style={styles.flex}>
              <Button
                label="Edit outfit"
                variant="secondary"
                onPress={() => router.dismissTo('/outfit')}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  title: { ...typography.title, fontSize: 18, color: colors.text },
  link: { ...typography.label, color: colors.text, width: 80 },
  content: { padding: spacing.xl, gap: spacing.lg, alignItems: 'center' },
  card: {
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    overflow: 'hidden',
    ...shadow.card,
  },
  image: { width: '100%', height: '100%' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  caption: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  error: { ...typography.body, color: colors.danger },
  actions: { alignSelf: 'stretch', gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
