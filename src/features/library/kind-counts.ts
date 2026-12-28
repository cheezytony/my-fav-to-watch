import type { ApiResult } from '@/hooks/use-api-request';
import type { KindCounts, LibraryEntry, MediaKind } from '@/types';

/** No titles of any kind. */
export const NO_KIND_COUNTS: KindCounts = { movie: 0, show: 0, album: 0, track: 0 };

/** The kinds of these entries, one per entry, from whichever cached lists hold them. */
export const kindsOfEntries = (lists: readonly (ApiResult<LibraryEntry[]> | undefined)[], ids: readonly string[]): MediaKind[] => {
  const kinds = new Map<string, MediaKind>();

  lists.forEach((list) => list?.data.forEach((entry) => kinds.set(entry.id, entry.item.kind)));

  return [...new Set(ids)].flatMap((id) => {
    const kind = kinds.get(id);

    return kind ? [kind] : [];
  });
};

/** The library's counts with these titles taken off, never below zero. No kinds gives back the same counts. */
export const withoutKinds = (result: ApiResult<KindCounts>, kinds: readonly MediaKind[]): ApiResult<KindCounts> => {
  if (kinds.length === 0) {
    return result;
  }

  const counts = { ...result.data };

  kinds.forEach((kind) => {
    counts[kind] = Math.max(0, counts[kind] - 1);
  });

  return { ...result, data: counts };
};
