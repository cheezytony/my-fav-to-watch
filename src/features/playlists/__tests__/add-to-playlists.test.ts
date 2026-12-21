import {
  addToPlaylistsLabel,
  playlistsAddMessages,
  playlistsHolding,
  settledPlaylists,
  sortPlaylistResults,
  withItemsInPlaylists,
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

describe('addToPlaylistsLabel', () => {
  it('counts the playlists', () => {
    expect(addToPlaylistsLabel(0)).toBe('Add to playlists');
    expect(addToPlaylistsLabel(1)).toBe('Add to 1 playlist');
    expect(addToPlaylistsLabel(3)).toBe('Add to 3 playlists');
  });
});

describe('playlistsAddMessages', () => {
  const titleOf = (id: string): string | undefined => (id === 'z' ? undefined : `List ${id}`);

  it('names the playlists that took the title', () => {
    expect(playlistsAddMessages({ added: [playlist('a'), playlist('b')], failed: [] }, titleOf)).toEqual({ success: 'Added to “List a”, “List b”.' });
  });

  it('says which ones refused, and why', () => {
    expect(playlistsAddMessages({ added: [playlist('a')], failed: [{ playlistId: 'b', error: refused }] }, titleOf)).toEqual({
      success: 'Added to “List a”.',
      error: 'Couldn’t add it to “List b”. You aren’t in that playlist.',
    });
  });

  it('speaks of several titles as them', () => {
    expect(playlistsAddMessages({ added: [], failed: [{ playlistId: 'b', error: refused }] }, titleOf, 3)).toEqual({
      error: 'Couldn’t add them to “List b”. You aren’t in that playlist.',
    });
  });

  it('falls back to a count when a name is unknown', () => {
    expect(playlistsAddMessages({ added: [], failed: [{ playlistId: 'z', error: refused }] }, titleOf)).toEqual({
      error: 'Couldn’t add it to 1 playlist. You aren’t in that playlist.',
    });
  });
});
