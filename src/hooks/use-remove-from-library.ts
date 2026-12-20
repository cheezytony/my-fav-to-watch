import { useCallback } from 'react';
import { useSheets } from '@/context/sheet-context';
import { removeEntryConfirm } from '@/features/library/remove-entry';
import { useRemoveEntry } from '@/hooks/api/use-library';
import type { LibraryEntry } from '@/types';

type RemoveFromLibrary = {
  /**
   * Asks first, then removes. Resolves true once the server has removed it. closeCurrent closes the
   * screen that showed the entry before the notice opens.
   */
  remove: (entry: Pick<LibraryEntry, 'id' | 'item'>, options?: { closeCurrent?: boolean }) => Promise<boolean>;
  /** The entry being removed right now, if any. */
  removingId: string | null;
};

/** Removing a title from the library: a danger confirm, an optimistic remove and a notice either way. */
export const useRemoveFromLibrary = (): RemoveFromLibrary => {
  const { confirm, notify } = useSheets();
  const mutation = useRemoveEntry();
  const { mutateAsync } = mutation;

  const remove = useCallback(
    async (entry: Pick<LibraryEntry, 'id' | 'item'>, options: { closeCurrent?: boolean } = {}): Promise<boolean> => {
      const yes = await confirm(removeEntryConfirm(entry.item.title));

      if (!yes) {
        return false;
      }

      try {
        await mutateAsync(entry.id);
        notify({ title: 'Removed from your library', body: entry.item.title, tone: 'info' }, { closeCurrent: options.closeCurrent });

        return true;
      } catch (error) {
        notify({ title: 'Couldn’t remove that', body: (error as Error).message, tone: 'error' });

        return false;
      }
    },
    [confirm, notify, mutateAsync],
  );

  return { remove, removingId: mutation.isPending ? (mutation.variables ?? null) : null };
};
