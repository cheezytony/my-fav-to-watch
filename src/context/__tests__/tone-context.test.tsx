import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AppText } from '@/components/ui/app-text';
import { DARK_COLORS, LIGHT_COLORS } from '@/theme';
import { ToneProvider } from '../tone-context';

const colorOf = (text: string): unknown => {
  const styles = [screen.getByText(text).props.style].flat(Infinity) as { color?: string }[];

  return styles.reduce<string | undefined>((found, style) => style?.color ?? found, undefined);
};

const Line = ({ text }: { text: string }): ReactElement => <AppText>{text}</AppText>;

describe('ToneProvider', () => {
  it('gives the dark app cream text by default', async () => {
    await render(<Line text="In the app" />);

    expect(colorOf('In the app')).toBe(DARK_COLORS.text.primary);
  });

  it('gives onboarding dark ink text on its light cards', async () => {
    await render(
      <ToneProvider tone="light">
        <Line text="In onboarding" />
      </ToneProvider>,
    );

    expect(colorOf('In onboarding')).toBe(LIGHT_COLORS.text.primary);
  });
});
