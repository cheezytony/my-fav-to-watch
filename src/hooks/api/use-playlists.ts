import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, Playlist, Visibility } from '@/types';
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

export const useRemoveFromPlaylist = (): UseMutationResult<Playlist, ApiError, { id: string; itemId: string }> =>
  useApiMutation<{ id: string; itemId: string }, Playlist>({
    method: 'delete',
    url: ({ id, itemId }) => `/playlists/${id}/items/${itemId}`,
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.profile.all],
  });

export const useResetPlaylistCode = (): UseMutationResult<Playlist, ApiError, string> =>
  useApiMutation<string, Playlist>({
    method: 'post',
    url: (id) => `/playlists/${id}/invite`,
    body: () => ({}),
    invalidates: [QUERY_KEYS.playlists.all],
  });
