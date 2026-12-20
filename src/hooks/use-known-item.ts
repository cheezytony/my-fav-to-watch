import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { recallItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import type { LibraryEntry, MediaItem, Playlist } from '@/types';
import type { ApiResult } from './use-api-request';

/**
 * A title the app has already shown: from this visit's search results and lists, else from the
 * cached library or playlists, which survive a reload on the web. Undefined when it isn't known.
 */
export const useKnownItem = (id: string): MediaItem | undefined => {
  const queryClient = useQueryClient();

  return useMemo(() => {
    const remembered = recallItems([id])[0];

    if (remembered) {
      return remembered;
    }

    const library = queryClient.getQueryData<ApiResult<LibraryEntry[]>>(QUERY_KEYS.library.list({ kind: 'all' }));
    const fromLibrary = library?.data.find((entry) => entry.item.id === id)?.item;

    if (fromLibrary) {
      return fromLibrary;
    }

    const playlists = queryClient.getQueryData<ApiResult<Playlist[]>>(QUERY_KEYS.playlists.list);

    return playlists?.data.flatMap((playlist) => playlist.items).find((item) => item.id === id);
  }, [id, queryClient]);
};
