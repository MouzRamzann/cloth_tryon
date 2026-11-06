import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/controls/Chip';
import { Field } from '@/components/controls/Field';
import { Segmented } from '@/components/controls/Segmented';
import { Slider } from '@/components/controls/Slider';
import { SwatchRow } from '@/components/controls/SwatchRow';
import {
  axisApplies,
  BUILD_OPTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  heightScaleOf,
  PRESENTATION_OPTIONS,
  SHAPE_AXES,
  shapeForBuild,
  SKIN_TONES,
  hairColor,
  skinTone,
  type BodyConfig,
  type ShapeAxis,
} from '@/lib/body';
import { colors, spacing, typography } from '@/theme/tokens';

type Props = { body: BodyConfig; onChange: (patch: Partial<BodyConfig>) => void };

const STATURE: Record<string, number> = require('../../../assets/models/human.json').stature;

const GROUPS = ['Overall', 'Upper body', 'Core', 'Lower body'] as const;

export function BodyControls({ body, onChange }: Props) {
  const setAxis = (axis: ShapeAxis, v: number) => onChange({ shape: { ...body.shape, [axis]: v } });
  const heightCm = (v: number) =>
    `${Math.round((STATURE[body.presentation] ?? 1.66) * heightScaleOf({ height: v }) * 100)} cm`;
  const preset = shapeForBuild(body.build);
  const edited = SHAPE_AXES.some(
    (a) => a.id !== 'height' && Math.abs(body.shape[a.id] - preset[a.id]) > 0.001,
  );

  return (
    <View style={styles.stack}>
      <Field label="Presentation">
        <Segmented
          options={PRESENTATION_OPTIONS}
          value={body.presentation}
          onChange={(presentation) => onChange({ presentation })}
          testID="presentation"
        />
      </Field>

      <Field label="Start from" value={edited ? 'customised' : undefined}>
        <Segmented
          options={BUILD_OPTIONS}
          value={body.build}
          onChange={(build) =>
            onChange({
              build,
              ...(build === body.build
                ? { shape: { ...shapeForBuild(build), height: body.shape.height } }
                : {}),
            })
          }
          testID="build"
        />
      </Field>

      <Field label="Skin tone" value={skinTone(body.skinTone).label}>
        <SwatchRow
          options={SKIN_TONES}
          value={body.skinTone}
          onChange={(id) => onChange({ skinTone: id })}
        />
      </Field>

      <Field label="Hair">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {HAIR_STYLES.map((h) => (
            <Chip
              key={h.id}
              label={h.name}
              selected={body.hairStyle === h.id}
              onPress={() => onChange({ hairStyle: h.id })}
              testID={`hair-${h.id}`}
            />
          ))}
        </ScrollView>
      </Field>

      <Field label="Hair colour" value={hairColor(body.hairColor).label}>
        <SwatchRow
          options={HAIR_COLORS}
          value={body.hairColor}
          onChange={(id) => onChange({ hairColor: id })}
          size={30}
        />
      </Field>

      <View style={styles.shapeHeader}>
        <Text style={styles.title}>Shape</Text>
        {edited ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange({ shape: { ...preset, height: body.shape.height } })}
            hitSlop={8}
          >
            <Text style={styles.reset}>
              Reset to {BUILD_OPTIONS.find((b) => b.id === body.build)?.label}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {GROUPS.map((group) => (
        <View key={group} style={styles.group}>
          <Text style={styles.groupLabel}>{group}</Text>
          {SHAPE_AXES.filter((a) => a.group === group && axisApplies(a, body.presentation)).map(
            (a) => (
              <Slider
                key={a.id}
                label={a.label}
                value={body.shape[a.id]}
                onChange={(v) => setAxis(a.id, v)}
                format={a.id === 'height' ? heightCm : undefined}
                testID={`shape-${a.id}`}
              />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  chips: { gap: spacing.sm },
  shapeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  title: { ...typography.title, fontSize: 18, color: colors.text },
  reset: { ...typography.label, color: colors.accent },
  group: { gap: spacing.md },
  groupLabel: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
