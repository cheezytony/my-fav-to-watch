import { useSyncExternalStore } from 'react';
import { getUndoNotes, subscribeUndoNotes, type UndoNote } from '@/features/undo/undo-notes';

/** The changes Undo is on offer for, and notes about ones that failed, oldest first. */
export const useUndoNotes = (): readonly UndoNote[] => useSyncExternalStore(subscribeUndoNotes, getUndoNotes, getUndoNotes);
