import { router } from 'expo-router';
import { useCallback } from 'react';
import { useSheets } from '@/context/sheet-context';
import { removeEntryConfirm } from '@/features/library/remove-entry';
import { useRemoveEntry } from '@/hooks/api/use-library';
import type { LibraryEntry } from '@/types';

type RemoveFromLibrary = {
  /**
   * Asks first, then removes. Resolves true once the person said yes: the title leaves the library
   * on screen at once, and the Undo pop-up can bring it back. closeCurrent closes the screen that
   * showed the entry.
   */
  remove: (entry: Pick<LibraryEntry, 'id' | 'item'>, options?: { closeCurrent?: boolean }) => Promise<boolean>;
  /** The entry being sent to the server right now, if any. */
  removingId: string | null;
};

/** Removing a title from the library: a danger confirm, then an optimistic remove with an Undo pop-up. */
export const useRemoveFromLibrary = (): RemoveFromLibrary => {
  const { confirm } = useSheets();
  const mutation = useRemoveEntry();
  const { mutate } = mutation;

  const remove = useCallback(
    async (entry: Pick<LibraryEntry, 'id' | 'item'>, options: { closeCurrent?: boolean } = {}): Promise<boolean> => {
      const yes = await confirm(removeEntryConfirm(entry.item.title));

      if (!yes) {
        return false;
      }

      if (options.closeCurrent) {
        router.back();
      }

      mutate(entry.id);

      return true;
    },
    [confirm, mutate],
  );

  return { remove, removingId: mutation.isPending ? (mutation.variables ?? null) : null };
};
