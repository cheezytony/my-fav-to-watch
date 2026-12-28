import { kindsOfEntries, withoutKinds } from '@/features/library/kind-counts';
import type { ApiResult } from '@/hooks/use-api-request';
import type { KindCounts, LibraryEntry, MediaKind } from '@/types';

const entry = (id: string, kind: MediaKind): LibraryEntry => ({
  id,
  userId: 'user-1',
  item: { id: `item_${id}`, kind, title: `Title ${id}`, creator: 'Someone', year: 2020, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' },
  status: 'finished',
  rating: 0,
  note: '',
  isPublic: true,
  addedAt: '2026-12-20T00:00:00.000Z',
});

const counts = (data: KindCounts): ApiResult<KindCounts> => ({ data, meta: null });

describe('library counts by kind', () => {
  it('finds the kind of each entry once, across lists that share entries', () => {
    const everything: ApiResult<LibraryEntry[]> = { data: [entry('a', 'movie'), entry('b', 'album')], meta: null };
    const filtered: ApiResult<LibraryEntry[]> = { data: [entry('a', 'movie'), entry('c', 'track')], meta: null };

    expect(kindsOfEntries([everything, filtered, undefined], ['a', 'c', 'a', 'z'])).toEqual(['movie', 'track']);
  });

  it('takes removed titles off their kinds', () => {
    const before = counts({ movie: 120, show: 3, album: 1, track: 0 });

    expect(withoutKinds(before, ['movie', 'movie', 'album']).data).toEqual({ movie: 118, show: 3, album: 0, track: 0 });
    expect(before.data.movie).toBe(120);
  });

  it('never goes below zero and leaves the counts alone when nothing was found', () => {
    const before = counts({ movie: 0, show: 0, album: 0, track: 1 });

    expect(withoutKinds(before, ['movie']).data.movie).toBe(0);
    expect(withoutKinds(before, [])).toBe(before);
  });
});
