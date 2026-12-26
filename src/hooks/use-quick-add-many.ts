import { useCallback, useEffect, useMemo, useState } from 'react';
import { rememberItems } from '@/api/item-memory';
import { type AddOutcome, type AddProgress, failedChunk } from '@/features/library/add-entries';
import { useAddEntries } from '@/hooks/api/use-library';
import type { ApiError, MediaItem } from '@/types';

/** Where a one-tap add of several picked titles stands. */
export type QuickAddManyState = { kind: 'idle' } | { kind: 'adding'; progress: AddProgress | null } | { kind: 'done'; outcome: AddOutcome };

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
    setState((current) => (current.kind === 'adding' ? { kind: 'adding', progress } : current));
  }, []);
  const mutation = useAddEntries({ onProgress });
  const key = useMemo(() => items.map((item) => item.id).join(','), [items]);

  useEffect(() => {
    setState((current) => (current.kind === 'adding' ? current : IDLE));
  }, [key]);

  const add = useCallback((): void => {
    if (items.length === 0 || state.kind === 'adding') {
      return;
    }

    const itemIds = items.map((item) => item.id);

    rememberItems([...items]);
    setState({ kind: 'adding', progress: null });
    mutation.mutate(
      { itemIds, rating: 0, note: '', isPublic: true },
      {
        onSuccess: (outcome) => setState({ kind: 'done', outcome }),
        onError: (error: ApiError) => setState({ kind: 'done', outcome: failedChunk(itemIds, error) }),
      },
    );
  }, [items, mutation, state.kind]);

  return { state, add };
};
