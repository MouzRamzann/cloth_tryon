import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { BodyBuilder } from '../body/BodyBuilder';
import { DEFAULT_BODY } from '@/lib/body';
import { useBodyStore } from '@/store/bodyStore';

// The Skia canvas itself is covered by the template tests; here we test the controls.
jest.mock('../three/MannequinView', () => ({ MannequinView: () => null }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

describe('BodyBuilder', () => {
  beforeEach(() => useBodyStore.setState({ body: DEFAULT_BODY }));

  it('updates the store live when controls change', async () => {
    await render(<BodyBuilder />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Broad' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Man' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'deep brown' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Curly' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'auburn' }));
    expect(useBodyStore.getState().body).toEqual({
      ...DEFAULT_BODY,
      build: 'broad',
      presentation: 'man',
      skinTone: 'deep-brown',
      hairStyle: 'curly',
      hairColor: 'auburn',
    });
    expect(screen.getByText('voluminous curly auburn hair, shoulder length')).toBeOnTheScreen();
  });

  it('marks the selected option', async () => {
    await render(<BodyBuilder />);
    const build = within(screen.getByTestId('build'));
    expect(build.getByRole('radio', { name: 'Average', selected: true })).toBeOnTheScreen();
    expect(build.getByRole('radio', { name: 'Slim', selected: false })).toBeOnTheScreen();
  });
});
