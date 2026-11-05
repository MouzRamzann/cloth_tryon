import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Generating } from '../look/Generating';
import { Result } from '../look/Result';
import { DEFAULT_BODY } from '@/lib/body';
import { buildSpec, DEFAULT_OUTFIT } from '@/lib/outfit';
import type { RenderOptions } from '@/lib/render/RenderProvider';
import { useLookStore } from '@/store/lookStore';

const mockRender = jest.fn(async (_spec: unknown, opts: RenderOptions) => {
  opts.onProgress?.({ step: 'preparing', progress: 0.1 });
  opts.onProgress?.({ step: 'styling', progress: 0.5 });
  opts.onProgress?.({ step: 'finishing', progress: 1 });
  return {
    imageUri: `file:///looks/${opts.format}.png`,
    itemImageUris: ['file:///items/a.png'],
    meta: { provider: 'mock', ms: 2500, cached: [] },
  };
});

jest.mock('@/lib/render', () => ({
  renderProvider: { render: (...args: [unknown, RenderOptions]) => mockRender(...args) },
}));
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));
const mockRouter = jest.requireMock('expo-router').router as Record<string, jest.Mock>;

const spec = buildSpec(DEFAULT_BODY, DEFAULT_OUTFIT, 'studio');

describe('render flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLookStore.setState({ spec, format: 'pinterest', results: {}, regenerations: 0 });
  });

  it('Generating calls the provider, stores the result and opens the result screen', async () => {
    await render(<Generating />);
    await act(async () => {});
    expect(mockRender).toHaveBeenCalledWith(
      spec,
      expect.objectContaining({ format: 'pinterest', quality: 'hd' }),
    );
    expect(useLookStore.getState().results.pinterest?.imageUri).toBe('file:///looks/pinterest.png');
    expect(mockRouter.replace).toHaveBeenCalledWith('/result');
  });

  it('Result shows the image and renders a new format on switch', async () => {
    useLookStore.setState({
      results: {
        pinterest: {
          imageUri: 'file:///looks/p.png',
          itemImageUris: [],
          meta: { provider: 'mock', ms: 2500, cached: [] },
        },
      },
    });
    await render(<Result />);
    expect(screen.getByLabelText('Lookbook image, Pinterest 2:3').props.source).toEqual({
      uri: 'file:///looks/p.png',
    });
    expect(mockRender).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('radio', { name: 'Story' }));
    await act(async () => {});
    expect(mockRender).toHaveBeenCalledWith(spec, expect.objectContaining({ format: 'story' }));
    expect(screen.getByLabelText('Lookbook image, Story 9:16')).toBeOnTheScreen();
  });

  it('Regenerate clears results and reruns; Edit outfit goes back to the builder', async () => {
    useLookStore.setState({
      results: {
        pinterest: {
          imageUri: 'file:///p.png',
          itemImageUris: [],
          meta: { provider: 'mock', ms: 1, cached: [] },
        },
      },
    });
    await render(<Result />);
    await fireEvent.press(screen.getByRole('button', { name: 'Regenerate' }));
    expect(useLookStore.getState().regenerations).toBe(1);
    expect(useLookStore.getState().results).toEqual({});
    expect(mockRouter.replace).toHaveBeenCalledWith('/generating');
    await fireEvent.press(screen.getByRole('button', { name: 'Edit outfit' }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/outfit');
  });
});
