import type { LibraryEntry } from '@/types';
import type { AddOutcome } from './add-entries';

/** Where a one-tap add of a single title stands. */
export type QuickAddState =
  | { kind: 'idle' }
  | { kind: 'adding' }
  | { kind: 'added'; entry: LibraryEntry }
  | { kind: 'already' }
  | { kind: 'failed'; message: string };

export const QUICK_ADD_IDLE: QuickAddState = { kind: 'idle' };

const FALLBACK_ERROR = 'We couldn’t add this. Try again.';

/** Reads the batch outcome for the one title that was sent. */
export const quickAddResult = (outcome: AddOutcome, itemId: string): QuickAddState => {
  const entry = outcome.added.find((candidate) => candidate.item.id === itemId) ?? outcome.added[0];

  if (entry) {
    return { kind: 'added', entry };
  }

  if (outcome.alreadyIds.includes(itemId)) {
    return { kind: 'already' };
  }

  const failure = outcome.failed.find((candidate) => candidate.itemId === itemId) ?? outcome.failed[0];

  return { kind: 'failed', message: failure?.error.message || FALLBACK_ERROR };
};
