import {
  type InfiniteData,
  type QueryClient,
  type QueryKey,
  type UseQueryResult,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { type CatalogSearchPage, fetchSuggestions, searchCatalogApi } from '@/api/catalog-api';
import type { CatalogFilters } from '@/api/catalog-filters';
import { api, toApiError } from '@/api/client';
import { recallItems, rememberItems } from '@/api/item-memory';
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
import { type EntryChanges, withEntryChanges, withListEntryChanges } from '@/features/library/entry-changes';
import { kindsOfEntries, withoutKinds } from '@/features/library/kind-counts';
import { withoutListEntries } from '@/features/library/remove-entry';
import { reportFailed } from '@/features/undo/undo-notes';
import { thatOrThose, titlesBody } from '@/features/undo/labels';
import { withEntryStatus, withListEntriesStatus, withListEntryStatus } from '@/features/library/watched';
import { type CatalogResults, joinSearchPages } from '@/features/catalog/search-pages';
import { defaultQuery, libraryParams, type ListQuery } from '@/features/lists/list-query';
import type { ApiEnvelope, ApiError, EntryStatus, KindCounts, LibraryEntry, MediaCategory, MediaItem } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';
import { type UndoableMutationResult, useUndoableMutation } from '../use-undoable-mutation';

type KindFilter = MediaCategory | 'all';

const LISTS_KEY = [...QUERY_KEYS.library.all, 'list'];

/** Entry titles by id, from whatever library lists or entries are cached, for the Undo pop-up. */
const entryTitles = (queryClient: QueryClient, ids: readonly string[]): (string | undefined)[] => {
  const titles = new Map<string, string>();

  queryClient.getQueriesData<ApiResult<LibraryEntry[]>>({ queryKey: LISTS_KEY }).forEach(([, list]) => {
    list?.data.forEach((entry) => titles.set(entry.id, entry.item.title));
  });

  return ids.map((id) => titles.get(id) ?? queryClient.getQueryData<ApiResult<LibraryEntry>>(QUERY_KEYS.library.entry(id))?.data.item.title);
};

/** Sends one change for Undo, so a refusal reaches the pop-up in the API's own words. */
const send = async (request: () => Promise<unknown>): Promise<void> => {
  try {
    await request();
  } catch (error) {
    throw toApiError(error);
  }
};

/** Removes entries again, or puts removed ones back: the two halves of add and remove. */
const removeEntriesRequest = (ids: readonly string[]): Promise<void> => send(() => api.post('/library/batch/remove', { ids }));
const restoreEntriesRequest = (ids: readonly string[]): Promise<void> => send(() => api.post('/library/batch/restore', { ids }));

/** Entries as they were before a change, by id, from what onMutate kept. */
const entriesBefore = (lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][], entry?: ApiResult<LibraryEntry>): Map<string, LibraryEntry> => {
  const before = new Map<string, LibraryEntry>();

  lists.forEach(([, list]) => list?.data.forEach((row) => before.set(row.id, row)));

  if (entry) {
    before.set(entry.data.id, entry.data);
  }

  return before;
};

/** Gives entries back the statuses they had, one call per status. */
const restoreStatuses = async (ids: readonly string[], before: Map<string, LibraryEntry>): Promise<void> => {
  const byStatus = new Map<EntryStatus, string[]>();

  ids.forEach((id) => {
    const status = before.get(id)?.status;

    if (status) {
      byStatus.set(status, [...(byStatus.get(status) ?? []), id]);
    }
  });

  for (const [status, group] of byStatus) {
    await send(() => api.patch('/library/batch', { ids: group, status }));
  }
};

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

/** How many movies, shows, albums and tracks are in the whole library, counted by the server. */
export const useLibraryStats = (): UseQueryResult<ApiResult<KindCounts>, ApiError> =>
  useApiRequest<KindCounts>({ key: QUERY_KEYS.library.stats, url: '/library/stats' });

