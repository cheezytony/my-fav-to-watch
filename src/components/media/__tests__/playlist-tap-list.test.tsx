import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PlaylistTapState } from '@/features/playlists/add-to-playlists';
import type { Playlist } from '@/types';
import { PlaylistTapList } from '../playlist-tap-list';

const owner: Playlist['owner'] = { id: 'user-1', name: 'Ada Lovelace', handle: 'ada', bio: '', avatarPalette: ['#000000', '#FFFFFF'], favoriteGenres: [] };

const playlist = (id: string, title: string): Playlist => ({
  id,
  title,
  description: '',
  visibility: 'private',
  owner,
  members: [owner],
  items: [],
  inviteCode: 'CODE',
  palette: ['#000000', '#FFFFFF'],
  groupId: null,
  updatedAt: '2026-12-26T00:00:00.000Z',
});

const lists = [playlist('a', 'Road trip'), playlist('b', 'Sunday'), playlist('c', 'Gym')];

describe('PlaylistTapList', () => {
  it('adds on a tap, and offers undo on a playlist it just added to', async () => {
    const onTap = jest.fn();
    const states = new Map<string, PlaylistTapState>([['b', { kind: 'added', itemIds: ['x'] }]]);

    await render(<PlaylistTapList playlists={lists} heldIds={new Set(['c'])} states={states} onTap={onTap} />);
    await fireEvent.press(screen.getByLabelText('Road trip, 0 titles'));
    await fireEvent.press(screen.getByLabelText('Sunday, 0 titles'));

    expect(onTap).toHaveBeenNthCalledWith(1, lists[0]);
    expect(onTap).toHaveBeenNthCalledWith(2, lists[1]);
    expect(screen.getByText('0 titles · Added. Tap to undo')).toBeTruthy();
  });

  it('won’t take a tap on a playlist that already held the titles, or one that is busy', async () => {
    const onTap = jest.fn();

    await render(<PlaylistTapList playlists={lists} heldIds={new Set(['c'])} states={new Map([['a', { kind: 'adding' }]])} onTap={onTap} />);
    await fireEvent.press(screen.getByLabelText('Gym, 0 titles, already in it'));
    await fireEvent.press(screen.getByLabelText('Road trip, 0 titles'));

    expect(onTap).not.toHaveBeenCalled();
  });
});
