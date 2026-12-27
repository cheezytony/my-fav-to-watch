import { type UseMutationOptions, type UseMutationResult, useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { isHeld, isUndone, sendAfterHold, type WriteLabel } from '@/features/undo/held-writes';
import type { ApiError } from '@/types';
import { useHeldWrites } from './use-held-writes';

/**
 * Per-call callbacks. Unlike TanStack's own, every call gets its answer, not only the latest one,
 * as long as the screen that made it is still open: several changes can wait at once.
 */
export type UndoableMutateOptions<TData, TVariables> = {
  onSuccess?: (data: TData, variables: TVariables) => void;
  onError?: (error: ApiError, variables: TVariables) => void;
  /** Called instead of onError when the person pressed Undo. Nothing was sent. */
  onUndone?: (variables: TVariables) => void;
  onSettled?: (data: TData | undefined, error: ApiError | null, variables: TVariables) => void;
};

export type UndoableMutationResult<TData, TVariables, TContext = unknown> = UseMutationResult<TData, ApiError, TVariables, TContext> & {
  mutate: (variables: TVariables, options?: UndoableMutateOptions<TData, TVariables>) => void;
  /** The latest change is on screen and still waiting for its Undo time to run out. */
  isHolding: boolean;
};

export type UndoableMutationOptions<TData, TVariables, TContext> = Omit<UseMutationOptions<TData, ApiError, TVariables, TContext>, 'mutationFn'> & {
  mutationFn: (variables: TVariables) => Promise<TData>;
  /**
   * What the Undo pop-up says for these variables, or null to send at once with no pop-up. It is
   * read before onMutate, so it can name things the optimistic change is about to take off screen.
   * onMutate should show the change; onError puts it back, on Undo as well as on a refusal.
   */
  undo: (variables: TVariables) => WriteLabel | null;
};

/**
 * A mutation that waits UNDO_DELAY_MS before it sends, with an Undo pop-up. Undo ends it with an
 * error that isUndone() recognises, so the mutation's own onError rolls the screen back; mutate's
 * per-call onError is skipped for it, and onUndone runs instead. isPending stays false while the
 * change only waits, so buttons don't spin for a request that hasn't gone yet.
 */
export const useUndoableMutation = <TData = unknown, TVariables = void, TContext = unknown>({
  mutationFn,
  undo,
  onMutate,
  ...options
}: UndoableMutationOptions<TData, TVariables, TContext>): UndoableMutationResult<TData, TVariables, TContext> => {
  // Re-render when a hold starts or ends, so isPending and isHolding stay current.
  useHeldWrites();

  // Labels by variables, taken before onMutate changes the cache they are read from.
  const labels = useRef(new Map<TVariables, WriteLabel | null>());

  const result = useMutation<TData, ApiError, TVariables, TContext>({
    ...options,
    onMutate: async (variables, context) => {
      labels.current.set(variables, undo(variables));

      return (onMutate ? await onMutate(variables, context) : undefined) as TContext;
    },
    mutationFn: (variables) => {
      const label = labels.current.has(variables) ? (labels.current.get(variables) ?? null) : undo(variables);

      labels.current.delete(variables);

      return sendAfterHold(label, () => mutationFn(variables), variables);
    },
  });
  const { mutateAsync } = result;
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const mutate = useCallback(
    (variables: TVariables, { onSuccess, onError, onUndone, onSettled }: UndoableMutateOptions<TData, TVariables> = {}): void => {
      mutateAsync(variables).then(
        (data) => {
          if (mounted.current) {
            onSuccess?.(data, variables);
            onSettled?.(data, null, variables);
          }
        },
        (error: ApiError) => {
          if (!mounted.current) {
            return;
          }

          if (isUndone(error)) {
            onUndone?.(variables);
          } else {
            onError?.(error, variables);
          }

          onSettled?.(undefined, error, variables);
        },
      );
    },
    [mutateAsync],
  );

  const isHolding = result.isPending && result.variables !== undefined && isHeld(result.variables);

  return useMemo(
    () => ({ ...result, mutate, isPending: result.isPending && !isHolding, isHolding }) as UndoableMutationResult<TData, TVariables, TContext>,
    [result, mutate, isHolding],
  );
};
