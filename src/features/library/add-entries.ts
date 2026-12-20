import type { ApiError, LibraryEntry } from '@/types';

/** The most titles one save takes, so a big pick can't flood the API. */
export const MAX_PICKS = 20;

/** How many adds run at once. The API is serverless, so this keeps database connections few. */
export const ADD_CONCURRENCY = 4;

export const ALREADY_IN_LIBRARY = 'ALREADY_IN_LIBRARY';

export type AddOutcome = {
  added: LibraryEntry[];
  /** Picked titles the library already had. */
  alreadyIds: string[];
  failed: { itemId: string; error: ApiError }[];
};

/** Runs `run` over every item, at most `limit` at a time, and keeps every result in input order. */
export const settleInBatches = async <T, R>(items: T[], limit: number, run: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> => {
  const results: PromiseSettledResult<R>[] = [];

  for (let start = 0; start < items.length; start += limit) {
    const batch = items.slice(start, start + limit);

    results.push(...(await Promise.allSettled(batch.map(run))));
  }

  return results;
};

const isApiError = (value: unknown): value is ApiError =>
  typeof value === 'object' && value !== null && typeof (value as ApiError).code === 'string' && typeof (value as ApiError).message === 'string';

/** Sorts each pick's result into added, already there, or failed. */
export const sortAddResults = (itemIds: string[], results: PromiseSettledResult<LibraryEntry>[]): AddOutcome =>
  itemIds.reduce<AddOutcome>(
    (outcome, itemId, index) => {
      const result = results[index];

      if (result?.status === 'fulfilled') {
        outcome.added.push(result.value);
      } else {
        const error: ApiError = isApiError(result?.reason) ? result.reason : { code: 'UNKNOWN', message: 'Something went wrong.' };

        if (error.code === ALREADY_IN_LIBRARY) {
          outcome.alreadyIds.push(itemId);
        } else {
          outcome.failed.push({ itemId, error });
        }
      }

      return outcome;
    },
    { added: [], alreadyIds: [], failed: [] },
  );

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
