import { fireEvent, render, screen } from '@testing-library/react-native';
import { PickedStrip } from '../picked-strip';
import type { MediaItem } from '@/types';

const item = (id: string, title: string): MediaItem => ({
  id,
  kind: 'movie',
  title,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

describe('PickedStrip', () => {
  it('shows the count and lets one pick or all of them go', async () => {
    const onRemove = jest.fn();
    const onClear = jest.fn();

    await render(<PickedStrip items={[item('a', 'Arrival'), item('b', 'Brazil')]} count={2} max={100} onRemove={onRemove} onClear={onClear} />);

    expect(screen.getByText('2 picked, up to 100')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Remove Brazil from your picks'));
    expect(onRemove).toHaveBeenCalledWith('b');

    await fireEvent.press(screen.getByLabelText('Clear all 2 picks'));
    expect(onClear).toHaveBeenCalled();
  });

  it('says when the limit is reached, and shows nothing with no picks', async () => {
    const { rerender } = await render(<PickedStrip items={[]} count={100} max={100} onRemove={jest.fn()} onClear={jest.fn()} />);

    expect(screen.getByText('100 picked, the most one add takes')).toBeTruthy();

    await rerender(<PickedStrip items={[]} count={0} max={100} onRemove={jest.fn()} onClear={jest.fn()} />);
    expect(screen.queryByText(/picked/)).toBeNull();
  });
});
