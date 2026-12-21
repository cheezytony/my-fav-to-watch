import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { recallItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import type { LibraryEntry, MediaItem, Playlist } from '@/types';
import type { ApiResult } from './use-api-request';

/**
 * Titles the app has already shown, in the order asked: from this visit's searches and pages, else
 * from the cached library or playlists, which survive a reload on the web. Ids it doesn't know are
 * left out.
 */
export const useKnownItems = (ids: readonly string[]): MediaItem[] => {
  const queryClient = useQueryClient();
  const key = ids.join(',');

  return useMemo(() => {
    const wanted = key ? key.split(',') : [];
    const found = new Map(recallItems(wanted).map((item) => [item.id, item]));
    const missing = (): boolean => wanted.some((id) => !found.has(id));

    if (missing()) {
      const library = queryClient.getQueryData<ApiResult<LibraryEntry[]>>(QUERY_KEYS.library.list({ kind: 'all' }));

      library?.data.forEach(({ item }) => {
        if (!found.has(item.id)) {
          found.set(item.id, item);
        }
      });
    }

    if (missing()) {
      const playlists = queryClient.getQueryData<ApiResult<Playlist[]>>(QUERY_KEYS.playlists.list);

      playlists?.data
        .flatMap((playlist) => playlist.items)
        .forEach((item) => {
          if (!found.has(item.id)) {
            found.set(item.id, item);
          }
        });
    }

    return wanted.map((id) => found.get(id)).filter((item): item is MediaItem => item !== undefined);
  }, [key, queryClient]);
};
