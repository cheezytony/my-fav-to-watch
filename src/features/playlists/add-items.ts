import type { Playlist } from '@/types';

export const addToPlaylistLabel = (count: number): string => (count > 1 ? `Add ${count} to playlist` : 'Add to playlist');

/** How many titles an add put in the playlist, from what it held before. */
export const addedToPlaylistCount = (before: ReadonlySet<string>, after: Playlist): number =>
  after.items.filter((item) => !before.has(item.id)).length;
