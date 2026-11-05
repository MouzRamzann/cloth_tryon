import { Canvas, createPicture, Picture } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BodyConfig } from '@/lib/body';
import { figurePieces, heightScaleFor } from '@/lib/figure';
import type { Outfit } from '@/lib/outfit';
import type { Scene } from '@/lib/outfitSpec';
import { drawFigureColumn } from '@/lib/render/composeLookbook';
import { SCENE_OPTIONS } from '@/lib/render/scenes';
import { colors, radii, spacing, typography } from '@/theme/tokens';

type Props = {
  visible: boolean;
  body: BodyConfig;
  outfit: Outfit;
  onClose: () => void;
  onPick: (scene: Scene) => void;
};

const THUMB_W = 150;
const THUMB_H = 200;

const SceneThumb = memo(function SceneThumb(props: {
  scene: Scene;
  body: BodyConfig;
  outfit: Outfit;
}) {
  const picture = useMemo(() => {
    const figure = {
      pieces: figurePieces(props.body, props.outfit),
      heightScale: heightScaleFor(props.body),
    };
    return createPicture((canvas) =>
      drawFigureColumn(canvas, { x: 0, y: 0, w: THUMB_W, h: THUMB_H }, props.scene, figure),
    );
  }, [props.scene, props.body, props.outfit]);
  return (
    <Canvas style={styles.thumb}>
      <Picture picture={picture} />
    </Canvas>
  );
});

/** Bottom sheet with the four scenes, shown before generating. */
export function ScenePickerSheet({ visible, body, outfit, onClose, onPick }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close scene picker"
      />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>Pick a scene</Text>
        <View style={styles.grid}>
          {SCENE_OPTIONS.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={s.label}
              onPress={() => onPick(s.id)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              testID={`scene-${s.id}`}
            >
              {visible ? <SceneThumb scene={s.id} body={body} outfit={outfit} /> : null}
              <Text style={styles.label}>{s.label}</Text>
              <Text style={styles.blurb} numberOfLines={1}>
                {s.blurb}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  title: { ...typography.title, color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'center' },
  card: { width: THUMB_W, gap: spacing.xxs, paddingBottom: spacing.sm },
  pressed: { opacity: 0.7 },
  thumb: { width: THUMB_W, height: THUMB_H, borderRadius: radii.md, overflow: 'hidden' },
  label: { ...typography.label, color: colors.text },
  blurb: { ...typography.caption, color: colors.textMuted },
});
