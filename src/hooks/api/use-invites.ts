import type { UseMutationResult } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, JoinTarget } from '@/types';
import { useApiMutation } from '../use-api-mutation';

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
    invalidates: [QUERY_KEYS.playlists.all, QUERY_KEYS.groups.all, QUERY_KEYS.notifications, QUERY_KEYS.people],
  });
