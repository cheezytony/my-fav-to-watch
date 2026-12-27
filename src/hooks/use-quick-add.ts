import { useCallback, useEffect, useState } from 'react';
import { rememberItems } from '@/api/item-memory';
import { type QuickAddState, QUICK_ADD_IDLE, quickAddResult } from '@/features/library/quick-add';
import { useAddEntries } from '@/hooks/api/use-library';
import type { ApiError, MediaItem } from '@/types';

export type QuickAdd = {
  state: QuickAddState;
  /** Adds the title as not watched or heard yet, public, with no rating or note. */
  add: () => void;
};

/**
 * Puts one title straight into the library, without the add sheet. It goes in as the add sheet's
 * defaults would put it: not watched or heard yet, on the profile, unrated. The state starts over
 * when the title changes.
 */
export const useQuickAdd = (item: MediaItem | undefined): QuickAdd => {
  const mutation = useAddEntries();
  const [state, setState] = useState<QuickAddState>(QUICK_ADD_IDLE);
  const itemId = item?.id;

  useEffect(() => {
    setState(QUICK_ADD_IDLE);
  }, [itemId]);

  const add = useCallback((): void => {
    if (!item || state.kind === 'adding' || state.kind === 'held') {
      return;
    }

    rememberItems([item]);
    // It shows as added straight away; the Undo pop-up counts down before anything is sent.
    setState({ kind: 'held' });
    mutation.mutate(
      { itemIds: [item.id], rating: 0, note: '', isPublic: true },
      {
        onSuccess: (outcome) => setState(quickAddResult(outcome, item.id)),
        onError: (error: ApiError) => setState({ kind: 'failed', message: error.message }),
        onUndone: () => setState(QUICK_ADD_IDLE),
      },
    );
  }, [item, mutation, state.kind]);

  return { state, add };
};
