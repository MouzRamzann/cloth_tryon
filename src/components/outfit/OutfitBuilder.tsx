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
import { specHash, type Slot } from '@/lib/outfitSpec';
import { useBodyStore } from '@/store/bodyStore';
import { useOutfitStore } from '@/store/outfitStore';
import { colors, spacing, typography } from '@/theme/tokens';

import { OutfitStage } from './OutfitStage';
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

  const createLook = () => {
    // Phase 4 replaces this with the scene picker and render flow.
    const spec = buildSpec(body, outfit, 'beige_mirror');
    Alert.alert(
      'Ready to style',
      `${spec.items.length} items · spec ${specHash(spec).slice(0, 8)}\nScene picker and render arrive in the next phase.`,
    );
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
        <OutfitStage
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
