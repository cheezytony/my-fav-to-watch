import { type UseMutationResult, type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import { subscriptionLabel } from '@/features/updates/updates';
import type { ApiEnvelope, ApiError, Subscription, SubscriptionTargetType, UpdateStory } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';
import { type UndoableMutationResult, useUndoableMutation } from '../use-undoable-mutation';

/** How often the badge asks for new updates while the app is open; it also asks when the app comes back. */
const UNREAD_EVERY_MS = 2 * 60_000;

export const useUpdates = (): UseQueryResult<ApiResult<UpdateStory[]>, ApiError> =>
  useApiRequest<UpdateStory[]>({ key: QUERY_KEYS.updates.feed, url: '/updates' });

export const useUnreadUpdates = (enabled = true): UseQueryResult<ApiResult<{ count: number }>, ApiError> =>
  useApiRequest<{ count: number }>({
    key: QUERY_KEYS.updates.unread,
    url: '/updates/unread',
    enabled,
    refetchInterval: UNREAD_EVERY_MS,
  });

/** Opening the feed clears the badge. The stories keep their unread dots until the next visit. */
export const useMarkUpdatesSeen = (): UseMutationResult<{ seen: boolean }, ApiError, void> => {
  const queryClient = useQueryClient();

  return useApiMutation<void, { seen: boolean }>({
    method: 'post',
    url: '/updates/seen',
    body: () => ({}),
    invalidates: [],
    onSuccess: () => queryClient.setQueryData<ApiResult<{ count: number }>>(QUERY_KEYS.updates.unread, { data: { count: 0 }, meta: null }),
  });
};

export const useSubscriptions = (): UseQueryResult<ApiResult<Subscription[]>, ApiError> =>
  useApiRequest<Subscription[]>({ key: QUERY_KEYS.updates.subscriptions, url: '/subscriptions' });

export const useSubscriptionStatus = (type: SubscriptionTargetType, id: string, enabled = true): UseQueryResult<ApiResult<{ subscribed: boolean }>, ApiError> =>
  useApiRequest<{ subscribed: boolean }>({
    key: QUERY_KEYS.updates.status(type, id),
    url: `/subscriptions/${type}/${id}`,
    enabled: enabled && id.length > 0,
  });

export type SubscribeInput = { type: SubscriptionTargetType; id: string; subscribed: boolean; name: string };

type SubscribeContext = { previous: ApiResult<{ subscribed: boolean }> | undefined };

const send = async (type: SubscriptionTargetType, id: string, subscribed: boolean): Promise<boolean> => {
  try {
    const response = await api.request<ApiEnvelope<{ subscribed: boolean }>>({
      method: subscribed ? 'put' : 'delete',
      url: `/subscriptions/${type}/${id}`,
    });

    return Boolean(response.data.data?.subscribed);
  } catch (error) {
    throw toApiError(error);
  }
};

/** Subscribes or unsubscribes. The button changes at once, goes back if the server refuses, and offers Undo. */
export const useSetSubscription = (): UndoableMutationResult<boolean, SubscribeInput, SubscribeContext> => {
  const queryClient = useQueryClient();

  return useUndoableMutation<boolean, SubscribeInput, SubscribeContext>({
    undo: ({ type, subscribed, name }) => subscriptionLabel(type, subscribed, name),
    revert: async ({ type, id, subscribed }) => {
      await send(type, id, !subscribed);
    },
    mutationFn: ({ type, id, subscribed }) => send(type, id, subscribed),
    onMutate: async ({ type, id, subscribed }) => {
      const key = QUERY_KEYS.updates.status(type, id);

      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<ApiResult<{ subscribed: boolean }>>(key);

      queryClient.setQueryData<ApiResult<{ subscribed: boolean }>>(key, { data: { subscribed }, meta: null });

      return { previous };
    },
    onError: (_error, { type, id }, context) => {
      queryClient.setQueryData(QUERY_KEYS.updates.status(type, id), context?.previous ?? { data: { subscribed: false }, meta: null });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.updates.all });
    },
  });
};