/**
 * Takes the removed entries off the cached counts at once, so the tiles drop with the list. Gives back
 * the counts as they were, for a rollback.
 */
const dropFromStats = async (
  queryClient: QueryClient,
  lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][],
  ids: readonly string[],
): Promise<ApiResult<KindCounts> | undefined> => {
  await queryClient.cancelQueries({ queryKey: QUERY_KEYS.library.stats });

  const stats = queryClient.getQueryData<ApiResult<KindCounts>>(QUERY_KEYS.library.stats);

  if (stats) {
    queryClient.setQueryData(QUERY_KEYS.library.stats, withoutKinds(stats, kindsOfEntries(lists.map(([, list]) => list), ids)));
  }

  return stats;
};

/** Puts the counts back as they were before a refused removal. */
const restoreStats = (queryClient: QueryClient, stats: ApiResult<KindCounts> | undefined): void => {
  if (stats) {
    queryClient.setQueryData(QUERY_KEYS.library.stats, stats);
  }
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
export const useAddEntries = ({ onProgress }: AddEntriesOptions = {}): UndoableMutationResult<AddOutcome, NewEntriesInput> => {
  const queryClient = useQueryClient();
  const addLabel = ({ itemIds }: NewEntriesInput) => ({
    done: 'Added to your library',
    failed: `Couldn’t add ${thatOrThose(itemIds.length)}`,
    body: titlesBody(itemIds.map((id) => recallItems([id])[0]?.title)),
  });

  return useUndoableMutation<AddOutcome, NewEntriesInput>({
    undo: addLabel,
    // Takes out only what this add put in; titles that were already there stay.
    revert: async (_input, outcome) => {
      if (outcome.added.length > 0) {
        await removeEntriesRequest(outcome.added.map((entry) => entry.id));
      }
    },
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
    onSuccess: (outcome, input) => {
      // Each chunk answers for itself, so a refusal comes back in the outcome rather than as an error.
      const failure = outcome.failed[0];

      if (failure) {
        reportFailed({ ...addLabel(input), failed: `Couldn’t add ${outcome.failed.length === 1 ? 'one title' : `${outcome.failed.length} titles`}` }, failure.error);
      }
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

type LibraryContext = {
  entry: ApiResult<LibraryEntry> | undefined;
  lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][];
};

/**
 * Saves the edit sheet. The entry and every library list show the edit at once, and go back on
 * Undo or if the server refuses.
 */
export const useUpdateEntry = (): UndoableMutationResult<LibraryEntry, EntryUpdate, LibraryContext> => {
  const queryClient = useQueryClient();

  return useApiMutation<EntryUpdate, LibraryEntry, LibraryContext>({
    method: 'patch',
    url: ({ id }) => `/library/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
    undo: ({ id }) => ({ done: 'Saved', failed: 'Couldn’t save that', body: entryTitles(queryClient, [id])[0] }),
    // Saves the fields that changed back to what they were.
    revert: async ({ id, ...changes }, _saved, context) => {
      const before = entriesBefore(context?.lists ?? [], context?.entry).get(id);

      if (!before) {
        return;
      }

      const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, before[key as keyof EntryChanges]]));

      await send(() => api.patch(`/library/${id}`, previous));
    },
    onMutate: async ({ id, ...changes }) => {
      const entryKey = QUERY_KEYS.library.entry(id);
      const edit: EntryChanges = changes;

      await Promise.all([queryClient.cancelQueries({ queryKey: entryKey }), queryClient.cancelQueries({ queryKey: LISTS_KEY })]);

      const entry = queryClient.getQueryData<ApiResult<LibraryEntry>>(entryKey);
      const lists = queryClient.getQueriesData<ApiResult<LibraryEntry[]>>({ queryKey: LISTS_KEY });

      if (entry) {
        queryClient.setQueryData(entryKey, withEntryChanges(entry, edit));
      }

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withListEntryChanges(list, id, edit));
        }
      });

      return { entry, lists };
    },
    onRollback: ({ id }, context) => {
      if (context?.entry) {
        queryClient.setQueryData(QUERY_KEYS.library.entry(id), context.entry);
      }

      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
    },
  });
};

type RemoveEntryContext = { lists: [QueryKey, ApiResult<LibraryEntry[]> | undefined][]; stats: ApiResult<KindCounts> | undefined };

/**
 * Removes a title from the library. It leaves every library list at once and comes back if the
 * server refuses.
 */
export const useRemoveEntry = (): UndoableMutationResult<{ id: string }, string, RemoveEntryContext> => {
  const queryClient = useQueryClient();
  const listsKey = LISTS_KEY;

  return useUndoableMutation<{ id: string }, string, RemoveEntryContext>({
    undo: (id) => ({ done: 'Removed from your library', failed: 'Couldn’t remove that', body: entryTitles(queryClient, [id])[0] }),
    revert: (id) => restoreEntriesRequest([id]),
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
      const stats = await dropFromStats(queryClient, lists, [id]);

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withoutListEntries(list, [id]));
        }
      });

      return { lists, stats };
    },
    onError: (_error, _id, context) => {
      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
      restoreStats(queryClient, context?.stats);
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listsKey }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.library.stats }),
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
export const useSetWatchStatus = (): UndoableMutationResult<LibraryEntry, WatchStatusInput, WatchStatusContext> => {
  const queryClient = useQueryClient();
  const listsKey = LISTS_KEY;

  return useUndoableMutation<LibraryEntry, WatchStatusInput, WatchStatusContext>({
    undo: ({ id, status }) => ({
      done: status === 'unwatched' ? 'Marked not watched yet' : 'Marked watched',
      failed: 'Couldn’t change that',
      body: entryTitles(queryClient, [id])[0],
    }),
    revert: ({ id }, _saved, context) => restoreStatuses([id], entriesBefore(context?.lists ?? [], context?.entry)),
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

type RemoveEntriesContext = ListsContext & { stats: ApiResult<KindCounts> | undefined };

/**
 * Removes up to 100 entries in one call. They leave every library list at once and come back if the
 * server refuses.
 */
export const useRemoveEntries = (): UndoableMutationResult<ChangeEntriesResult, string[], RemoveEntriesContext> => {
  const queryClient = useQueryClient();
  const listsKey = LISTS_KEY;

  return useUndoableMutation<ChangeEntriesResult, string[], RemoveEntriesContext>({
    undo: (ids) => ({ done: 'Removed from your library', failed: `Couldn’t remove ${thatOrThose(ids.length)}`, body: titlesBody(entryTitles(queryClient, ids)) }),
    revert: async (_ids, result) => {
      if (result.ids.length > 0) {
        await restoreEntriesRequest(result.ids);
      }
    },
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
      const stats = await dropFromStats(queryClient, lists, ids);

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData(key, withoutListEntries(list, ids));
        }
      });

      return { lists, stats };
    },
    onError: (_error, _ids, context) => {
      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
      restoreStats(queryClient, context?.stats);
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
export const useSetEntriesStatus = (): UndoableMutationResult<ChangeEntriesResult, EntriesStatusInput, ListsContext> => {
  const queryClient = useQueryClient();
  const listsKey = LISTS_KEY;

  return useUndoableMutation<ChangeEntriesResult, EntriesStatusInput, ListsContext>({
    undo: ({ ids, status }) => ({
      done: status === 'unwatched' ? 'Marked not watched yet' : 'Marked watched',
      failed: `Couldn’t change ${thatOrThose(ids.length)}`,
      body: titlesBody(entryTitles(queryClient, ids)),
    }),
    revert: (_input, result, context) => restoreStatuses(result.ids, entriesBefore(context?.lists ?? [])),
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
