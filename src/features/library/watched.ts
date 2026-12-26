import type { ApiResult } from '@/hooks/use-api-request';
import type { EntryStatus, LibraryEntry } from '@/types';

/** Flips an entry between watched (or heard) and not. Marking it again starts it over as finished. */
export const toggledWatchStatus = (status: EntryStatus): EntryStatus => (status === 'unwatched' ? 'finished' : 'unwatched');

/** A cached entry with a new status, so the screen can change before the server answers. */
export const withEntryStatus = (result: ApiResult<LibraryEntry>, status: EntryStatus): ApiResult<LibraryEntry> => ({
  ...result,
  data: { ...result.data, status },
});

/** A cached library list with one entry's status changed. Lists without that entry come back as they were. */
export const withListEntryStatus = (result: ApiResult<LibraryEntry[]>, id: string, status: EntryStatus): ApiResult<LibraryEntry[]> =>
  result.data.some((entry) => entry.id === id)
    ? { ...result, data: result.data.map((entry) => (entry.id === id ? { ...entry, status } : entry)) }
    : result;

/** A cached library list with these entries' status changed. Lists without any of them come back as they were. */
export const withListEntriesStatus = (result: ApiResult<LibraryEntry[]>, ids: readonly string[], status: EntryStatus): ApiResult<LibraryEntry[]> => {
  const changed = new Set(ids);

  return result.data.some((entry) => changed.has(entry.id))
    ? { ...result, data: result.data.map((entry) => (changed.has(entry.id) ? { ...entry, status } : entry)) }
    : result;
};
