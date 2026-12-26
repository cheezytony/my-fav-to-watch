import {
  missingItemIds,
  playlistsHolding,
  playlistTapMessage,
  settledPlaylists,
  sortPlaylistResults,
  withItemsInPlaylists,
  withoutItemsInPlaylist,
} from '@/features/playlists/add-to-playlists';
import type { ApiError, MediaItem, Playlist } from '@/types';

const item = (id: string): MediaItem => ({
  id,
  kind: 'movie',
  title: `Title ${id}`,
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
  updatedAt: '2026-12-20T00:00:00.000Z',
});

const refused: ApiError = { code: 'FORBIDDEN', message: 'You aren’t in that playlist.' };

describe('playlistsHolding', () => {
  it('finds the playlists that already hold the title', () => {
    const held = playlistsHolding([playlist('a', ['x']), playlist('b', ['y']), playlist('c', ['y', 'x'])], 'x');

    expect([...held]).toEqual(['a', 'c']);
  });

  it('counts a playlist as holding several titles only when it holds every one', () => {
    const held = playlistsHolding([playlist('a', ['x']), playlist('b', ['y', 'x']), playlist('c')], ['x', 'y']);

    expect([...held]).toEqual(['b']);
    expect([...playlistsHolding([playlist('a')], [])]).toEqual([]);
  });
});

describe('withItemsInPlaylists', () => {
  it('adds the title at the end of each picked playlist, once', () => {
    const next = withItemsInPlaylists([playlist('a', ['y']), playlist('b', ['x']), playlist('c')], ['a', 'b'], [item('x')]);

    expect(next.map((list) => list.items.map((held) => held.id))).toEqual([['y', 'x'], ['x'], []]);
  });

  it('adds several titles in pick order, leaving out ones a playlist holds and repeats', () => {
    const next = withItemsInPlaylists([playlist('a', ['y']), playlist('b')], ['a', 'b'], [item('x'), item('y'), item('z'), item('x')]);

    expect(next.map((list) => list.items.map((held) => held.id))).toEqual([
      ['y', 'x', 'z'],
      ['x', 'y', 'z'],
    ]);
  });
});

describe('sortPlaylistResults', () => {
  it('pairs each picked playlist with its result', () => {
    const saved = playlist('a', ['x']);
    const outcome = sortPlaylistResults(['a', 'b'], [
      { status: 'fulfilled', value: saved },
      { status: 'rejected', reason: refused },
    ]);

    expect(outcome.added).toEqual([saved]);
    expect(outcome.failed).toEqual([{ playlistId: 'b', error: refused }]);
  });
});

describe('settledPlaylists', () => {
  it('keeps what the server saved and puts refused playlists back as they were', () => {
    const before = [playlist('a'), playlist('b'), playlist('c')];
    const optimistic = withItemsInPlaylists(before, ['a', 'b'], [item('x')]);
    const saved = { ...playlist('a', ['x']), updatedAt: '2026-12-21T00:00:00.000Z' };
    const next = settledPlaylists(optimistic, before, { added: [saved], failed: [{ playlistId: 'b', error: refused }] });

    expect(next[0]).toBe(saved);
    expect(next[1]?.items).toEqual([]);
    expect(next[2]).toBe(optimistic[2]);
  });
});

describe('missingItemIds', () => {
  it('keeps only the titles the playlist doesn’t hold, in the order given', () => {
    expect(missingItemIds(playlist('a', ['x']), ['y', 'x', 'z'])).toEqual(['y', 'z']);
    expect(missingItemIds(undefined, ['y'])).toEqual(['y']);
  });
});

describe('withoutItemsInPlaylist', () => {
  it('takes the titles out of that playlist only, keeping the order of the rest', () => {
    const lists = [playlist('a', ['x', 'y', 'z']), playlist('b', ['x'])];
    const next = withoutItemsInPlaylist(lists, 'a', ['x', 'z']);

    expect(next[0]?.items.map((entry) => entry.id)).toEqual(['y']);
    expect(next[1]).toBe(lists[1]);
  });

  it('leaves a playlist alone when it holds none of them', () => {
    const lists = [playlist('a', ['x'])];

    expect(withoutItemsInPlaylist(lists, 'a', ['q'])[0]).toBe(lists[0]);
  });
});

describe('playlistTapMessage', () => {
  it('says what went in, and how to undo it', () => {
    expect(playlistTapMessage({ kind: 'added', playlistTitle: 'Road trip', count: 1 })).toEqual({ success: 'Added to “Road trip”. Tap it again to take it back out.' });
    expect(playlistTapMessage({ kind: 'added', playlistTitle: 'Road trip', count: 3 })).toEqual({ success: 'Added to “Road trip”. Tap it again to take them back out.' });
  });

  it('says what came back out', () => {
    expect(playlistTapMessage({ kind: 'removed', playlistTitle: 'Road trip', count: 2 })).toEqual({ success: 'Took them back out of “Road trip”.' });
  });

  it('passes on why a tap failed', () => {
    expect(playlistTapMessage({ kind: 'add-failed', playlistTitle: 'Road trip', count: 1, message: refused.message })).toEqual({
      error: 'Couldn’t add it to “Road trip”. You aren’t in that playlist.',
    });
    expect(playlistTapMessage({ kind: 'remove-failed', playlistTitle: 'Road trip', count: 2, message: 'Network is down.' })).toEqual({
      error: 'Couldn’t take them out of “Road trip”. Network is down.',
    });
  });
});
