import { act, renderHook } from '@testing-library/react-native';
import type { PlaylistsAddOutcome } from '@/features/playlists/add-to-playlists';
import { useAddToPlaylists, useTakeBackFromPlaylist } from '@/hooks/api/use-playlists';
import { usePlaylistTaps } from '@/hooks/use-playlist-taps';
import { canUndo, pressUndoFor } from '@/features/undo/undo-notes';
import type { MediaItem, Playlist } from '@/types';

jest.mock('@/hooks/api/use-playlists', () => ({ useAddToPlaylists: jest.fn(), useTakeBackFromPlaylist: jest.fn() }));
jest.mock('@/api/item-memory', () => ({ rememberItems: jest.fn() }));
jest.mock('@/features/undo/undo-notes', () => ({ canUndo: jest.fn(() => false), pressUndoFor: jest.fn(() => true) }));

const item = (id: string): MediaItem => ({
  id,
  kind: 'track',
  title: `Track ${id}`,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

const owner: Playlist['owner'] = { id: 'user-1', name: 'Ada Lovelace', handle: 'ada', bio: '', avatarPalette: ['#000000', '#FFFFFF'], favoriteGenres: [] };

const playlist = (id: string, itemIds: string[] = []): Playlist => ({
  id,
  title: `List ${id}`,
  description: '',
  visibility: 'private',
  owner,
  members: [owner],
  items: itemIds.map(item),
  inviteCode: 'CODE',
  palette: ['#000000', '#FFFFFF'],
  groupId: null,
  updatedAt: '2026-12-26T00:00:00.000Z',
});

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void };

const deferred = <T,>(): Deferred<T> => {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });

  return { promise, resolve, reject };
};

type AddCallbacks = {
  onSuccess?: (outcome: PlaylistsAddOutcome) => void;
  onError?: (error: { code: string; message: string }) => void;
  onUndone?: () => void;
};

let lastAdd: AddCallbacks = {};

describe('usePlaylistTaps', () => {
  const addAsync = jest.fn();
  const takeBackAsync = jest.fn();

  beforeEach(() => {
    addAsync.mockReset();
    takeBackAsync.mockReset();
    // The hook adds with mutate and its callbacks; this stand-in answers them from addAsync.
    const mutate = (variables: unknown, callbacks: AddCallbacks = {}): void => {
      lastAdd = callbacks;
      (addAsync(variables) as Promise<PlaylistsAddOutcome>).then(
        (outcome) => callbacks.onSuccess?.(outcome),
        (error: { code: string; message: string }) => callbacks.onError?.(error),
      );
    };

    jest.mocked(useAddToPlaylists).mockReturnValue({ mutate } as unknown as ReturnType<typeof useAddToPlaylists>);
    jest.mocked(useTakeBackFromPlaylist).mockReturnValue({ mutateAsync: takeBackAsync } as unknown as ReturnType<typeof useTakeBackFromPlaylist>);
  });

  it('adds only the titles the playlist lacks on the first tap, and ignores taps while busy', async () => {
    const pending = deferred<PlaylistsAddOutcome>();

    addAsync.mockReturnValue(pending.promise);

    const items = [item('x'), item('y')];
    const target = playlist('a', ['x']);
    const { result } = await renderHook(() => usePlaylistTaps(items));

    await act(() => result.current.tap(target));
    await act(() => result.current.tap(target));

    expect(addAsync).toHaveBeenCalledTimes(1);
    expect(addAsync).toHaveBeenCalledWith({ items: [items[1]], playlistIds: ['a'] });
    // Shown as added at once, while the request goes.
    expect(result.current.states.get('a')).toEqual({ kind: 'added', itemIds: ['y'] });

    await act(async () => {
      pending.resolve({ added: [playlist('a', ['x', 'y'])], failed: [] });
      await pending.promise;
    });

    expect(result.current.states.get('a')).toEqual({ kind: 'added', itemIds: ['y'] });
    expect(result.current.note).toEqual({ kind: 'added', playlistTitle: 'List a', count: 1 });
  });

  it('a second tap while the pop-up offers Undo presses that Undo, so there is one undo', async () => {
    addAsync.mockResolvedValue({ added: [playlist('a', ['x'])], failed: [] });
    jest.mocked(canUndo).mockReturnValue(true);

    const { result } = await renderHook(() => usePlaylistTaps([item('x')]));

    await act(async () => result.current.tap(playlist('a')));
    await act(async () => result.current.tap(playlist('a', ['x'])));

    expect(pressUndoFor).toHaveBeenCalledWith({ items: [item('x')], playlistIds: ['a'] });
    expect(takeBackAsync).not.toHaveBeenCalled();

    await act(async () => lastAdd.onUndone?.());

    expect(result.current.states.has('a')).toBe(false);
    expect(result.current.note).toEqual({ kind: 'removed', playlistTitle: 'List a', count: 1 });
    jest.mocked(canUndo).mockReturnValue(false);
  });

  it('takes back out only what it added on a second tap', async () => {
    addAsync.mockResolvedValue({ added: [playlist('a', ['x'])], failed: [] });
    takeBackAsync.mockResolvedValue(undefined);

    const { result } = await renderHook(() => usePlaylistTaps([item('x')]));

    await act(async () => result.current.tap(playlist('a')));
    expect(result.current.states.get('a')).toEqual({ kind: 'added', itemIds: ['x'] });

    await act(async () => result.current.tap(playlist('a', ['x'])));
    expect(takeBackAsync).toHaveBeenCalledWith({ playlistId: 'a', itemIds: ['x'] });
    expect(result.current.states.has('a')).toBe(false);
    expect(result.current.note).toEqual({ kind: 'removed', playlistTitle: 'List a', count: 1 });
  });

  it('keeps each playlist’s own answer when two are tapped at once', async () => {
    const first = deferred<PlaylistsAddOutcome>();
    const second = deferred<PlaylistsAddOutcome>();

    addAsync.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const { result } = await renderHook(() => usePlaylistTaps([item('x')]));

    await act(() => result.current.tap(playlist('a')));
    await act(() => result.current.tap(playlist('b')));

    await act(async () => {
      second.resolve({ added: [playlist('b', ['x'])], failed: [] });
      first.resolve({ added: [], failed: [{ playlistId: 'a', error: { code: 'FORBIDDEN', message: 'You can’t edit this one.' } }] });
      await Promise.all([first.promise, second.promise]);
    });

    expect(result.current.states.get('b')).toEqual({ kind: 'added', itemIds: ['x'] });
    expect(result.current.states.has('a')).toBe(false);
  });

  it('goes back to added and says why when the undo fails', async () => {
    addAsync.mockResolvedValue({ added: [playlist('a', ['x'])], failed: [] });
    takeBackAsync.mockRejectedValue({ code: 'NETWORK', message: 'Network is down.' });

    const { result } = await renderHook(() => usePlaylistTaps([item('x')]));

    await act(async () => result.current.tap(playlist('a')));
    await act(async () => result.current.tap(playlist('a', ['x'])));

    expect(result.current.states.get('a')).toEqual({ kind: 'added', itemIds: ['x'] });
    expect(result.current.note).toEqual({ kind: 'remove-failed', playlistTitle: 'List a', count: 1, message: 'Network is down.' });
  });

  it('does nothing when the playlist already holds every title', async () => {
    const { result } = await renderHook(() => usePlaylistTaps([item('x')]));

    await act(() => result.current.tap(playlist('a', ['x'])));
    expect(addAsync).not.toHaveBeenCalled();
  });
});
