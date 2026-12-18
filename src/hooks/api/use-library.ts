import { type UseMutationResult, type UseQueryResult, useQuery } from '@tanstack/react-query';
import { fetchSuggestions, searchCatalogApi } from '@/api/catalog-api';
import type { CatalogFilters } from '@/api/catalog-filters';
import { toApiError } from '@/api/client';
import { rememberItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, EntryStatus, LibraryEntry, MediaItem, MediaKind } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

type KindFilter = MediaKind | 'all';

export const useLibrary = (kind: KindFilter): UseQueryResult<ApiResult<LibraryEntry[]>, ApiError> =>
  useApiRequest<LibraryEntry[]>({ key: QUERY_KEYS.library.list({ kind }), url: '/library', params: { kind, pageSize: 100 } });

export const useLibraryEntry = (id: string): UseQueryResult<ApiResult<LibraryEntry>, ApiError> =>
  useApiRequest<LibraryEntry>({ key: QUERY_KEYS.library.entry(id), url: `/library/${id}`, enabled: id.length > 0 });

/** Searches the catalog. An empty or one-letter query gives no results and sends nothing. */
export const useCatalog = (q: string, kind: KindFilter, filters: CatalogFilters = {}): UseQueryResult<ApiResult<MediaItem[]>, ApiError> =>
  useQuery<ApiResult<MediaItem[]>, ApiError>({
    queryKey: QUERY_KEYS.catalog({ q: q.trim(), kind, filters }),
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      try {
        const { items, attribution } = await searchCatalogApi(q, kind, filters, signal);

        rememberItems(items);

        return {
          data: items,
          meta: { page: 1, pageSize: items.length, total: items.length, totalPages: 1, source: 'api', ...(attribution ? { attribution } : {}) },
        };
      } catch (error) {
        throw toApiError(error);
      }
    },
  });

/** Trending titles and music for the starter step, from the person's genres. */
export const useSuggestions = (genres: string[]): UseQueryResult<ApiResult<MediaItem[]>, ApiError> =>
  useQuery<ApiResult<MediaItem[]>, ApiError>({
    queryKey: QUERY_KEYS.suggestions(genres),
    staleTime: 30 * 60_000,
    queryFn: async ({ signal }) => {
      try {
        const { items, attribution } = await fetchSuggestions(genres, signal);

        rememberItems(items);

        return {
          data: items,
          meta: { page: 1, pageSize: items.length, total: items.length, totalPages: 1, source: 'api', ...(attribution ? { attribution } : {}) },
        };
      } catch (error) {
        throw toApiError(error);
      }
    },
  });

export type NewEntryInput = {
  itemId: string;
  status: EntryStatus;
  rating: number;
  note: string;
  isPublic: boolean;
};

export const useAddEntry = (): UseMutationResult<LibraryEntry, ApiError, NewEntryInput> =>
  useApiMutation<NewEntryInput, LibraryEntry>({
    method: 'post',
    url: '/library',
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });

export type EntryUpdate = Partial<Omit<NewEntryInput, 'itemId'>> & { id: string };

export const useUpdateEntry = (): UseMutationResult<LibraryEntry, ApiError, EntryUpdate> =>
  useApiMutation<EntryUpdate, LibraryEntry>({
    method: 'patch',
    url: ({ id }) => `/library/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });

export const useRemoveEntry = (): UseMutationResult<{ id: string }, ApiError, string> =>
  useApiMutation<string, { id: string }>({
    method: 'delete',
    url: (id) => `/library/${id}`,
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });
