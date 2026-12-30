import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SidePanel } from '../side-panel';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

describe('SidePanel', () => {
  it('shows its title, body and footer, and closes from its X', async () => {
    const onClose = jest.fn();

    await render(
      <SidePanel title="In your library" onClose={onClose} footer={<Text>Save</Text>}>
        <Text>Copper Sky</Text>
      </SidePanel>,
    );

    expect(screen.getByText('In your library')).toBeTruthy();
    expect(screen.getByText('Copper Sky')).toBeTruthy();
    expect(screen.getByText('Save')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
