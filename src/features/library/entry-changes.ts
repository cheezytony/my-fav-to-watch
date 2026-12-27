import type { ApiResult } from '@/hooks/use-api-request';
import type { LibraryEntry } from '@/types';

/** The parts of an entry the edit sheet saves. */
export type EntryChanges = Partial<Pick<LibraryEntry, 'status' | 'rating' | 'note' | 'isPublic'>>;

/** A cached entry with the edit applied, so the screen shows it before the server answers. */
export const withEntryChanges = (result: ApiResult<LibraryEntry>, changes: EntryChanges): ApiResult<LibraryEntry> => ({
  ...result,
  data: { ...result.data, ...changes },
});

/** A cached library list with one entry edited. Lists without that entry come back as they were. */
export const withListEntryChanges = (result: ApiResult<LibraryEntry[]>, id: string, changes: EntryChanges): ApiResult<LibraryEntry[]> =>
  result.data.some((entry) => entry.id === id)
    ? { ...result, data: result.data.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)) }
    : result;
