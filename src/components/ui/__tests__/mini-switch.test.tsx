import { fireEvent, render, screen } from '@testing-library/react-native';
import { MiniSwitch } from '../mini-switch';

describe('MiniSwitch', () => {
  it('shows its small label and reports whether it is on', async () => {
    await render(<MiniSwitch label="Can edit" accessibilityLabel="Let Ada edit" value onChange={jest.fn()} />);

    expect(screen.getByText('Can edit')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Let Ada edit' }).props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
  });

  it('asks for the opposite value when pressed', async () => {
    const onChange = jest.fn();

    await render(<MiniSwitch label="Can edit" value={false} onChange={onChange} />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Can edit' }));

    expect(onChange).toHaveBeenCalledWith(true);
  });
});
