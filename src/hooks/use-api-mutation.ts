import { type QueryKey, type UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import type { ApiEnvelope, ApiError } from '@/types';

type Method = 'post' | 'patch' | 'put' | 'delete';

type UseApiMutationOptions<TVariables, TResult> = {
  method: Method;
  url: string | ((variables: TVariables) => string);
  body?: (variables: TVariables) => unknown;
  /** Query keys to refresh after a successful write. */
  invalidates: QueryKey[] | ((variables: TVariables, result: TResult) => QueryKey[]);
  onSuccess?: (result: TResult, variables: TVariables) => void;
};

export const useApiMutation = <TVariables = void, TResult = unknown>({
  method,
  url,
  body,
  invalidates,
  onSuccess,
}: UseApiMutationOptions<TVariables, TResult>): UseMutationResult<TResult, ApiError, TVariables> => {
  const queryClient = useQueryClient();

  return useMutation<TResult, ApiError, TVariables>({
    mutationFn: async (variables) => {
      const path = typeof url === 'function' ? url(variables) : url;
      const payload = body ? body(variables) : variables;

      try {
        const response = await api.request<ApiEnvelope<TResult>>({
          method,
          url: path,
          data: method === 'delete' ? undefined : payload,
        });

        return response.data.data as TResult;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onSuccess: async (result, variables) => {
      const keys = typeof invalidates === 'function' ? invalidates(variables, result) : invalidates;

      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

      onSuccess?.(result, variables);
    },
  });
};
