import { type UseMutationResult, type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, FriendInvite, JoinTarget } from '@/types';
import { useApiMutation } from '../use-api-mutation';
import { type ApiResult, useApiRequest } from '../use-api-request';

/** Your own friend invite code. The server makes it the first time it is asked. */
export const useFriendInvite = (enabled: boolean): UseQueryResult<ApiResult<FriendInvite>, ApiError> =>
  useApiRequest<FriendInvite>({ key: QUERY_KEYS.friendInvite, url: '/invites/mine', enabled });

/** Swaps your friend invite code for a new one. The old link stops working; friends stay friends. */
export const useResetFriendInvite = (): UseMutationResult<FriendInvite, ApiError, void> => {
  const queryClient = useQueryClient();

  return useApiMutation<void, FriendInvite>({
    method: 'post',
    url: '/invites/mine/reset',
    body: () => ({}),
    invalidates: [],
    onSuccess: (invite) => queryClient.setQueryData(QUERY_KEYS.friendInvite, { data: invite, meta: null }),
  });
};

export const useResolveInvite = (): UseMutationResult<JoinTarget, ApiError, string> =>
  useApiMutation<string, JoinTarget>({
    method: 'post',
    url: '/invites/resolve',
    body: (code) => ({ code }),
    invalidates: [],
  });

export const useAcceptInvite = (): UseMutationResult<JoinTarget, ApiError, string> =>
  useApiMutation<string, JoinTarget>({
    method: 'post',
    url: '/invites/accept',
    body: (code) => ({ code }),
    invalidates: [
      QUERY_KEYS.playlists.all,
      QUERY_KEYS.groups.all,
      QUERY_KEYS.notifications,
      QUERY_KEYS.people,
      QUERY_KEYS.reviews.all,
    ],
  });
