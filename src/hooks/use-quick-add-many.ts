import { useCallback, useEffect, useMemo, useState } from 'react';
import { rememberItems } from '@/api/item-memory';
import { type AddOutcome, type AddProgress, failedChunk } from '@/features/library/add-entries';
import { useAddEntries } from '@/hooks/api/use-library';
import type { ApiError, MediaItem } from '@/types';

/** Where a one-tap add of several picked titles stands. */
export type QuickAddManyState =
  | { kind: 'idle' }
  /** Shown as added while the Undo pop-up counts down; nothing has been sent yet. */
  | { kind: 'held' }
  | { kind: 'adding'; progress: AddProgress | null }
  | { kind: 'done'; outcome: AddOutcome };

export type QuickAddMany = {
  state: QuickAddManyState;
  /** Puts every given title in the library as not watched or heard yet, public, unrated. */
  add: () => void;
};

const IDLE: QuickAddManyState = { kind: 'idle' };

/**
 * Puts picked titles straight into the library, without the add sheet, with the same defaults as
 * the one-title add. A second tap while they go in does nothing. The result clears once the picks
 * change.
 */
export const useQuickAddMany = (items: readonly MediaItem[]): QuickAddMany => {
  const [state, setState] = useState<QuickAddManyState>(IDLE);
  const onProgress = useCallback((progress: AddProgress | null) => {
    // Progress only starts once the hold is over and the titles are on their way.
    setState((current) => {
      if (current.kind === 'adding') {
        return { kind: 'adding', progress };
      }

      return current.kind === 'held' && progress ? { kind: 'adding', progress } : current;
    });
  }, []);
  const mutation = useAddEntries({ onProgress });
  const key = useMemo(() => items.map((item) => item.id).join(','), [items]);

  useEffect(() => {
    setState((current) => (current.kind === 'adding' || current.kind === 'held' ? current : IDLE));
  }, [key]);

  const add = useCallback((): void => {
    if (items.length === 0 || state.kind === 'adding' || state.kind === 'held') {
      return;
    }

    const itemIds = items.map((item) => item.id);

    rememberItems([...items]);
    setState({ kind: 'held' });
    mutation.mutate(
      { itemIds, rating: 0, note: '', isPublic: true },
      {
        onSuccess: (outcome) => setState({ kind: 'done', outcome }),
        onError: (error: ApiError) => setState({ kind: 'done', outcome: failedChunk(itemIds, error) }),
        onUndone: () => setState(IDLE),
      },
    );
  }, [items, mutation, state.kind]);

  return { state, add };
};
