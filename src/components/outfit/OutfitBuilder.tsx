import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/controls/Chip';
import { ACCESSORY_LABELS, TABS, tabForSlot, type TabId } from '@/lib/catalog';
import { canRedo, canUndo } from '@/lib/history';
import { buildSpec } from '@/lib/outfit';
import type { Scene, Slot } from '@/lib/outfitSpec';
import { ScenePickerSheet } from '@/components/look/ScenePickerSheet';
import { HumanView } from '@/components/three/HumanView';
import { useBodyStore } from '@/store/bodyStore';
import { useLookStore } from '@/store/lookStore';
import { useOutfitStore } from '@/store/outfitStore';
import { colors, spacing, typography } from '@/theme/tokens';

import { SlotEditor } from './SlotEditor';
import { SlotTabs } from './SlotTabs';

const ACCESSORY_SLOTS = TABS.find((t) => t.id === 'accessories')!.slots;

export function OutfitBuilder() {
  const body = useBodyStore((s) => s.body);
  const history = useOutfitStore((s) => s.history);
  const undo = useOutfitStore((s) => s.undo);
  const redo = useOutfitStore((s) => s.redo);
  const outfit = history.present;
  const [tab, setTab] = useState<TabId>('top');
  const [accessory, setAccessory] = useState<Slot>('bag');
  const { width, height } = useWindowDimensions();

  const stageW = width - spacing.lg * 2;
  const stageH = Math.round(height * 0.5);
  const slot: Slot = tab === 'accessories' ? accessory : (tab as Slot);

  const selectSlot = (s: Slot) => {
    const t = tabForSlot(s);
    setTab(t);
    if (t === 'accessories') setAccessory(s);
  };

  const [pickingScene, setPickingScene] = useState(false);
  const startLook = useLookStore((s) => s.start);

  const createLook = () => {
    if (Object.keys(outfit).length === 0) {
      Alert.alert('Add something first', 'Pick at least one item to style.');
      return;
    }
    setPickingScene(true);
  };

  const onPickScene = (scene: Scene) => {
    setPickingScene(false);
    startLook(buildSpec(body, outfit, scene));
    router.push('/generating');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.link}>‹ Back</Text>
        </Pressable>
        <View style={styles.headerActions}>
          <HeaderButton label="Undo" glyph="↶" disabled={!canUndo(history)} onPress={undo} />
          <HeaderButton label="Redo" glyph="↷" disabled={!canRedo(history)} onPress={redo} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/body')} hitSlop={8}>
            <Text style={styles.link}>Body</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.stageWrap}>
        <HumanView
          testID="outfit-stage"
          body={body}
          outfit={outfit}
          width={stageW}
          height={stageH}
          onSelectSlot={selectSlot}
        />
      </View>

      <SlotTabs value={tab} onChange={setTab} outfit={outfit} />

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
        {tab === 'accessories' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
          >
            {ACCESSORY_SLOTS.map((s) => (
              <Chip
                key={s}
                label={ACCESSORY_LABELS[s] ?? s}
                selected={accessory === s}
                badge={Boolean(outfit[s])}
                onPress={() => setAccessory(s)}
                testID={`accessory-${s}`}
              />
            ))}
          </ScrollView>
        ) : null}
        <SlotEditor key={slot} slot={slot} />
      </ScrollView>

      <View style={styles.cta}>
        <Button label="Create my look" onPress={createLook} />
      </View>

      <ScenePickerSheet
        visible={pickingScene}
        body={body}
        outfit={outfit}
        onClose={() => setPickingScene(false)}
        onPick={onPickScene}
      />
    </SafeAreaView>
  );
}

function HeaderButton(props: {
  label: string;
  glyph: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      hitSlop={8}
      style={props.disabled && styles.disabled}
    >
      <Text style={styles.glyph}>{props.glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  link: { ...typography.label, color: colors.text },
  glyph: { fontSize: 22, color: colors.text },
  disabled: { opacity: 0.3 },
  stageWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  panel: { flex: 1 },
  panelContent: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl },
  row: { gap: spacing.sm },
  cta: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
