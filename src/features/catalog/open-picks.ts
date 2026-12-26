import { router } from 'expo-router';
import { rememberItems } from '@/api/item-memory';
import type { MediaItem } from '@/types';
import { joinItemIds } from './picks';

/** Opens the playlist picker for these titles, which may be several picked in a list. */
export const openPlaylistPicker = (items: readonly MediaItem[]): void => {
  rememberItems([...items]);
  router.push({ pathname: '/sheets/pick-playlists/[itemId]', params: { itemId: joinItemIds(items.map((item) => item.id)) } });
};
