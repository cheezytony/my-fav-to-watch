import { type UseMutationResult, type UseQueryResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import { withoutPlaylistItem, withoutPlaylistItems } from '@/features/playlists/remove-item';
import { type PlaylistsAddOutcome, settledPlaylists, sortPlaylistResults, withItemsInPlaylists, withoutItemsInPlaylist } from '@/features/playlists/add-to-playlists';
import type { ApiEnvelope, ApiError, MediaItem, Playlist, Visibility } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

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

export const useUpdatePlaylist = (): UseMutationResult<Playlist, ApiError, PlaylistUpdate> =>
  useApiMutation<PlaylistUpdate, Playlist>({
    method: 'patch',
    url: ({ id }) => `/playlists/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.groups.all, QUERY_KEYS.profile.all],
  });

export const useLeavePlaylist = (): UseMutationResult<{ id: string }, ApiError, string> =>
  useApiMutation<string, { id: string }>({
    method: 'delete',
    url: (id) => `/playlists/${id}`,
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.groups.all, QUERY_KEYS.profile.all],
  });

export const useAddToPlaylist = (): UseMutationResult<Playlist, ApiError, { id: string; itemIds: string[] }> =>
  useApiMutation<{ id: string; itemIds: string[] }, Playlist>({
    method: 'post',
    url: ({ id }) => `/playlists/${id}/items`,
    body: ({ itemIds }) => ({ itemIds }),
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.profile.all],
  });

/** One title (`item`) or several (`items`, up to 100), into each picked playlist. */
type AddToPlaylistsInput = ({ item: MediaItem; items?: never } | { items: MediaItem[]; item?: never }) & { playlistIds: string[] };

const inputItems = (input: AddToPlaylistsInput): MediaItem[] => input.items ?? [input.item];
type AddToPlaylistsContext = { previous: ApiResult<Playlist[]> | undefined };

/**
 * Puts one title, or several, in each picked playlist. The playlists show them at once; each
 * playlist is its own request, so one that refuses doesn't stop the rest, and only the refused
 * ones go back.
 */
export const useAddToPlaylists = (): UseMutationResult<PlaylistsAddOutcome, ApiError, AddToPlaylistsInput, AddToPlaylistsContext> => {
  const queryClient = useQueryClient();
  const listKey = QUERY_KEYS.playlists.list;

  return useMutation<PlaylistsAddOutcome, ApiError, AddToPlaylistsInput, AddToPlaylistsContext>({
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
    onSuccess: (outcome, _input, context) => {
      const current = queryClient.getQueryData<ApiResult<Playlist[]>>(listKey);

      if (current && context?.previous) {
        queryClient.setQueryData<ApiResult<Playlist[]>>(listKey, { ...current, data: settledPlaylists(current.data, context.previous.data, outcome) });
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
export const useRemoveFromPlaylist = (): UseMutationResult<Playlist, ApiError, RemoveItemInput, RemoveItemContext> => {
  const queryClient = useQueryClient();

  return useMutation<Playlist, ApiError, RemoveItemInput, RemoveItemContext>({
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
export const useRemoveItemsFromPlaylist = (): UseMutationResult<Playlist, ApiError, RemoveItemsInput, RemoveItemContext> => {
  const queryClient = useQueryClient();

  return useMutation<Playlist, ApiError, RemoveItemsInput, RemoveItemContext>({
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
export const useReorderPlaylist = (): UseMutationResult<Playlist, ApiError, ReorderInput, ReorderContext> => {
  const queryClient = useQueryClient();

  return useMutation<Playlist, ApiError, ReorderInput, ReorderContext>({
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
