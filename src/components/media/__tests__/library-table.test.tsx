import { fireEvent, render, screen } from '@testing-library/react-native';
import type { LibraryEntry, MediaItem } from '@/types';
import { LibraryTable } from '../library-table';

const item: MediaItem = {
  id: 'tmdb_1',
  kind: 'movie',
  title: 'Copper Sky',
  creator: 'Femi Lawal',
  year: 2017,
  genres: ['Science fiction'],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
};

const entry: LibraryEntry = { id: 'e1', userId: 'u1', item, status: 'finished', rating: 0, note: '', isPublic: true, addedAt: '2026-12-23T00:00:00Z' };

describe('LibraryTable', () => {
  it('shows the four columns, and opens a row when it is pressed', async () => {
    const onOpen = jest.fn();

    await render(<LibraryTable entries={[entry]} onOpen={onOpen} onRemove={jest.fn()} />);

    expect(screen.getByText('Your rating')).toBeTruthy();
    expect(screen.queryByText('Genre')).toBeNull();
    expect(screen.getByText('Not rated')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Copper Sky, Movie, Watched'));

    expect(onOpen).toHaveBeenCalledWith(entry);
  });

  it('adds Genre and Added on the largest screens', async () => {
    await render(<LibraryTable entries={[entry]} onOpen={jest.fn()} onRemove={jest.fn()} wideColumns />);

    expect(screen.getByText('Genre')).toBeTruthy();
    expect(screen.getByText('Science fiction')).toBeTruthy();
  });

  it('picks a row instead of opening it while picking, with no remove button', async () => {
    const onOpen = jest.fn();
    const onToggle = jest.fn();

    await render(<LibraryTable entries={[entry]} onOpen={onOpen} onRemove={jest.fn()} pick={{ isPicked: () => false, onToggle, full: false }} />);
    await fireEvent.press(screen.getByLabelText('Copper Sky, Movie, Watched'));

    expect(onToggle).toHaveBeenCalledWith(entry);
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Remove Copper Sky from your library')).toBeNull();
  });
});
