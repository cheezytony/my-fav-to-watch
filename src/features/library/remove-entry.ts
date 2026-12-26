import type { ConfirmRequest } from '@/context/sheet-context';
import type { ApiResult } from '@/hooks/use-api-request';
import type { LibraryEntry } from '@/types';

/** The question asked before a title leaves the library. */
export const removeEntryConfirm = (title: string): ConfirmRequest => ({
  title: `Remove ${title}?`,
  message: 'It leaves your library and your public profile. Your rating and note go too. You can add it again any time.',
  confirmLabel: 'Remove it',
  cancelLabel: 'Keep it',
  tone: 'danger',
});

/** A cached library list without these entries. Lists without any of them come back as they were. */
export const withoutListEntries = (result: ApiResult<LibraryEntry[]>, ids: readonly string[]): ApiResult<LibraryEntry[]> => {
  const gone = new Set(ids);

  return result.data.some((entry) => gone.has(entry.id)) ? { ...result, data: result.data.filter((entry) => !gone.has(entry.id)) } : result;
};

/** A cached library list without one entry. Lists without that entry come back as they were. */
export const withoutListEntry = (result: ApiResult<LibraryEntry[]>, id: string): ApiResult<LibraryEntry[]> => withoutListEntries(result, [id]);
