import { type MutationFunctionContext, type UseMutationOptions, type UseMutationResult, useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { dismissNote, offerUndo, reportFailed, UNDO_WINDOW_MS, type UndoLabel } from '@/features/undo/undo-notes';
import type { ApiError } from '@/types';

/** The error a change's own rollback gets when it was undone rather than refused. */
const UNDONE: ApiError = { code: 'UNDONE', message: 'Undone.' };

export const isUndone = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === UNDONE.code;

/**
 * Per-call callbacks. Unlike TanStack's own, every call gets its answer, not only the latest one,
 * as long as the screen that made it is still open.
 */
export type UndoableMutateOptions<TData, TVariables> = {
  onSuccess?: (data: TData, variables: TVariables) => void;
  onError?: (error: ApiError, variables: TVariables) => void;
  /** Called when the person presses Undo on this change. */
  onUndone?: (variables: TVariables) => void;
  onSettled?: (data: TData | undefined, error: ApiError | null, variables: TVariables) => void;
};

export type UndoableMutationResult<TData, TVariables, TContext = unknown> = UseMutationResult<TData, ApiError, TVariables, TContext> & {
  mutate: (variables: TVariables, options?: UndoableMutateOptions<TData, TVariables>) => void;
};

export type UndoableMutationOptions<TData, TVariables, TContext> = Omit<UseMutationOptions<TData, ApiError, TVariables, TContext>, 'mutationFn'> & {
  mutationFn: (variables: TVariables) => Promise<TData>;
  /**
   * What the Undo pop-up says for these variables, or null for a change with no Undo. It is read
   * before onMutate, so it can name things the optimistic change is about to take off screen.
   */
  undo: (variables: TVariables) => UndoLabel | null;
  /**
   * Sends the opposite of a change that was saved, such as putting a removed title back. Gets
   * what the server answered and what onMutate kept. Without it there is no Undo.
   */
  revert?: (variables: TVariables, result: TData, context: TContext | undefined) => Promise<void>;
};

/**
 * A mutation that saves at once, the way Gmail archives: the screen changes straight away, the
 * request goes, and a pop-up offers Undo for UNDO_WINDOW_MS. Undo puts the screen back at once
 * (onError runs with an error isUndone() recognises), sends `revert`, then refreshes like any
 * change (onSettled). Undo pressed while the request is still out waits for it. A refusal rolls
 * back and leaves a note.
 */
export const useUndoableMutation = <TData = unknown, TVariables = void, TContext = unknown>({
  mutationFn,
  undo,
  revert,
  onMutate,
  onError,
  onSettled,
  ...options
}: UndoableMutationOptions<TData, TVariables, TContext>): UndoableMutationResult<TData, TVariables, TContext> => {
  // Labels by variables, taken before onMutate changes the cache they are read from.
  const labels = useRef(new Map<TVariables, UndoLabel | null>());
  // What onMutate kept, for the rollback and the revert.
  const contexts = useRef(new Map<TVariables, { context: TContext | undefined; mutation: MutationFunctionContext }>());
  // Per-call onUndone, while Undo is on offer and the screen that made the call is open.
  const undoneListeners = useRef(new Map<TVariables, (variables: TVariables) => void>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const result = useMutation<TData, ApiError, TVariables, TContext>({
    ...options,
    onMutate: async (variables, mutation) => {
      labels.current.set(variables, undo(variables));

      const context = (onMutate ? await onMutate(variables, mutation) : undefined) as TContext;

      contexts.current.set(variables, { context, mutation });

      return context;
    },
    mutationFn: async (variables) => {
      const label = labels.current.has(variables) ? (labels.current.get(variables) ?? null) : undo(variables);

      labels.current.delete(variables);

      const request = mutationFn(variables);

      if (!label || !revert) {
        contexts.current.delete(variables);

        return request;
      }

      let undone = false;
      const forget = (): void => {
        contexts.current.delete(variables);
        undoneListeners.current.delete(variables);
      };

      const noteId = offerUndo(
        label,
        async () => {
          undone = true;

          const kept = contexts.current.get(variables);
          const listener = undoneListeners.current.get(variables);

          forget();

          // The screen goes back at once; the opposite change follows.
          await onError?.(UNDONE, variables, kept?.context, kept?.mutation as MutationFunctionContext);

          if (mounted.current) {
            listener?.(variables);
          }

          try {
            const saved = await request.then(
              (value) => ({ value }),
              () => null,
            );

            if (saved) {
              await revert(variables, saved.value, kept?.context);
            }
          } finally {
            await onSettled?.(undefined, UNDONE, variables, kept?.context, kept?.mutation as MutationFunctionContext);
          }
        },
        { tag: variables },
      );
      // Once Undo is no longer on offer, nothing needs what this change kept.
      setTimeout(() => {
        if (!undone) {
          forget();
        }
      }, UNDO_WINDOW_MS + 1_000);

      try {
        return await request;
      } catch (error) {
        // Nothing was saved, so there is nothing to undo: the note says it failed instead.
        if (!undone) {
          dismissNote(noteId);
          reportFailed(label, error);
        }

        throw error;
      }
    },
    ...(onError ? { onError } : {}),
    ...(onSettled ? { onSettled } : {}),
  });
  const { mutateAsync } = result;

  const mutate = useCallback(
    (variables: TVariables, { onSuccess, onError: onCallError, onUndone, onSettled: onCallSettled }: UndoableMutateOptions<TData, TVariables> = {}): void => {
      if (onUndone) {
        undoneListeners.current.set(variables, onUndone);
      }

      mutateAsync(variables).then(
        (data) => {
          if (mounted.current) {
            onSuccess?.(data, variables);
            onCallSettled?.(data, null, variables);
          }
        },
        (error: ApiError) => {
          if (mounted.current) {
            onCallError?.(error, variables);
            onCallSettled?.(undefined, error, variables);
          }
        },
      );
    },
    [mutateAsync],
  );

  return useMemo(() => ({ ...result, mutate }) as UndoableMutationResult<TData, TVariables, TContext>, [result, mutate]);
};
