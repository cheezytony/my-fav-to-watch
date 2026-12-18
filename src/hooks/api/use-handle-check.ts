import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiEnvelope, ApiError } from '@/types';
import { useDebouncedValue } from '../use-debounced-value';

export const HANDLE_PATTERN = /^[a-z0-9_.]{3,24}$/;

export const HANDLE_TAKEN_MESSAGE = 'That handle is taken. Try another.';

type Availability = { handle: string; available: boolean };

export const fetchHandleAvailability = async (handle: string, signal?: AbortSignal): Promise<Availability> => {
  try {
    const response = await api.get<ApiEnvelope<Availability>>('/auth/handle-available', { params: { handle }, signal });

    return response.data.data as Availability;
  } catch (error) {
    throw toApiError(error);
  }
};

/** Checks a handle while it is typed, once it looks valid and typing has paused. */
export const useHandleCheck = (raw: string): { handle: string; query: UseQueryResult<Availability, ApiError> } => {
  const handle = useDebouncedValue(raw.trim().toLowerCase(), 400);

  const query = useQuery<Availability, ApiError>({
    queryKey: QUERY_KEYS.handleAvailable(handle),
    enabled: HANDLE_PATTERN.test(handle),
    staleTime: 10_000,
    retry: 0,
    queryFn: ({ signal }) => fetchHandleAvailability(handle, signal),
  });

  return { handle, query };
};
