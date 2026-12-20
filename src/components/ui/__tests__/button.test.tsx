import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from '../button';

describe('Button', () => {
  it('runs its press handler when it is not busy', async () => {
    const onPress = jest.fn();

    await render(<Button label="Create playlist" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Create playlist' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('turns into a busy spinner and ignores presses while its request is pending', async () => {
    const onPress = jest.fn();

    await render(<Button label="Create playlist" loading onPress={onPress} />);

    const button = screen.getByRole('button', { name: 'Create playlist' });

    expect(button.props.accessibilityState).toEqual(expect.objectContaining({ busy: true, disabled: true }));

    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
  });
});
