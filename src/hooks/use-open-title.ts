import type { UseQueryResult } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { rememberItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import { useAuth } from '@/context/auth-context';
import type { ApiError, LibraryEntry, MediaItem } from '@/types';
import { type ApiResult, useApiRequest } from './use-api-request';

/** The first 100 library entries, the same list the library tab shows. Nothing is asked for while signed out. */
const useLibraryFirstPage = (): UseQueryResult<ApiResult<LibraryEntry[]>, ApiError> => {
  const { user } = useAuth();

  return useApiRequest<LibraryEntry[]>({
    key: QUERY_KEYS.library.list({ kind: 'all' }),
    url: '/library',
    params: { kind: 'all', pageSize: 100 },
    enabled: Boolean(user),
  });
};

/** The person's library entry for a title, when it is among their first 100. */
export const useLibraryEntryForItem = (itemId: string): LibraryEntry | undefined => {
  const library = useLibraryFirstPage();

  return useMemo(() => library.data?.data.find((entry) => entry.item.id === itemId), [library.data, itemId]);
};

/**
 * Opens a title's sheet: the library entry when the title is in the person's library (its first 100),
 * else the title sheet, where it can go into the library or a playlist.
 */
export const useOpenTitle = (): ((item: MediaItem) => void) => {
  const library = useLibraryFirstPage();
  const entries = library.data?.data;

  return useCallback(
    (item: MediaItem) => {
      rememberItems([item]);

      const entry = entries?.find((candidate) => candidate.item.id === item.id);

      if (entry) {
        router.push({ pathname: '/sheets/entry/[id]', params: { id: entry.id } });

        return;
      }

      router.push({ pathname: '/sheets/title/[id]', params: { id: item.id } });
    },
    [entries],
  );
};
