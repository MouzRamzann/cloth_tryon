import { useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

type Props = {
  label: string;
  /** -1..1, 0 in the middle. */
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  testID?: string;
};

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const STEP = 0.05;
const defaultFormat = (v: number) =>
  Math.abs(v) < 0.025 ? '0' : `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`;

/**
 * A centred slider (-1..1). Drag the track; the value snaps to 5% steps and to 0 near the middle.
 * Keeps the touch while dragging so a parent ScrollView doesn't steal it.
 */
export function Slider({ label, value, onChange, format = defaultFormat, testID }: Props) {
  const [width, setWidth] = useState(1);
  const drag = useRef({ x0: 0, v0: 0, last: value });

  const set = (v: number) => {
    let next = clamp(Math.round(v / STEP) * STEP);
    if (Math.abs(next) < 0.06) next = 0;
    if (next !== drag.current.last) {
      drag.current.last = next;
      onChange(next);
    }
  };

  const onGrant = (e: GestureResponderEvent) => {
    // Tap to jump, then drag from there.
    const v = (e.nativeEvent.locationX / width) * 2 - 1;
    drag.current = { x0: e.nativeEvent.pageX, v0: clamp(v), last: value };
    set(v);
  };
  const onMove = (e: GestureResponderEvent) => {
    const d = drag.current;
    set(d.v0 + ((e.nativeEvent.pageX - d.x0) / width) * 2);
  };

  const pct = (clamp(value) + 1) / 2;
  const fillLeft = Math.min(pct, 0.5);
  const fillWidth = Math.abs(pct - 0.5);

  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, value !== 0 && styles.valueOn]}>{format(value)}</Text>
      </View>
      <View
        style={styles.hit}
        testID={testID ? `${testID}-track` : undefined}
        onLayout={(e: LayoutChangeEvent) => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          set(value + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))
        }
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={onGrant}
        onResponderMove={onMove}
      >
        <View style={styles.track} pointerEvents="none">
          <View style={styles.centre} />
          <View
            style={[styles.fill, { left: `${fillLeft * 100}%`, width: `${fillWidth * 100}%` }]}
          />
        </View>
        <View style={[styles.thumb, { left: `${pct * 100}%` }]} pointerEvents="none" />
      </View>
    </View>
  );
}

const THUMB = 22;

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { ...typography.label, color: colors.text },
  value: { ...typography.caption, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  valueOn: { color: colors.accent },
  hit: { height: 32, justifyContent: 'center' },
  track: { height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
  centre: {
    position: 'absolute',
    left: '50%',
    top: -4,
    width: 2,
    height: 12,
    marginLeft: -1,
    backgroundColor: colors.textMuted,
    opacity: 0.4,
  },
  fill: {
    position: 'absolute',
    top: 0,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    marginLeft: -THUMB / 2,
    borderRadius: THUMB / 2,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.text,
  },
});
