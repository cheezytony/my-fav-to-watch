import type { ApiError, LibraryEntry } from '@/types';

export { MAX_PICKS } from '@/features/catalog/picks';

/**
 * How many titles go in one request. The API takes up to 100, but smaller requests let the sheet
 * show progress, stay well inside a serverless time limit, and lose only one chunk if one fails.
 */
export const ADD_CHUNK_SIZE = 25;

export type AddOutcome = {
  added: LibraryEntry[];
  /** Picked titles the library already had. */
  alreadyIds: string[];
  failed: { itemId: string; error: ApiError }[];
};

/** What POST /library/batch sends back. */
export type BatchAddResult = {
  added: LibraryEntry[];
  alreadyIds: string[];
  failed: { itemId: string; code: string; message: string }[];
};

/** How far a big add has got, in titles. */
export type AddProgress = { done: number; total: number };

/** Splits items into runs of `size`, in order. */
export const chunk = <T>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];

  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }

  return chunks;
};

export const fromBatchResult = ({ added, alreadyIds, failed }: BatchAddResult): AddOutcome => ({
  added,
  alreadyIds,
  failed: failed.map(({ itemId, code, message }) => ({ itemId, error: { code, message } })),
});

/** A chunk whose request failed as a whole: every title in it stays picked to try again. */
export const failedChunk = (itemIds: string[], error: ApiError): AddOutcome => ({
  added: [],
  alreadyIds: [],
  failed: itemIds.map((itemId) => ({ itemId, error })),
});

export const mergeOutcomes = (outcomes: AddOutcome[]): AddOutcome =>
  outcomes.reduce<AddOutcome>(
    (merged, outcome) => ({
      added: [...merged.added, ...outcome.added],
      alreadyIds: [...merged.alreadyIds, ...outcome.alreadyIds],
      failed: [...merged.failed, ...outcome.failed],
    }),
    { added: [], alreadyIds: [], failed: [] },
  );

/** The line under the picker while a big add runs, or nothing for a small one. */
export const addProgressLabel = (progress: AddProgress | null): string | undefined =>
  progress && progress.total > ADD_CHUNK_SIZE ? `Adding ${Math.min(progress.done, progress.total)} of ${progress.total} titles…` : undefined;

const titles = (count: number): string => `${count} ${count === 1 ? 'title' : 'titles'}`;

/**
 * What the sheet says after a save. `success` covers what went in, `error` what didn't, so a
 * partial save shows both.
 */
export const addOutcomeMessages = (outcome: AddOutcome, titleOf: (itemId: string) => string | undefined): { success?: string; error?: string } => {
  const { added, alreadyIds, failed } = outcome;
  const already = alreadyIds.length === 0 ? '' : ` ${titles(alreadyIds.length)} ${alreadyIds.length === 1 ? 'was' : 'were'} already in your library.`;
  const addedText = added.length === 1 ? `Added ${added[0]?.item.title ?? 'it'}.` : `Added ${titles(added.length)}.`;
  const success = added.length > 0 ? `${addedText}${already} Pick more, or close when you’re done.` : alreadyIds.length > 0 ? already.trim() : undefined;

  if (failed.length === 0) {
    return { success };
  }

  const [first] = failed;
  const name = first ? (titleOf(first.itemId) ?? 'One title') : 'One title';
  const error =
    failed.length === 1
      ? `Couldn’t add ${name}: ${first?.error.message ?? 'Something went wrong.'} It’s still picked, so you can try again.`
      : `Couldn’t add ${titles(failed.length)}. They’re still picked, so you can try again.`;

  return { success, error };
};

export const addButtonLabel = (count: number): string => (count > 1 ? `Add ${count} to library` : 'Add to library');
