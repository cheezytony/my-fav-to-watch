import { keepPreviousData, type QueryKey, type UseQueryResult, useQuery } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import type { ApiEnvelope, ApiError, PaginationMeta } from '@/types';

export type ApiResult<T> = {
  data: T;
  meta: PaginationMeta | null;
};

type UseApiRequestOptions = {
  key: QueryKey;
  url: string;
  params?: Record<string, string | number | undefined>;
  enabled?: boolean;
  /** Keep showing the last answer while a new key loads, so changing a sort or filter doesn't blank the list. */
  keepPrevious?: boolean;
  /** Asks again this often while the screen is open, in milliseconds. */
  refetchInterval?: number;
};

export const useApiRequest = <T>({ key, url, params, enabled = true, keepPrevious = false, refetchInterval }: UseApiRequestOptions): UseQueryResult<ApiResult<T>, ApiError> =>
  useQuery<ApiResult<T>, ApiError>({
    queryKey: key,
    enabled,
    ...(refetchInterval ? { refetchInterval } : {}),
    ...(keepPrevious ? { placeholderData: keepPreviousData } : {}),
    queryFn: async ({ signal }) => {
      try {
        const response = await api.get<ApiEnvelope<T>>(url, { params, signal });

        return { data: response.data.data as T, meta: response.data.meta };
      } catch (error) {
        throw toApiError(error);
      }
    },
  });
