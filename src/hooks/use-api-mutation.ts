import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import type { UndoLabel } from '@/features/undo/undo-notes';
import type { ApiEnvelope } from '@/types';
import { type UndoableMutationResult, useUndoableMutation } from './use-undoable-mutation';

type Method = 'post' | 'patch' | 'put' | 'delete';

type UseApiMutationOptions<TVariables, TResult, TContext> = {
  method: Method;
  url: string | ((variables: TVariables) => string);
  body?: (variables: TVariables) => unknown;
  /** Query keys to refresh after the write, whether it worked or not. */
  invalidates: QueryKey[] | ((variables: TVariables, result: TResult | undefined) => QueryKey[]);
  onSuccess?: (result: TResult, variables: TVariables) => void;
  /**
   * What the Undo pop-up says. Leave it out, or give null, for a change with no Undo, such as
   * signing in or creating something the screen then opens.
   */
  undo?: (variables: TVariables) => UndoLabel | null;
  /** Sends the opposite of the saved change when the person presses Undo. */
  revert?: (variables: TVariables, result: TResult, context: TContext | undefined) => Promise<void>;
  /** Shows the change on screen before it is sent; give back what onRollback needs to put it back. */
  onMutate?: (variables: TVariables) => Promise<TContext> | TContext;
  /** Puts the screen back after Undo or a refusal. */
  onRollback?: (variables: TVariables, context: TContext | undefined) => void;
};

export const useApiMutation = <TVariables = void, TResult = unknown, TContext = unknown>({
  method,
  url,
  body,
  invalidates,
  onSuccess,
  undo = () => null,
  revert,
  onMutate,
  onRollback,
}: UseApiMutationOptions<TVariables, TResult, TContext>): UndoableMutationResult<TResult, TVariables, TContext> => {
  const queryClient = useQueryClient();

  return useUndoableMutation<TResult, TVariables, TContext>({
    undo,
    ...(revert ? { revert } : {}),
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
    ...(onMutate ? { onMutate } : {}),
    onError: (_error, variables, context) => onRollback?.(variables, context),
    onSuccess: (result, variables) => onSuccess?.(result, variables),
    onSettled: async (result, error, variables) => {
      // After a refusal or an Undo too, so the screen ends up matching the server.
      const keys = typeof invalidates === 'function' ? invalidates(variables, result) : invalidates;

      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
};
