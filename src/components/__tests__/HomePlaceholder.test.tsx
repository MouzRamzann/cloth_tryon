import { render, screen } from '@testing-library/react-native';

import { HomePlaceholder } from '../HomePlaceholder';
import { APP_NAME } from '@/constants/app';
import { PALETTE } from '@/lib/palette';

describe('HomePlaceholder', () => {
  it('shows the app name, every palette swatch and the sample spec hash', async () => {
    await render(<HomePlaceholder />);
    expect(screen.getByText(APP_NAME)).toBeOnTheScreen();
    for (const c of PALETTE) expect(screen.getByTestId(`swatch-${c.name}`)).toBeOnTheScreen();
    expect(screen.getByTestId('spec-hash').props.children.join('')).toMatch(/^[0-9a-f]{16}…$/);
  });
});
