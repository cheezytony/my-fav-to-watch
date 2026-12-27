import { act, renderHook } from '@testing-library/react-native';
import type { AddOutcome } from '@/features/library/add-entries';
import { useAddEntries } from '@/hooks/api/use-library';
import { useQuickAddMany } from '@/hooks/use-quick-add-many';
import type { LibraryEntry, MediaItem } from '@/types';

jest.mock('@/hooks/api/use-library', () => ({ useAddEntries: jest.fn() }));
jest.mock('@/api/item-memory', () => ({ rememberItems: jest.fn() }));

type Callbacks = { onSuccess: (outcome: AddOutcome) => void; onError: (error: { code: string; message: string }) => void; onUndone: () => void };

const item = (id: string): MediaItem => ({
  id,
  kind: 'album',
  title: `Album ${id}`,
  creator: 'Wizkid',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

const picks = [item('a'), item('b')];
const entry: LibraryEntry = { id: 'e1', userId: 'u1', item: picks[0] as MediaItem, status: 'unwatched', rating: 0, note: '', isPublic: true, addedAt: '2026-12-26T00:00:00Z' };

describe('useQuickAddMany', () => {
  const mutate = jest.fn();
  let onProgress: ((progress: { done: number; total: number } | null) => void) | undefined;

  beforeEach(() => {
    mutate.mockReset();
    jest.mocked(useAddEntries).mockImplementation((options) => {
      onProgress = options?.onProgress;

      return { mutate } as unknown as ReturnType<typeof useAddEntries>;
    });
  });

  it('sends every pick with no status, so they go in as not watched yet, and keeps the outcome', async () => {
    const { result } = await renderHook(() => useQuickAddMany(picks));

    await act(() => result.current.add());

    expect(mutate).toHaveBeenCalledWith({ itemIds: ['a', 'b'], rating: 0, note: '', isPublic: true }, expect.any(Object));
    // Shown as added while the Undo pop-up counts down; progress starts once they are on their way.
    expect(result.current.state).toEqual({ kind: 'held' });

    await act(() => onProgress?.({ done: 25, total: 60 }));
    expect(result.current.state).toEqual({ kind: 'adding', progress: { done: 25, total: 60 } });

    const callbacks = mutate.mock.calls[0]?.[1] as Callbacks;
    const outcome: AddOutcome = { added: [entry], alreadyIds: ['b'], failed: [] };

    await act(() => callbacks.onSuccess(outcome));
    expect(result.current.state).toEqual({ kind: 'done', outcome });
  });

  it('ignores a second tap while they go in, and keeps every pick to retry when the add fails', async () => {
    const { result } = await renderHook(() => useQuickAddMany(picks));

    await act(() => result.current.add());
    await act(() => result.current.add());
    expect(mutate).toHaveBeenCalledTimes(1);

    const callbacks = mutate.mock.calls[0]?.[1] as Callbacks;
    const error = { code: 'NETWORK', message: 'Network is down.' };

    await act(() => callbacks.onError(error));
    expect(result.current.state).toEqual({ kind: 'done', outcome: { added: [], alreadyIds: [], failed: [{ itemId: 'a', error }, { itemId: 'b', error }] } });
  });

  it('goes back to idle on Undo, so Add works again', async () => {
    const { result } = await renderHook(() => useQuickAddMany(picks));

    await act(() => result.current.add());
    await act(() => (mutate.mock.calls[0]?.[1] as Callbacks).onUndone());
    expect(result.current.state).toEqual({ kind: 'idle' });

    await act(() => result.current.add());
    expect(mutate).toHaveBeenCalledTimes(2);
  });

  it('forgets the outcome once the picks change', async () => {
    const { result, rerender } = await renderHook(({ items }: { items: MediaItem[] }) => useQuickAddMany(items), { initialProps: { items: picks } });

    await act(() => result.current.add());
    await act(() => (mutate.mock.calls[0]?.[1] as Callbacks).onSuccess({ added: [entry], alreadyIds: [], failed: [] }));
    expect(result.current.state.kind).toBe('done');

    await rerender({ items: [item('c')] });
    expect(result.current.state).toEqual({ kind: 'idle' });
  });

  it('does nothing with no picks', async () => {
    const { result } = await renderHook(() => useQuickAddMany([]));

    await act(() => result.current.add());
    expect(mutate).not.toHaveBeenCalled();
  });
});
