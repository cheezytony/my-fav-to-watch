import { act, renderHook } from '@testing-library/react-native';
import type { AddOutcome } from '@/features/library/add-entries';
import { useAddEntries } from '@/hooks/api/use-library';
import { useQuickAdd } from '@/hooks/use-quick-add';
import type { LibraryEntry, MediaItem } from '@/types';

jest.mock('@/hooks/api/use-library', () => ({ useAddEntries: jest.fn() }));
jest.mock('@/api/item-memory', () => ({ rememberItems: jest.fn() }));

type Callbacks = { onSuccess: (outcome: AddOutcome) => void; onError: (error: { code: string; message: string }) => void; onUndone: () => void };

const item: MediaItem = {
  id: 'mbr_1',
  kind: 'album',
  title: 'Made In Lagos',
  creator: 'Wizkid',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
};

const entry: LibraryEntry = { id: 'e1', userId: 'u1', item, status: 'unwatched', rating: 0, note: '', isPublic: true, addedAt: '2026-12-23T00:00:00Z' };

describe('useQuickAdd', () => {
  const mutate = jest.fn();

  beforeEach(() => {
    mutate.mockReset();
    jest.mocked(useAddEntries).mockReturnValue({ mutate } as unknown as ReturnType<typeof useAddEntries>);
  });

  it('sends the one title with the add sheet’s defaults and reports it added', async () => {
    const { result } = await renderHook(() => useQuickAdd(item));

    await act(() => result.current.add());

    // Shown as added while the Undo pop-up counts down.
    expect(result.current.state).toEqual({ kind: 'held' });
    expect(mutate).toHaveBeenCalledWith({ itemIds: ['mbr_1'], rating: 0, note: '', isPublic: true }, expect.any(Object));

    const callbacks = mutate.mock.calls[0]?.[1] as Callbacks;

    await act(() => callbacks.onSuccess({ added: [entry], alreadyIds: [], failed: [] }));
    expect(result.current.state).toEqual({ kind: 'added', entry });
  });

  it('ignores a second tap while the first is going in, and keeps the error when it fails', async () => {
    const { result } = await renderHook(() => useQuickAdd(item));

    await act(() => result.current.add());
    await act(() => result.current.add());
    expect(mutate).toHaveBeenCalledTimes(1);

    const callbacks = mutate.mock.calls[0]?.[1] as Callbacks;

    await act(() => callbacks.onError({ code: 'NETWORK', message: 'Network is down.' }));
    expect(result.current.state).toEqual({ kind: 'failed', message: 'Network is down.' });
  });

  it('goes back to the Add button on Undo', async () => {
    const { result } = await renderHook(() => useQuickAdd(item));

    await act(() => result.current.add());
    await act(() => (mutate.mock.calls[0]?.[1] as Callbacks).onUndone());
    expect(result.current.state).toEqual({ kind: 'idle' });
  });
});
