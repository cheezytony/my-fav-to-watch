import { type QueryClient, type UseMutationResult, type UseQueryResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import { recallItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import { withoutPlaylistItem, withoutPlaylistItems } from '@/features/playlists/remove-item';
import {
  missingItemIds,
  type PlaylistsAddOutcome,
  settledPlaylists,
  sortPlaylistResults,
  withItemsInPlaylists,
  withoutItemsInPlaylist,
} from '@/features/playlists/add-to-playlists';
import { reportFailed, type UndoLabel } from '@/features/undo/undo-notes';
import { thatOrThose, titlesBody } from '@/features/undo/labels';
import type { ApiEnvelope, ApiError, MediaItem, Playlist, Visibility } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';
import { type UndoableMutationResult, useUndoableMutation } from '../use-undoable-mutation';

/** A playlist's name from whatever is cached, for the Undo pop-up. */
const playlistTitle = (queryClient: QueryClient, id: string): string | undefined =>
  queryClient.getQueryData<ApiResult<Playlist>>(QUERY_KEYS.playlists.detail(id))?.data.title ??
  queryClient.getQueryData<ApiResult<Playlist[]>>(QUERY_KEYS.playlists.list)?.data.find((playlist) => playlist.id === id)?.title;

const quoted = (title: string | undefined): string => (title ? `“${title}”` : 'the playlist');

/** The titles of these items in a cached playlist, for the Undo pop-up. */
const itemTitles = (queryClient: QueryClient, id: string, itemIds: readonly string[]): (string | undefined)[] => {
  const items = queryClient.getQueryData<ApiResult<Playlist>>(QUERY_KEYS.playlists.detail(id))?.data.items ?? [];

  return itemIds.map((itemId) => items.find((item) => item.id === itemId)?.title ?? recallItems([itemId])[0]?.title);
};

type PlaylistCacheContext = {
  detail: ApiResult<Playlist> | undefined;
  list: ApiResult<Playlist[]> | undefined;
};

/** Changes a playlist in its own cache and in the playlists list at once, and keeps what was there before. */
const changePlaylist = async (queryClient: QueryClient, id: string, change: (playlist: Playlist) => Playlist | null): Promise<PlaylistCacheContext> => {
  const detailKey = QUERY_KEYS.playlists.detail(id);
  const listKey = QUERY_KEYS.playlists.list;

  await Promise.all([queryClient.cancelQueries({ queryKey: detailKey }), queryClient.cancelQueries({ queryKey: listKey })]);

  const detail = queryClient.getQueryData<ApiResult<Playlist>>(detailKey);
  const list = queryClient.getQueryData<ApiResult<Playlist[]>>(listKey);

  if (detail) {
    const next = change(detail.data);

    if (next) {
      queryClient.setQueryData<ApiResult<Playlist>>(detailKey, { ...detail, data: next });
    }
  }

  if (list) {
    queryClient.setQueryData<ApiResult<Playlist[]>>(listKey, {
      ...list,
      data: list.data.flatMap((playlist) => {
        if (playlist.id !== id) {
          return [playlist];
        }

        const next = change(playlist);

        return next ? [next] : [];
      }),
    });
  }

  return { detail, list };
};

/** Sends one change for Undo, so a refusal reaches the pop-up in the API's own words. */
const send = async (request: () => Promise<unknown>): Promise<void> => {
  try {
    await request();
  } catch (error) {
    throw toApiError(error);
  }
};

/** The playlist as it was before a change, from what onMutate kept. */
const playlistBefore = (id: string, context: PlaylistCacheContext | undefined): Playlist | undefined =>
  context?.detail?.data ?? context?.list?.data.find((playlist) => playlist.id === id);

/** Puts titles back and the playlist's order as it was: the undo of a remove. */
const putItemsBack = async (id: string, itemIds: readonly string[], before: Playlist | undefined): Promise<void> => {
  await send(() => api.post(`/playlists/${id}/items`, { itemIds }));

  if (before && before.items.length > 1) {
    await send(() => api.put(`/playlists/${id}/items/order`, { itemIds: before.items.map((item) => item.id) }));
  }
};

/** Takes out the titles of `itemIds` that the playlist didn't hold before: the undo of an add. */
const takeOutNew = async (id: string, itemIds: readonly string[], before: Playlist | undefined): Promise<void> => {
  const fresh = missingItemIds(before, itemIds);

  if (fresh.length > 0) {
    await send(() => api.post(`/playlists/${id}/items/remove`, { itemIds: fresh }));
  }
};

const restorePlaylist = (queryClient: QueryClient, id: string, context: PlaylistCacheContext | undefined): void => {
  if (context?.detail) {
    queryClient.setQueryData(QUERY_KEYS.playlists.detail(id), context.detail);
  }

  if (context?.list) {
    queryClient.setQueryData(QUERY_KEYS.playlists.list, context.list);
  }
};

export const usePlaylists = (): UseQueryResult<ApiResult<Playlist[]>, ApiError> =>
  useApiRequest<Playlist[]>({ key: QUERY_KEYS.playlists.list, url: '/playlists' });

export const usePlaylist = (id: string): UseQueryResult<ApiResult<Playlist>, ApiError> =>
  useApiRequest<Playlist>({ key: QUERY_KEYS.playlists.detail(id), url: `/playlists/${id}`, enabled: id.length > 0 });

export type NewPlaylistInput = {
  title: string;
  description: string;
  visibility: Visibility;
  groupId: string | null;
};

export const useCreatePlaylist = (): UseMutationResult<Playlist, ApiError, NewPlaylistInput> =>
  useApiMutation<NewPlaylistInput, Playlist>({
    method: 'post',
    url: '/playlists',
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.groups.all, QUERY_KEYS.profile.all],
  });

export type PlaylistUpdate = Partial<Omit<NewPlaylistInput, 'groupId'>> & { id: string };

const updateLabel = (update: PlaylistUpdate, title: string | undefined): UndoLabel => {
  if (update.visibility && update.title === undefined && update.description === undefined) {
    return { done: update.visibility === 'public' ? 'Playlist is public' : 'Playlist is private', failed: 'Couldn’t change that', body: title };
  }

  return { done: 'Playlist saved', failed: 'Couldn’t save the playlist', body: update.title ?? title };
};

/** Renames a playlist or changes who can see it. It shows at once, and goes back on Undo or a refusal. */
export const useUpdatePlaylist = (): UndoableMutationResult<Playlist, PlaylistUpdate, PlaylistCacheContext> => {
  const queryClient = useQueryClient();

  return useApiMutation<PlaylistUpdate, Playlist, PlaylistCacheContext>({
    method: 'patch',
    url: ({ id }) => `/playlists/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.groups.all, QUERY_KEYS.profile.all],
    undo: (update) => updateLabel(update, playlistTitle(queryClient, update.id)),
    // Saves the fields that changed back to what they were.
    revert: async ({ id, ...changes }, _saved, context) => {
      const before = playlistBefore(id, context);

      if (before) {
        const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, before[key as keyof typeof changes]]));

        await send(() => api.patch(`/playlists/${id}`, previous));
      }
    },
    onMutate: ({ id, ...changes }) => changePlaylist(queryClient, id, (playlist) => ({ ...playlist, ...changes })),
    onRollback: ({ id }, context) => restorePlaylist(queryClient, id, context),
  });
};

/** `isOwner` deletes the playlist for everyone; anyone else only leaves it. */
export type LeavePlaylistInput = { id: string; isOwner: boolean };

/** Deletes or leaves a playlist. It leaves the list at once, and comes back on Undo or a refusal. */
export const useLeavePlaylist = (): UndoableMutationResult<{ id: string }, LeavePlaylistInput, PlaylistCacheContext> => {
  const queryClient = useQueryClient();

  return useApiMutation<LeavePlaylistInput, { id: string }, PlaylistCacheContext>({
    method: 'delete',
    url: ({ id }) => `/playlists/${id}`,
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.groups.all, QUERY_KEYS.profile.all],
    undo: ({ id, isOwner }) => ({
      done: isOwner ? 'Playlist deleted' : 'You left the playlist',
      failed: isOwner ? 'Couldn’t delete the playlist' : 'Couldn’t leave the playlist',
      body: playlistTitle(queryClient, id),
    }),
    // The owner brings the deleted playlist back; anyone else joins again with its code.
    revert: async ({ id, isOwner }, _saved, context) => {
      if (isOwner) {
        await send(() => api.post(`/playlists/${id}/restore`));

        return;
      }

      const code = playlistBefore(id, context)?.inviteCode;

      if (code) {
        await send(() => api.post('/invites/accept', { code }));
      }
    },
    // Only the list changes: the playlist's own page is closing, and keeps its copy in case of Undo.
    onMutate: async ({ id }) => {
      const listKey = QUERY_KEYS.playlists.list;

      await queryClient.cancelQueries({ queryKey: listKey });

      const list = queryClient.getQueryData<ApiResult<Playlist[]>>(listKey);
      const detail = queryClient.getQueryData<ApiResult<Playlist>>(QUERY_KEYS.playlists.detail(id));

      if (list) {
        queryClient.setQueryData<ApiResult<Playlist[]>>(listKey, { ...list, data: list.data.filter((playlist) => playlist.id !== id) });
      }

      // The detail stays as it is; it is kept so Undo can read the invite code from it.
      return { detail, list };
    },
    onRollback: ({ id }, context) => restorePlaylist(queryClient, id, context),
  });
};

/** Puts picked titles at the end of a playlist. They show at once, and go back on Undo or a refusal. */
export const useAddToPlaylist = (): UndoableMutationResult<Playlist, { id: string; itemIds: string[] }, PlaylistCacheContext> => {
  const queryClient = useQueryClient();

  return useApiMutation<{ id: string; itemIds: string[] }, Playlist, PlaylistCacheContext>({
    method: 'post',
    url: ({ id }) => `/playlists/${id}/items`,
    body: ({ itemIds }) => ({ itemIds }),
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.profile.all],
    undo: ({ id, itemIds }) => ({
      done: `Added to ${quoted(playlistTitle(queryClient, id))}`,
      failed: `Couldn’t add ${thatOrThose(itemIds.length)}`,
      body: titlesBody(itemIds.map((itemId) => recallItems([itemId])[0]?.title)),
    }),
    revert: ({ id, itemIds }, _saved, context) => takeOutNew(id, itemIds, playlistBefore(id, context)),
    onMutate: ({ id, itemIds }) =>
      changePlaylist(queryClient, id, (playlist) => withItemsInPlaylists([playlist], [id], recallItems(itemIds))[0] ?? playlist),
    onRollback: ({ id }, context) => restorePlaylist(queryClient, id, context),
  });
};

/** One title (`item`) or several (`items`, up to 100), into each picked playlist. */
type AddToPlaylistsInput = ({ item: MediaItem; items?: never } | { items: MediaItem[]; item?: never }) & { playlistIds: string[] };

const inputItems = (input: AddToPlaylistsInput): MediaItem[] => input.items ?? [input.item];
type AddToPlaylistsContext = { previous: ApiResult<Playlist[]> | undefined };

/**
 * Puts one title, or several, in each picked playlist. The playlists show them at once; each
 * playlist is its own request, so one that refuses doesn't stop the rest, and only the refused
 * ones go back.
 */
export const useAddToPlaylists = ({ undoable = true }: { undoable?: boolean } = {}): UndoableMutationResult<PlaylistsAddOutcome, AddToPlaylistsInput, AddToPlaylistsContext> => {
  const queryClient = useQueryClient();
  const listKey = QUERY_KEYS.playlists.list;
  const addLabel = (input: AddToPlaylistsInput): UndoLabel => {
    const items = inputItems(input);
    const [only] = input.playlistIds;

    return {
      done: input.playlistIds.length === 1 && only ? `Added to ${quoted(playlistTitle(queryClient, only))}` : `Added to ${input.playlistIds.length} playlists`,
      failed: `Couldn’t add ${thatOrThose(items.length)}`,
      body: titlesBody(items.map((item) => item.title)),
    };
  };

  return useUndoableMutation<PlaylistsAddOutcome, AddToPlaylistsInput, AddToPlaylistsContext>({
    undo: (input) => (undoable ? addLabel(input) : null),
    // Takes the titles out of each playlist that took them, leaving any it already held.
    revert: async (input, outcome, context) => {
      const itemIds = inputItems(input).map((item) => item.id);

      for (const playlist of outcome.added) {
        await takeOutNew(playlist.id, itemIds, context?.previous?.data.find((candidate) => candidate.id === playlist.id));
      }
    },
    mutationFn: async (input) => {
      const { playlistIds } = input;
      const itemIds = inputItems(input).map((item) => item.id);
      const results = await Promise.allSettled(
        playlistIds.map(async (playlistId) => {
          try {
            const response = await api.post<ApiEnvelope<Playlist>>(`/playlists/${playlistId}/items`, { itemIds });

            return response.data.data as Playlist;
          } catch (error) {
            throw toApiError(error);
          }
        }),
      );

      return sortPlaylistResults(playlistIds, results);
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: listKey });

      const previous = queryClient.getQueryData<ApiResult<Playlist[]>>(listKey);

      if (previous) {
        queryClient.setQueryData<ApiResult<Playlist[]>>(listKey, { ...previous, data: withItemsInPlaylists(previous.data, input.playlistIds, inputItems(input)) });
      }

      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(listKey, context.previous);
      }
    },
    onSuccess: (outcome, input, context) => {
      const current = queryClient.getQueryData<ApiResult<Playlist[]>>(listKey);

      if (current && context?.previous) {
        queryClient.setQueryData<ApiResult<Playlist[]>>(listKey, { ...current, data: settledPlaylists(current.data, context.previous.data, outcome) });
      }

      // Each playlist answers for itself, so a refusal comes back in the outcome rather than as an error.
      const failure = outcome.failed[0];

      if (undoable && failure) {
        reportFailed(addLabel(input), failure.error);
      }
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.playlists.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

type TakeBackInput = { playlistId: string; itemIds: string[] };

/**
 * Takes titles that were just added back out of one playlist: the undo in the playlist picker.
 * They leave the playlist at once and come back if the server refuses. Each title is its own
 * request, one after another, so the playlist's order stays the same for the rest.
 */
export const useTakeBackFromPlaylist = (): UseMutationResult<void, ApiError, TakeBackInput, AddToPlaylistsContext> => {
  const queryClient = useQueryClient();
  const listKey = QUERY_KEYS.playlists.list;

  return useMutation<void, ApiError, TakeBackInput, AddToPlaylistsContext>({
    mutationFn: async ({ playlistId, itemIds }) => {
      for (const itemId of itemIds) {
        try {
          await api.delete(`/playlists/${playlistId}/items/${itemId}`);
        } catch (error) {
          throw toApiError(error);
        }
      }
    },
    onMutate: async ({ playlistId, itemIds }) => {
      await queryClient.cancelQueries({ queryKey: listKey });

      const previous = queryClient.getQueryData<ApiResult<Playlist[]>>(listKey);

      if (previous) {
        queryClient.setQueryData<ApiResult<Playlist[]>>(listKey, { ...previous, data: withoutItemsInPlaylist(previous.data, playlistId, itemIds) });
      }

      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(listKey, context.previous);
      }
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.playlists.all }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

type RemoveItemInput = { id: string; itemId: string };
type RemoveItemContext = { previous: ApiResult<Playlist> | undefined };

/**
 * Takes a title out of a playlist. It leaves the list at once, the titles below moving up a rank,
 * and comes back if the server refuses.
 */
export const useRemoveFromPlaylist = (): UndoableMutationResult<Playlist, RemoveItemInput, RemoveItemContext> => {
  const queryClient = useQueryClient();

  return useUndoableMutation<Playlist, RemoveItemInput, RemoveItemContext>({
    undo: ({ id, itemId }) => ({
      done: `Removed from ${quoted(playlistTitle(queryClient, id))}`,
      failed: 'Couldn’t remove that',
      body: itemTitles(queryClient, id, [itemId])[0],
    }),
    revert: ({ id, itemId }, _saved, context) => putItemsBack(id, [itemId], context?.previous?.data),
    mutationFn: async ({ id, itemId }) => {
      try {
        const response = await api.delete<ApiEnvelope<Playlist>>(`/playlists/${id}/items/${itemId}`);

        return response.data.data as Playlist;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async ({ id, itemId }) => {
      const key = QUERY_KEYS.playlists.detail(id);

      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<ApiResult<Playlist>>(key);

      if (previous) {
        queryClient.setQueryData(key, withoutPlaylistItem(previous, itemId));
      }

      return { previous };
    },
    onError: (_error, { id }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(QUERY_KEYS.playlists.detail(id), context.previous);
      }
    },
    onSuccess: (playlist, { id }) => {
      const key = QUERY_KEYS.playlists.detail(id);
      const current = queryClient.getQueryData<ApiResult<Playlist>>(key);

      queryClient.setQueryData<ApiResult<Playlist>>(key, { data: playlist, meta: current?.meta ?? null });
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.playlists.list }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

type RemoveItemsInput = { id: string; itemIds: string[] };

/**
 * Takes several picked titles out of a playlist in one call. They leave the list at once, the rest
 * closing up, and come back if the server refuses.
 */
export const useRemoveItemsFromPlaylist = (): UndoableMutationResult<Playlist, RemoveItemsInput, RemoveItemContext> => {
  const queryClient = useQueryClient();

  return useUndoableMutation<Playlist, RemoveItemsInput, RemoveItemContext>({
    undo: ({ id, itemIds }) => ({
      done: `Removed from ${quoted(playlistTitle(queryClient, id))}`,
      failed: `Couldn’t remove ${thatOrThose(itemIds.length)}`,
      body: titlesBody(itemTitles(queryClient, id, itemIds)),
    }),
    revert: ({ id, itemIds }, _saved, context) => putItemsBack(id, itemIds, context?.previous?.data),
    mutationFn: async ({ id, itemIds }) => {
      try {
        const response = await api.post<ApiEnvelope<Playlist>>(`/playlists/${id}/items/remove`, { itemIds });

        return response.data.data as Playlist;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async ({ id, itemIds }) => {
      const key = QUERY_KEYS.playlists.detail(id);

      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<ApiResult<Playlist>>(key);

      if (previous) {
        queryClient.setQueryData(key, withoutPlaylistItems(previous, itemIds));
      }

      return { previous };
    },
    onError: (_error, { id }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(QUERY_KEYS.playlists.detail(id), context.previous);
      }
    },
    onSuccess: (playlist, { id }) => {
      const key = QUERY_KEYS.playlists.detail(id);
      const current = queryClient.getQueryData<ApiResult<Playlist>>(key);

      queryClient.setQueryData<ApiResult<Playlist>>(key, { data: playlist, meta: current?.meta ?? null });
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.playlists.list }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all }),
      ]);
    },
  });
};

export const useResetPlaylistCode = (): UseMutationResult<Playlist, ApiError, string> =>
  useApiMutation<string, Playlist>({
    method: 'post',
    url: (id) => `/playlists/${id}/invite`,
    body: () => ({}),
    invalidates: [QUERY_KEYS.playlists.all],
  });

type ReorderInput = { id: string; itemIds: string[] };
type ReorderContext = { previous: ApiResult<Playlist> | undefined };

/**
 * Saves a new order for a playlist's titles: the first id becomes #1. The list moves at once on screen
 * and goes back if the server refuses, for example when someone else changed the playlist meanwhile.
 */
export const useReorderPlaylist = (): UndoableMutationResult<Playlist, ReorderInput, ReorderContext> => {
  const queryClient = useQueryClient();

  return useUndoableMutation<Playlist, ReorderInput, ReorderContext>({
    undo: ({ id }) => ({ done: 'Order changed', failed: 'Couldn’t save the new order', body: playlistTitle(queryClient, id) }),
    revert: async ({ id }, _saved, context) => {
      const before = context?.previous?.data;

      if (before) {
        await send(() => api.put(`/playlists/${id}/items/order`, { itemIds: before.items.map((item) => item.id) }));
      }
    },
    mutationFn: async ({ id, itemIds }) => {
      try {
        const response = await api.put<ApiEnvelope<Playlist>>(`/playlists/${id}/items/order`, { itemIds });

        return response.data.data as Playlist;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async ({ id, itemIds }) => {
      const key = QUERY_KEYS.playlists.detail(id);

      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<ApiResult<Playlist>>(key);

      if (previous) {
        const byId = new Map(previous.data.items.map((item) => [item.id, item]));
        const items = itemIds.flatMap((itemId) => {
          const item = byId.get(itemId);

          return item ? [item] : [];
        });

        queryClient.setQueryData<ApiResult<Playlist>>(key, { ...previous, data: { ...previous.data, items } });
      }

      return { previous };
    },
    onError: (_error, { id }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(QUERY_KEYS.playlists.detail(id), context.previous);
      }
    },
    onSuccess: (playlist, { id }) => {
      const key = QUERY_KEYS.playlists.detail(id);
      const current = queryClient.getQueryData<ApiResult<Playlist>>(key);

      queryClient.setQueryData<ApiResult<Playlist>>(key, { data: playlist, meta: current?.meta ?? null });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.playlists.list });
    },
  });
};
