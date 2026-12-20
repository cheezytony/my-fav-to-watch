import { fireEvent, render, screen } from '@testing-library/react-native';
import { Segmented } from '../segmented';

const OPTIONS = [
  { value: 'private' as const, label: 'Private' },
  { value: 'public' as const, label: 'Public' },
];

describe('Segmented', () => {
  it('reports a new pick and ignores a tap on the tab already chosen', async () => {
    const onChange = jest.fn();

    await render(<Segmented options={OPTIONS} value="private" onChange={onChange} accessibilityLabel="Who can see it" />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Private' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Public' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('public');
  });

  it('shows the pending tab as chosen and busy, and holds the others until the answer is in', async () => {
    const onChange = jest.fn();

    await render(<Segmented options={OPTIONS} value="private" pendingValue="public" onChange={onChange} accessibilityLabel="Who can see it" />);

    const pending = screen.getByRole('tab', { name: 'Public' });
    const other = screen.getByRole('tab', { name: 'Private' });

    expect(pending.props.accessibilityState).toEqual(expect.objectContaining({ selected: true, busy: true }));
    expect(other.props.accessibilityState).toEqual(expect.objectContaining({ selected: false, disabled: true }));

    await fireEvent.press(other);

    expect(onChange).not.toHaveBeenCalled();
  });
});
