import { type UseMutationResult, type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import { useAuth } from '@/context/auth-context';
import type { ApiError, ItemReviews, PublicUser } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

/** The viewer's review of a title, friends' reviews, and the asks either way. Nothing is asked for while signed out. */
export const useItemReviews = (itemId: string): UseQueryResult<ApiResult<ItemReviews>, ApiError> => {
  const { user } = useAuth();

  return useApiRequest<ItemReviews>({
    key: QUERY_KEYS.reviews.item(itemId),
    url: `/reviews/items/${encodeURIComponent(itemId)}`,
    enabled: Boolean(user) && itemId.length > 0,
  });
};

/** The viewer's friends: people they share a playlist or group with, or met through a friend invite. */
export const useFriends = (): UseQueryResult<ApiResult<PublicUser[]>, ApiError> => {
  const { user } = useAuth();

  return useApiRequest<PublicUser[]>({ key: QUERY_KEYS.friends, url: '/people/friends', enabled: Boolean(user) });
};

export type AskForReviewsInput = { itemId: string; userIds: string[] };

/** Asks friends what they thought of a title. The title's reviews show the new asks as soon as the answer is in. */
export const useAskForReviews = (): UseMutationResult<ItemReviews, ApiError, AskForReviewsInput> => {
  const queryClient = useQueryClient();

  return useApiMutation<AskForReviewsInput, ItemReviews>({
    method: 'post',
    url: '/reviews/requests',
    invalidates: ({ itemId }) => [QUERY_KEYS.reviews.item(itemId)],
    onSuccess: (reviews) => queryClient.setQueryData(QUERY_KEYS.reviews.item(reviews.itemId), { data: reviews, meta: null }),
  });
};

export type DropReviewRequestInput = { id: string; itemId: string };

/** Cancels an ask the viewer made, or turns down one made of them. */
export const useDropReviewRequest = (): UseMutationResult<{ id: string }, ApiError, DropReviewRequestInput> =>
  useApiMutation<DropReviewRequestInput, { id: string }>({
    method: 'delete',
    url: ({ id }) => `/reviews/requests/${id}`,
    invalidates: ({ itemId }) => [QUERY_KEYS.reviews.item(itemId)],
  });
