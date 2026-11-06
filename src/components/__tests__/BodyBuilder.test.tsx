import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { BodyBuilder } from '../body/BodyBuilder';
import { DEFAULT_BODY, shapeForBuild } from '@/lib/body';
import { useBodyStore } from '@/store/bodyStore';

// The 3D view is covered by the human3d tests and the browser review; here we test the controls.
jest.mock('../three/HumanView', () => ({ HumanView: () => null }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const body = () => useBodyStore.getState().body;

describe('BodyBuilder', () => {
  beforeEach(() => useBodyStore.setState({ body: DEFAULT_BODY }));

  it('updates the store live when controls change', async () => {
    await render(<BodyBuilder />);
    await fireEvent.press(
      within(screen.getByTestId('build')).getByRole('radio', { name: 'Broad' }),
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Man' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'deep brown' }));
    await fireEvent.press(screen.getByTestId('hair-curly'));
    await fireEvent.press(screen.getByRole('radio', { name: 'auburn' }));
    expect(body()).toMatchObject({
      build: 'broad',
      presentation: 'man',
      skinTone: 'deep-brown',
      hairStyle: 'curly',
      hairColor: 'auburn',
    });
    expect(body().shape).toEqual(shapeForBuild('broad'));
    expect(screen.getByText('voluminous curly auburn hair, afro')).toBeOnTheScreen();
  });

  it('drags a shape slider and can reset to the preset', async () => {
    await render(<BodyBuilder />);
    const arms = screen.getByTestId('shape-arms-track');
    await fireEvent(arms, 'layout', { nativeEvent: { layout: { width: 200 } } });
    await fireEvent(arms, 'responderGrant', { nativeEvent: { locationX: 100, pageX: 100 } });
    await fireEvent(arms, 'responderMove', { nativeEvent: { pageX: 180 } });
    expect(body().shape.arms).toBeCloseTo(0.8);
    expect(screen.getByText('customised')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /Reset to Average/ }));
    expect(body().shape.arms).toBe(0);
  });

  it('shows height in centimetres and hides bust for men', async () => {
    await render(<BodyBuilder />);
    expect(within(screen.getByTestId('shape-height')).getByText(/^\d{3} cm$/)).toBeOnTheScreen();
    expect(screen.getByTestId('shape-bust')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Man' }));
    expect(screen.queryByTestId('shape-bust')).toBeNull();
  });
});
