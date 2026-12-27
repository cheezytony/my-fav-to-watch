import type { LibraryEntry } from '@/types';
import type { AddOutcome } from './add-entries';

/** Where a one-tap add of a single title stands. */
export type QuickAddState =
  | { kind: 'idle' }
  /** Shown as added while its Undo pop-up counts down; nothing has been sent yet. */
  | { kind: 'held' }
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

const titles = (count: number): string => `${count} ${count === 1 ? 'title' : 'titles'}`;

/**
 * What the pick bar says after picked titles went straight to the library. `addedAs` names the
 * status they went in with, such as "unwatched". Titles that failed stay picked, so Add can try
 * them again.
 */
export const quickAddManyMessages = (outcome: AddOutcome, addedAs: string): { success?: string; error?: string } => {
  const { added, alreadyIds, failed } = outcome;
  const already = alreadyIds.length === 0 ? '' : `${titles(alreadyIds.length)} ${alreadyIds.length === 1 ? 'was' : 'were'} already in it.`;
  const addedText = added.length === 0 ? '' : `Added ${added.length === 1 ? (added[0]?.item.title ?? 'it') : titles(added.length)} to your library as ${addedAs}.`;
  const success = [addedText, already].filter(Boolean).join(' ') || undefined;

  if (failed.length === 0) {
    return { success };
  }

  const error =
    failed.length === 1
      ? `Couldn’t add one title: ${failed[0]?.error.message ?? 'Something went wrong.'} Tap Add to try again.`
      : `Couldn’t add ${titles(failed.length)}. Tap Add to try again.`;

  return { ...(success ? { success } : {}), error };
};
