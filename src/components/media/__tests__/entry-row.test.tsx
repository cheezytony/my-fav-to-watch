import { fireEvent, render, screen } from '@testing-library/react-native';
import { EntryRow } from '../entry-row';
import type { LibraryEntry } from '@/types';

const entry: LibraryEntry = {
  id: 'e1',
  userId: 'u1',
  item: { id: 'tmm_1', kind: 'movie', title: 'Dune', creator: 'Denis Villeneuve', year: 2021, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' },
  status: 'finished',
  rating: 0,
  note: '',
  isPublic: true,
  addedAt: '2026-12-01T00:00:00.000Z',
};

describe('EntryRow', () => {
  it('opens the entry and offers remove when the list is not picking', async () => {
    const onPress = jest.fn();
    const onRemove = jest.fn();

    await render(<EntryRow entry={entry} onPress={onPress} onRemove={onRemove} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Dune, Movie, Watched' }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByLabelText('Remove Dune from your library')).toBeTruthy();
  });

  it('floats a type badge off the bottom of the poster', async () => {
    await render(<EntryRow entry={entry} onPress={jest.fn()} />);

    expect(screen.getByText('Movie')).toBeTruthy();
  });

  it('picks instead of opening while the list is picking, with no remove button', async () => {
    const onPress = jest.fn();
    const onToggle = jest.fn();

    await render(<EntryRow entry={entry} onPress={onPress} onRemove={jest.fn()} pick={{ picked: true, onToggle }} />);
    const row = screen.getByRole('checkbox', { name: 'Dune, Movie, Watched' });

    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await fireEvent.press(row);
    expect(onToggle).toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Remove Dune from your library')).toBeNull();
  });

  it('cannot be picked once the most a change takes are picked', async () => {
    const onToggle = jest.fn();

    await render(<EntryRow entry={entry} pick={{ picked: false, onToggle, blocked: true }} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Dune, Movie, Watched' }));
    expect(onToggle).not.toHaveBeenCalled();
  });
});
