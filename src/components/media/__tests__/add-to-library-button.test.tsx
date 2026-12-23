import { fireEvent, render, screen } from '@testing-library/react-native';
import type { QuickAddState } from '@/features/library/quick-add';
import { useQuickAdd } from '@/hooks/use-quick-add';
import type { LibraryEntry, MediaItem } from '@/types';
import { AddToLibraryButton } from '../add-to-library-button';

jest.mock('@/hooks/use-quick-add', () => ({ useQuickAdd: jest.fn() }));

const item: MediaItem = {
  id: 'mbr_1',
  kind: 'track',
  title: 'Essence',
  creator: 'Wizkid',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
};

const entry: LibraryEntry = { id: 'e1', userId: 'u1', item, status: 'unwatched', rating: 0, note: '', isPublic: true, addedAt: '2026-12-23T00:00:00Z' };

const withState = (state: QuickAddState, add = jest.fn()): jest.Mock => {
  jest.mocked(useQuickAdd).mockReturnValue({ state, add });

  return add;
};

describe('AddToLibraryButton', () => {
  it('adds the title on one tap, without opening a sheet', async () => {
    const add = withState({ kind: 'idle' });
    const onOpenEntry = jest.fn();

    await render(<AddToLibraryButton item={item} entry={undefined} onOpenEntry={onOpenEntry} />);
    await fireEvent.press(screen.getByLabelText('Add Essence to your library'));

    expect(add).toHaveBeenCalledTimes(1);
    expect(onOpenEntry).not.toHaveBeenCalled();
  });

  it('says it went in and then opens the new entry', async () => {
    withState({ kind: 'added', entry });
    const onOpenEntry = jest.fn();

    await render(<AddToLibraryButton item={item} entry={undefined} onOpenEntry={onOpenEntry} />);

    expect(screen.getByText('Added to your library as unheard.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Open in your library'));
    expect(onOpenEntry).toHaveBeenCalledWith(entry);
  });

  it('opens the entry the library already has, with no add button', async () => {
    withState({ kind: 'idle' });

    await render(<AddToLibraryButton item={item} entry={entry} onOpenEntry={jest.fn()} />);

    expect(screen.getByText('Open in your library')).toBeTruthy();
    expect(screen.queryByLabelText('Add Essence to your library')).toBeNull();
  });

  it('says when the library already had it, and shows why an add failed', async () => {
    withState({ kind: 'already' });
    const { rerender } = await render(<AddToLibraryButton item={item} entry={undefined} onOpenEntry={jest.fn()} />);

    expect(screen.getByText('It was already in your library.')).toBeTruthy();

    withState({ kind: 'failed', message: 'Network is down.' });
    await rerender(<AddToLibraryButton item={item} entry={undefined} onOpenEntry={jest.fn()} />);

    expect(screen.getByText('Network is down.')).toBeTruthy();
    expect(screen.getByLabelText('Add Essence to your library')).toBeTruthy();
  });
});
