import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { type ArtistPage, fetchArtistPage, fetchPersonPage, fetchTitleDetails, type PersonPage, type TitleDetails } from '@/api/browse-api';
import { toApiError } from '@/api/client';
import { rememberItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, MediaItem } from '@/types';

/** Filmographies and discographies change slowly; the service caches them for a day. */
const BROWSE_STALE_MS = 6 * 60 * 60_000;

type TitleRef = Pick<MediaItem, 'id'> & Partial<Pick<MediaItem, 'title' | 'creator'>>;

/**
 * A title with its people and, for an album, its tracklist. The full title is remembered, so the
 * add sheets can show it when they open with it picked.
 */
export const useTitleDetails = (item: TitleRef | undefined): UseQueryResult<TitleDetails, ApiError> =>
  useQuery<TitleDetails, ApiError>({
    queryKey: QUERY_KEYS.browse.title(item?.id ?? ''),
    enabled: Boolean(item?.id),
    staleTime: BROWSE_STALE_MS,
    queryFn: async ({ signal }) => {
      try {
        const details = await fetchTitleDetails(item as TitleRef, signal);

        rememberItems([details.item]);

        return details;
      } catch (error) {
        throw toApiError(error);
      }
    },
  });

export const usePersonPage = (id: string): UseQueryResult<PersonPage, ApiError> =>
  useQuery<PersonPage, ApiError>({
    queryKey: QUERY_KEYS.browse.person(id),
    enabled: id.length > 0,
    staleTime: BROWSE_STALE_MS,
    queryFn: async ({ signal }) => {
      try {
        return await fetchPersonPage(id, signal);
      } catch (error) {
        throw toApiError(error);
      }
    },
  });

export const useArtistPage = (id: string, name: string | undefined): UseQueryResult<ArtistPage, ApiError> =>
  useQuery<ArtistPage, ApiError>({
    queryKey: QUERY_KEYS.browse.artist(id),
    enabled: id.length > 0,
    staleTime: BROWSE_STALE_MS,
    queryFn: async ({ signal }) => {
      try {
        return await fetchArtistPage(id, name, signal);
      } catch (error) {
        throw toApiError(error);
      }
    },
  });
