import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, Group, Visibility } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

export const useGroups = (): UseQueryResult<ApiResult<Group[]>, ApiError> =>
  useApiRequest<Group[]>({ key: QUERY_KEYS.groups.list, url: '/groups' });

export const useGroup = (id: string): UseQueryResult<ApiResult<Group>, ApiError> =>
  useApiRequest<Group>({ key: QUERY_KEYS.groups.detail(id), url: `/groups/${id}`, enabled: id.length > 0 });

export type NewGroupInput = {
  name: string;
  description: string;
  visibility: Visibility;
};

export const useCreateGroup = (): UseMutationResult<Group, ApiError, NewGroupInput> =>
  useApiMutation<NewGroupInput, Group>({
    method: 'post',
    url: '/groups',
    invalidates: [QUERY_KEYS.groups.all],
  });

export type GroupUpdate = Partial<NewGroupInput> & { id: string };

export const useUpdateGroup = (): UseMutationResult<Group, ApiError, GroupUpdate> =>
  useApiMutation<GroupUpdate, Group>({
    method: 'patch',
    url: ({ id }) => `/groups/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.groups.all, QUERY_KEYS.playlists.all],
  });

export const useLeaveGroup = (): UseMutationResult<{ id: string }, ApiError, string> =>
  useApiMutation<string, { id: string }>({
    method: 'delete',
    url: (id) => `/groups/${id}`,
    invalidates: [QUERY_KEYS.groups.all, QUERY_KEYS.playlists.all],
  });
