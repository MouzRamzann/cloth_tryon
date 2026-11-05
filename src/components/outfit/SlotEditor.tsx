import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Chip } from '@/components/controls/Chip';
import { Field } from '@/components/controls/Field';
import { Segmented } from '@/components/controls/Segmented';
import { FlatThumb } from '@/components/figure/FlatThumb';
import { garmentsForSlot, getGarment } from '@/lib/catalog';
import { removeItem, setGarment, solidFill, updateFill, updateItem } from '@/lib/outfit';
import type { Slot } from '@/lib/outfitSpec';
import type { PaletteColorName } from '@/lib/palette';
import { useOutfit, useOutfitStore } from '@/store/outfitStore';
import { colors, spacing, typography } from '@/theme/tokens';

import { FillEditor } from './FillEditor';

type Props = { slot: Slot };

const THUMB = 52;

/** Garment → fit → fill for one slot, plus worn toggle and remove. */
export function SlotEditor({ slot }: Props) {
  const item = useOutfit()[slot];
  const edit = useOutfitStore((s) => s.edit);
  const garments = garmentsForSlot(slot);
  const garment = item ? getGarment(item.garmentId) : undefined;

  return (
    <View style={styles.stack}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {garments.map((g) => (
          <Chip
            key={g.id}
            label={g.name}
            selected={item?.garmentId === g.id}
            onPress={() => edit((o) => setGarment(o, g.id))}
            testID={`garment-${g.id}`}
          >
            <FlatThumb
              garmentId={g.id}
              fit={item?.garmentId === g.id ? item.fit : g.defaultFit}
              fill={item?.fill ?? solidFill(g.defaultColor as PaletteColorName)}
              size={THUMB}
            />
          </Chip>
        ))}
      </ScrollView>

      {item && garment ? (
        <>
          {garment.fits.length > 0 ? (
            <Field label="Fit">
              <Segmented
                options={garment.fits.map((f) => ({ id: f.id, label: capitalize(f.label) }))}
                value={item.fit ?? garment.defaultFit ?? garment.fits[0]!.id}
                onChange={(fit) => edit((o) => updateItem(o, slot, { fit }))}
                testID="fit"
              />
            </Field>
          ) : null}

          <FillEditor fill={item.fill} onChange={(fn) => edit((o) => updateFill(o, slot, fn))} />

          {garment.canBeFlatOnly ? (
            <View style={styles.toggle}>
              <View style={styles.toggleText}>
                <Text style={styles.label}>{item.worn ? 'Worn' : 'Flat-lay only'}</Text>
                <Text style={styles.caption}>
                  {item.worn
                    ? 'Shown on the mannequin and in the flat-lay.'
                    : 'Only shown in the flat-lay column.'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Item worn"
                value={item.worn}
                onValueChange={(worn) => edit((o) => updateItem(o, slot, { worn }))}
                trackColor={{ true: colors.accent, false: colors.border }}
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => edit((o) => removeItem(o, slot))}
            style={styles.remove}
          >
            <Text style={styles.removeText}>Remove item</Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.caption}>Nothing here yet. Pick one above.</Text>
      )}
    </View>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  row: { gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  toggleText: { flex: 1, gap: spacing.xxs },
  label: { ...typography.label, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  remove: { alignSelf: 'flex-start', paddingVertical: spacing.sm },
  removeText: { ...typography.label, color: colors.danger },
});
