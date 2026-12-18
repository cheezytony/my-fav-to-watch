import AsyncStorage from '@react-native-async-storage/async-storage';
import { type UseMutationResult, type UseQueryResult, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COUNTRY_PATTERN } from '@/api/catalog-filters';
import { toApiError } from '@/api/client';
import { fetchMediaLinks, type MediaLinks } from '@/api/links-api';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, MediaItem } from '@/types';

const REGION_STORAGE_KEY = 'my-fav-to-watch.watch-region';

export type MediaLinksResult = { links: MediaLinks | null; attribution?: string };

/** Where a title can be played. Streaming catalogues change weekly at most, so answers keep for hours. */
export const useMediaLinks = (item: MediaItem | undefined, region: string | undefined): UseQueryResult<MediaLinksResult, ApiError> =>
  useQuery<MediaLinksResult, ApiError>({
    queryKey: QUERY_KEYS.mediaLinks(item?.id ?? '', region),
    enabled: Boolean(item),
    staleTime: 6 * 60 * 60_000,
    queryFn: async ({ signal }) => {
      try {
        return await fetchMediaLinks(item as MediaItem, region, signal);
      } catch (error) {
        throw toApiError(error);
      }
    },
  });

/** The country picked for where-to-watch, kept on the device. Undefined means "where I am". */
export const useWatchRegion = (): UseQueryResult<string | null, Error> =>
  useQuery<string | null, Error>({
    queryKey: QUERY_KEYS.watchRegion,
    staleTime: Infinity,
    queryFn: async () => {
      const saved = await AsyncStorage.getItem(REGION_STORAGE_KEY);

      return saved && COUNTRY_PATTERN.test(saved) ? saved : null;
    },
  });

export const useSetWatchRegion = (): UseMutationResult<string, Error, string> => {
  const queryClient = useQueryClient();

  return useMutation<string, Error, string>({
    mutationFn: async (region) => {
      await AsyncStorage.setItem(REGION_STORAGE_KEY, region);

      return region;
    },
    onSuccess: (region) => {
      queryClient.setQueryData(QUERY_KEYS.watchRegion, region);
    },
  });
};
