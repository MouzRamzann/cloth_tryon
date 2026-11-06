import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { OutfitBuilder } from '../outfit/OutfitBuilder';
import { DEFAULT_BODY } from '@/lib/body';
import { DEFAULT_OUTFIT } from '@/lib/outfit';
import { historyOf } from '@/lib/history';
import { useBodyStore } from '@/store/bodyStore';
import { useLookStore } from '@/store/lookStore';
import { useOutfitStore } from '@/store/outfitStore';

// Skia drawing is covered by the CanvasKit tests; here we test the editing flow.
jest.mock('../figure/FlatThumb', () => ({ FlatThumb: () => null }));
// The GL view is covered by the human3d tests; a tap reports a slot.
jest.mock('../three/HumanView', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    HumanView: ({ onSelectSlot }: { onSelectSlot: (s: string) => void }) => (
      <Pressable testID="outfit-stage" onPress={() => onSelectSlot('watch')} />
    ),
  };
});
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
const mockRouter = jest.requireMock('expo-router').router as Record<string, jest.Mock>;
jest.mock('../look/ScenePickerSheet', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    ScenePickerSheet: ({ visible, onPick }: { visible: boolean; onPick: (s: string) => void }) =>
      visible ? <Pressable testID="pick-cafe" onPress={() => onPick('cafe')} /> : null,
  };
});

const state = () => useOutfitStore.getState().history.present;

describe('OutfitBuilder', () => {
  beforeEach(() => {
    useBodyStore.setState({ body: DEFAULT_BODY });
    useOutfitStore.setState({ history: historyOf(DEFAULT_OUTFIT) });
  });

  it('picks a garment, fit and patterned fill, with undo and redo', async () => {
    await render(<OutfitBuilder />);
    await fireEvent.press(screen.getByTestId('tab-outer'));
    await fireEvent.press(screen.getByTestId('garment-zip-up-hoodie'));
    expect(state().outer?.garmentId).toBe('zip-up-hoodie');

    await fireEvent.press(
      within(screen.getByTestId('fit')).getByRole('radio', { name: 'Oversized' }),
    );
    expect(state().outer?.fit).toBe('oversized');

    await fireEvent.press(screen.getByTestId('fill-tartan'));
    expect(state().outer?.fill.type).toBe('tartan');
    expect(state().outer?.fill.colors).toHaveLength(3);

    await fireEvent.press(
      within(screen.getByTestId('color-slot')).getByRole('radio', { name: 'Line' }),
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'mustard' }));
    expect(state().outer?.fill.colors?.[2]).toEqual(['mustard', '#C9A13B']);

    await fireEvent.press(
      within(screen.getByTestId('scale')).getByRole('radio', { name: 'Large' }),
    );
    expect(state().outer?.fill.scale).toBe('large');

    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(state().outer?.fill.scale).toBe('medium');
    await fireEvent.press(screen.getByRole('button', { name: 'Redo' }));
    expect(state().outer?.fill.scale).toBe('large');
  });

  it('tapping a garment on the mannequin jumps to its slot', async () => {
    await render(<OutfitBuilder />);
    await fireEvent.press(screen.getByTestId('outfit-stage'));
    expect(screen.getByRole('tab', { name: 'Accessories', selected: true })).toBeOnTheScreen();
    expect(screen.getByTestId('accessory-watch').props.accessibilityState.selected).toBe(true);
  });

  it('adds an accessory as flat-lay only and removes items', async () => {
    await render(<OutfitBuilder />);
    await fireEvent.press(screen.getByTestId('tab-accessories'));
    await fireEvent.press(screen.getByTestId('accessory-watch'));
    await fireEvent.press(screen.getByTestId('garment-watch'));
    await fireEvent(screen.getByLabelText('Item worn'), 'valueChange', false);
    expect(state().watch?.worn).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove item' }));
    expect(state().watch).toBeUndefined();
  });

  it('Create my look opens the scene picker, then starts generating with the chosen scene', async () => {
    await render(<OutfitBuilder />);
    expect(screen.queryByTestId('pick-cafe')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Create my look' }));
    await fireEvent.press(screen.getByTestId('pick-cafe'));
    const look = useLookStore.getState();
    expect(look.spec?.scene).toBe('cafe');
    expect(look.spec?.items.map((i) => i.type)).toEqual([
      'crew-neck t-shirt',
      'straight jeans',
      'low-top sneakers',
    ]);
    expect(mockRouter.push).toHaveBeenCalledWith('/generating');
  });
});
