import { useSyncExternalStore } from 'react';
import { getHeldWrites, type HeldWriteNote, subscribeHeldWrites } from '@/features/undo/held-writes';

/** The changes waiting to be sent, and notes about ones that were refused, oldest first. */
export const useHeldWrites = (): readonly HeldWriteNote[] => useSyncExternalStore(subscribeHeldWrites, getHeldWrites, getHeldWrites);
