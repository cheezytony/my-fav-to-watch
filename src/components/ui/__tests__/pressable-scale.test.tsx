import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { PressableScale } from '../pressable-scale';

describe('PressableScale', () => {
  it('runs the press handlers it is given', async () => {
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();

    await render(
      <PressableScale accessibilityRole="button" onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Text>Join</Text>
      </PressableScale>,
    );

    const button = screen.getByRole('button');

    await fireEvent(button, 'pressIn', { nativeEvent: {} });
    await fireEvent(button, 'pressOut', { nativeEvent: {} });
    await fireEvent.press(button);

    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('accepts the same style and children callbacks as Pressable', async () => {
    await render(
      <PressableScale accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
        {({ pressed }) => <Text>{pressed ? 'Held' : 'Idle'}</Text>}
      </PressableScale>,
    );

    expect(screen.getByText('Idle')).toBeTruthy();

    await fireEvent(screen.getByRole('button'), 'pressIn', { nativeEvent: {} });

    expect(screen.getByText('Held')).toBeTruthy();
  });

  it('does nothing while disabled', async () => {
    const onPress = jest.fn();

    await render(
      <PressableScale accessibilityRole="button" disabled onPress={onPress}>
        <Text>Join</Text>
      </PressableScale>,
    );

    await fireEvent.press(screen.getByRole('button'));

    expect(onPress).not.toHaveBeenCalled();
  });
});
