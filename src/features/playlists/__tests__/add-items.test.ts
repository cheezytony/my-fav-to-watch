import { addedToPlaylistCount, addToPlaylistLabel } from '@/features/playlists/add-items';
import type { Playlist } from '@/types';

describe('adding to a playlist', () => {
  it('labels the button with the count once more than one title is picked', () => {
    expect(addToPlaylistLabel(1)).toBe('Add to playlist');
    expect(addToPlaylistLabel(100)).toBe('Add 100 to playlist');
  });

  it('counts only the titles the add put in', () => {
    const after = { items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] } as unknown as Playlist;

    expect(addedToPlaylistCount(new Set(['a']), after)).toBe(2);
  });
});
