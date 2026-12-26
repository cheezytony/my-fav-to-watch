import { removePlaylistItemConfirm, withoutPlaylistItem, withoutPlaylistItems } from '@/features/playlists/remove-item';
import type { ApiResult } from '@/hooks/use-api-request';
import type { MediaItem, Playlist, PublicUser } from '@/types';

const item = (id: string): MediaItem => ({ id, kind: 'movie', title: id, creator: '', year: 2020, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' });

const playlist = (ids: string[]): ApiResult<Playlist> => ({
  data: {
    id: 'p1',
    title: 'Friday films',
    description: '',
    visibility: 'private',
    owner: { id: 'u1' } as PublicUser,
    members: [],
    items: ids.map(item),
    inviteCode: 'ABCD-EFGH',
    palette: ['#000000', '#FFFFFF'],
    groupId: null,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
  meta: null,
});

describe('removing a playlist title', () => {
  it('drops the title so the ones below it move up a rank', () => {
    expect(withoutPlaylistItem(playlist(['a', 'b', 'c']), 'a').data.items.map((each) => each.id)).toEqual(['b', 'c']);
  });

  it('gives back a playlist without that title unchanged', () => {
    const before = playlist(['a']);

    expect(withoutPlaylistItem(before, 'z')).toBe(before);
  });

  it('says everyone loses the title when the playlist is shared', () => {
    expect(removePlaylistItemConfirm('Heat', 'Friday films', 3).message).toContain('for everyone in it');
    expect(removePlaylistItemConfirm('Heat', 'Friday films', 1).message).not.toContain('everyone');
  });

  it('takes several titles out at once, the rest keeping their order', () => {
    const before = playlist(['a', 'b', 'c', 'd']);

    expect(withoutPlaylistItems(before, ['b', 'd', 'z']).data.items.map((each) => each.id)).toEqual(['a', 'c']);
    expect(withoutPlaylistItems(before, ['z'])).toBe(before);
  });
});
