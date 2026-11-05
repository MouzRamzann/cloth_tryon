import { StyleSheet, View } from 'react-native';

import { Field } from '@/components/controls/Field';
import { Segmented } from '@/components/controls/Segmented';
import { SwatchRow } from '@/components/controls/SwatchRow';
import {
  BUILD_OPTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  HEIGHT_OPTIONS,
  PRESENTATION_OPTIONS,
  SKIN_TONES,
  hairColor,
  skinTone,
  type BodyConfig,
} from '@/lib/body';
import { spacing } from '@/theme/tokens';

type Props = { body: BodyConfig; onChange: (patch: Partial<BodyConfig>) => void };

const HAIR_STYLE_OPTIONS = HAIR_STYLES.map((s) => ({ id: s.id, label: s.name }));

export function BodyControls({ body, onChange }: Props) {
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
      <Field label="Build">
        <Segmented
          options={BUILD_OPTIONS}
          value={body.build}
          onChange={(build) => onChange({ build })}
          testID="build"
        />
      </Field>
      <Field label="Height">
        <Segmented
          options={HEIGHT_OPTIONS}
          value={body.height}
          onChange={(height) => onChange({ height })}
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
        <Segmented
          options={HAIR_STYLE_OPTIONS}
          value={body.hairStyle}
          onChange={(hairStyle) => onChange({ hairStyle })}
        />
      </Field>
      <Field label="Hair colour" value={hairColor(body.hairColor).label}>
        <SwatchRow
          options={HAIR_COLORS}
          value={body.hairColor}
          onChange={(id) => onChange({ hairColor: id })}
          size={30}
        />
      </Field>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
});
