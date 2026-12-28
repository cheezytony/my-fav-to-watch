import { fireEvent, render, screen } from '@testing-library/react-native';
import { SIZES } from '@/theme';
import { RemoveButton } from '../remove-button';

describe('RemoveButton', () => {
  it('draws at 24 px and removes when pressed', async () => {
    const onPress = jest.fn();

    await render(<RemoveButton accessibilityLabel="Remove Dune from your library" onPress={onPress} />);

    const button = screen.getByRole('button', { name: 'Remove Dune from your library' });

    expect(SIZES.removeButton).toBe(24);

    await fireEvent.press(button);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('turns into a busy spinner and ignores presses while the removal is on its way', async () => {
    const onPress = jest.fn();

    await render(<RemoveButton accessibilityLabel="Remove Dune" busy onPress={onPress} />);

    const button = screen.getByRole('button', { name: 'Remove Dune' });

    expect(button.props.accessibilityState).toEqual(expect.objectContaining({ busy: true, disabled: true }));

    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
  });
});
