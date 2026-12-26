import {
  type InfiniteData,
  type QueryKey,
  type UseMutationResult,
  type UseQueryResult,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { type CatalogSearchPage, fetchSuggestions, searchCatalogApi } from '@/api/catalog-api';
import type { CatalogFilters } from '@/api/catalog-filters';
import { api, toApiError } from '@/api/client';
import { rememberItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import {
  ADD_CHUNK_SIZE,
  type AddOutcome,
  type AddProgress,
  type BatchAddResult,
  chunk,
  failedChunk,
  fromBatchResult,
  mergeOutcomes,
} from '@/features/library/add-entries';
import { withoutListEntries } from '@/features/library/remove-entry';
import { withEntryStatus, withListEntriesStatus, withListEntryStatus } from '@/features/library/watched';
import { type CatalogResults, joinSearchPages } from '@/features/catalog/search-pages';
import { defaultQuery, libraryParams, type ListQuery } from '@/features/lists/list-query';
import type { ApiEnvelope, ApiError, EntryStatus, LibraryEntry, MediaItem, MediaKind } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

type KindFilter = MediaKind | 'all';

/** Newest first with no filters, as the library has always opened. */
export const DEFAULT_LIBRARY_QUERY: ListQuery = defaultQuery('added');

/** The first 100 library entries that pass the query's filters and the search, in its order. The server searches. */
export const useLibrary = (query: ListQuery = DEFAULT_LIBRARY_QUERY, search = ''): UseQueryResult<ApiResult<LibraryEntry[]>, ApiError> => {
  const params = libraryParams(query, search);

  return useApiRequest<LibraryEntry[]>({
    key: QUERY_KEYS.library.list(params),
    url: '/library',
    params: { ...params, pageSize: 100 },
    keepPrevious: true,
  });
};

/** The catalog ids of titles already in the library, from its first page of 100. */
export const useLibraryItemIds = (): ReadonlySet<string> => {
  const library = useLibrary();

  return useMemo(() => new Set(library.data?.data.map((entry) => entry.item.id) ?? []), [library.data]);
};

export const useLibraryEntry = (id: string): UseQueryResult<ApiResult<LibraryEntry>, ApiError> =>
  useApiRequest<LibraryEntry>({ key: QUERY_KEYS.library.entry(id), url: `/library/${id}`, enabled: id.length > 0 });

/**
 * Searches the catalog a page at a time; loadMore asks for the next page. An empty or one-letter
 * query gives no results and sends nothing.
 */
export const useCatalog = (q: string, kind: KindFilter, filters: CatalogFilters = {}): CatalogResults => {
  const query = useInfiniteQuery<CatalogSearchPage, ApiError, InfiniteData<CatalogSearchPage>, QueryKey, string | undefined>({
    queryKey: QUERY_KEYS.catalog({ q: q.trim(), kind, filters }),
    staleTime: 5 * 60_000,
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    queryFn: async ({ signal, pageParam }) => {
      try {
        const page = await searchCatalogApi(q, kind, filters, signal, pageParam);

        rememberItems(page.items);

        return page;
      } catch (error) {
        throw toApiError(error);
      }
    },
  });
  const { data, isLoading, isError, isFetchNextPageError, error, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const joined = useMemo(() => (data ? joinSearchPages(data.pages) : undefined), [data]);

  return {
    data: joined,
    isLoading,
    isError: isError && !isFetchNextPageError,
    isSuccess: joined !== undefined,
    error,
    refetch: () => void refetch(),
    hasMore: hasNextPage,
    isLoadingMore: isFetchingNextPage,
    loadMoreFailed: isFetchNextPageError,
    loadMore: () => {
      if (hasNextPage && !isFetchingNextPage) {
        void fetchNextPage();
      }
    },
  };
};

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
  /** Leave it out and the title goes in as unwatched. */
  status?: EntryStatus;
  rating: number;
  note: string;
  isPublic: boolean;
};

export type NewEntriesInput = Omit<NewEntryInput, 'itemId'> & { itemIds: string[] };

type AddEntriesOptions = {
  /** Told how many titles are done after each chunk, and null once the add ends. */
  onProgress?: (progress: AddProgress | null) => void;
};

/**
 * Adds every picked title with the same status, rating, note and visibility, up to 100. The titles
 * go in chunks of 25, one after another, so the sheet can show progress; a title already in the
 * library, or a chunk that fails, doesn't stop the rest, and the outcome says which went where.
 * Lists refresh once, after the last chunk.
 */
export const useAddEntries = ({ onProgress }: AddEntriesOptions = {}): UseMutationResult<AddOutcome, ApiError, NewEntriesInput> => {
  const queryClient = useQueryClient();

  return useMutation<AddOutcome, ApiError, NewEntriesInput>({
    mutationFn: async ({ itemIds, ...fields }) => {
      const outcomes: AddOutcome[] = [];
      let done = 0;

      onProgress?.({ done, total: itemIds.length });

      for (const ids of chunk(itemIds, ADD_CHUNK_SIZE)) {
        try {
          const response = await api.post<ApiEnvelope<BatchAddResult>>('/library/batch', { itemIds: ids, ...fields });

          outcomes.push(fromBatchResult(response.data.data as BatchAddResult));
        } catch (error) {
          outcomes.push(failedChunk(ids, toApiError(error)));
        }

        done += ids.length;
        onProgress?.({ done, total: itemIds.length });
      }

      return mergeOutcomes(outcomes);
    },
    onSettled: async () => {
      onProgress?.(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.library.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

export type EntryUpdate = Partial<Omit<NewEntryInput, 'itemId'>> & { id: string };

export const useUpdateEntry = (): UseMutationResult<LibraryEntry, ApiError, EntryUpdate> =>
  useApiMutation<EntryUpdate, LibraryEntry>({
    method: 'patch',
    url: ({ id }) => `/library/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });

type RemoveEntryContext = { lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][] };

/**
 * Removes a title from the library. It leaves every library list at once and comes back if the
 * server refuses.
 */
export const useRemoveEntry = (): UseMutationResult<{ id: string }, ApiError, string, RemoveEntryContext> => {
  const queryClient = useQueryClient();
  const listsKey = [...QUERY_KEYS.library.all, 'list'];

  return useMutation<{ id: string }, ApiError, string, RemoveEntryContext>({
    mutationFn: async (id) => {
      try {
        const response = await api.delete<ApiEnvelope<{ id: string }>>(`/library/${id}`);

        return response.data.data as { id: string };
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: listsKey });

      const lists = queryClient.getQueriesData<ApiResult<LibraryEntry[]>>({ queryKey: listsKey });

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withoutListEntries(list, [id]));
        }
      });

      return { lists };
    },
    onError: (_error, _id, context) => {
      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listsKey }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

export type WatchStatusInput = { id: string; status: EntryStatus };

type WatchStatusContext = {
  entry: ApiResult<LibraryEntry> | undefined;
  lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][];
};

/**
 * Marks an entry unwatched or watched again. The entry and every library list change at once on screen
 * and go back if the server refuses.
 */
export const useSetWatchStatus = (): UseMutationResult<LibraryEntry, ApiError, WatchStatusInput, WatchStatusContext> => {
  const queryClient = useQueryClient();
  const listsKey = [...QUERY_KEYS.library.all, 'list'];

  return useMutation<LibraryEntry, ApiError, WatchStatusInput, WatchStatusContext>({
    mutationFn: async ({ id, status }) => {
      try {
        const response = await api.patch<ApiEnvelope<LibraryEntry>>(`/library/${id}`, { status });

        return response.data.data as LibraryEntry;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async ({ id, status }) => {
      const entryKey = QUERY_KEYS.library.entry(id);

      await Promise.all([queryClient.cancelQueries({ queryKey: entryKey }), queryClient.cancelQueries({ queryKey: listsKey })]);

      const entry = queryClient.getQueryData<ApiResult<LibraryEntry>>(entryKey);
      const lists = queryClient.getQueriesData<ApiResult<LibraryEntry[]>>({ queryKey: listsKey });

      if (entry) {
        queryClient.setQueryData(entryKey, withEntryStatus(entry, status));
      }

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withListEntryStatus(list, id, status));
        }
      });

      return { entry, lists };
    },
    onError: (_error, { id }, context) => {
      if (context?.entry) {
        queryClient.setQueryData(QUERY_KEYS.library.entry(id), context.entry);
      }

      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.library.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

/** What a change to several entries did: the entries it changed, and picks no longer in the library. */
export type ChangeEntriesResult = { ids: string[]; missingIds: string[] };

type ListsContext = { lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][] };

/**
 * Removes up to 100 entries in one call. They leave every library list at once and come back if the
 * server refuses.
 */
export const useRemoveEntries = (): UseMutationResult<ChangeEntriesResult, ApiError, string[], ListsContext> => {
  const queryClient = useQueryClient();
  const listsKey = [...QUERY_KEYS.library.all, 'list'];

  return useMutation<ChangeEntriesResult, ApiError, string[], ListsContext>({
    mutationFn: async (ids) => {
      try {
        const response = await api.post<ApiEnvelope<ChangeEntriesResult>>('/library/batch/remove', { ids });

        return response.data.data as ChangeEntriesResult;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: listsKey });

      const lists = queryClient.getQueriesData<ApiResult<LibraryEntry[]>>({ queryKey: listsKey });

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withoutListEntries(list, ids));
        }
      });

      return { lists };
    },
    onError: (_error, _ids, context) => {
      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.library.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

export type EntriesStatusInput = { ids: string[]; status: EntryStatus };

/**
 * Gives up to 100 entries the same status in one call, such as marking them all watched. Every
 * library list changes at once and goes back if the server refuses.
 */
export const useSetEntriesStatus = (): UseMutationResult<ChangeEntriesResult, ApiError, EntriesStatusInput, ListsContext> => {
  const queryClient = useQueryClient();
  const listsKey = [...QUERY_KEYS.library.all, 'list'];

  return useMutation<ChangeEntriesResult, ApiError, EntriesStatusInput, ListsContext>({
    mutationFn: async (input) => {
      try {
        const response = await api.patch<ApiEnvelope<ChangeEntriesResult>>('/library/batch', input);

        return response.data.data as ChangeEntriesResult;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async ({ ids, status }) => {
      await queryClient.cancelQueries({ queryKey: listsKey });

      const lists = queryClient.getQueriesData<ApiResult<LibraryEntry[]>>({ queryKey: listsKey });

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withListEntriesStatus(list, ids, status));
        }
      });

      return { lists };
    },
    onError: (_error, _input, context) => {
      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.library.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};
