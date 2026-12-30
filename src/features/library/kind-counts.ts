import type { ApiResult } from '@/hooks/use-api-request';
import { categoriesOf } from '@/features/media/categories';
import type { KindCounts, LibraryEntry, MediaCategory } from '@/types';

/** No titles of any kind. */
export const NO_KIND_COUNTS: KindCounts = { movie: 0, show: 0, anime: 0, album: 0, track: 0 };

/**
 * The counters these entries take off, from whichever cached lists hold them: each entry's kind,
 * and anime too for an anime film or show, since it counts in both.
 */
export const kindsOfEntries = (lists: readonly (ApiResult<LibraryEntry[]> | undefined)[], ids: readonly string[]): MediaCategory[] => {
  const kinds = new Map<string, MediaCategory[]>();

  lists.forEach((list) => list?.data.forEach((entry) => kinds.set(entry.id, categoriesOf(entry.item))));

  return [...new Set(ids)].flatMap((id) => kinds.get(id) ?? []);
};

/** The library's counts with these titles taken off, never below zero. No kinds gives back the same counts. */
export const withoutKinds = (result: ApiResult<KindCounts>, kinds: readonly MediaCategory[]): ApiResult<KindCounts> => {
  if (kinds.length === 0) {
    return result;
  }

  const counts = { ...result.data };

  kinds.forEach((kind) => {
    counts[kind] = Math.max(0, (counts[kind] ?? 0) - 1);
  });

  return { ...result, data: counts };
};
