import { statusLabel, watchedActionLabel } from '@/components/media/kind-meta';
import { toggledWatchStatus, withEntryStatus, withListEntriesStatus, withListEntryStatus } from '@/features/library/watched';
import type { ApiResult } from '@/hooks/use-api-request';
import type { LibraryEntry } from '@/types';

const entry = (id: string, status: LibraryEntry['status'] = 'finished'): LibraryEntry => ({
  id,
  userId: 'user-1',
  item: { id: `tmm_${id}`, kind: 'movie', title: `Title ${id}`, creator: 'Someone', year: 2020, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' },
  status,
  rating: 4,
  note: 'Loved it',
  isPublic: true,
  addedAt: '2026-12-20T00:00:00.000Z',
});

describe('watched status', () => {
  it('takes back the watched mark from any watched status and gives it back as finished', () => {
    expect(toggledWatchStatus('finished')).toBe('unwatched');
    expect(toggledWatchStatus('in-progress')).toBe('unwatched');
    expect(toggledWatchStatus('on-repeat')).toBe('unwatched');
    expect(toggledWatchStatus('unwatched')).toBe('finished');
  });

  it('labels films and shows as watched, and music as heard', () => {
    expect(statusLabel('unwatched', 'movie')).toBe('Unwatched');
    expect(statusLabel('unwatched', 'track')).toBe('Unheard');
    expect(watchedActionLabel('finished', 'show')).toBe('Haven\'t watched it, yet.');
    expect(watchedActionLabel('on-repeat', 'track')).toBe('Haven\'t heard it, yet.');
    expect(watchedActionLabel('unwatched', 'movie')).toBe('Watched it');
    expect(watchedActionLabel('unwatched', 'album')).toBe('Heard it');
  });

  it('changes only the status of the cached entry, keeping its rating and note', () => {
    const cached: ApiResult<LibraryEntry> = { data: entry('a'), meta: null };
    const next = withEntryStatus(cached, 'unwatched');

    expect(next.data).toEqual({ ...cached.data, status: 'unwatched' });
    expect(cached.data.status).toBe('finished');
  });

  it('changes the one entry in a cached list and leaves lists without it untouched', () => {
    const list: ApiResult<LibraryEntry[]> = { data: [entry('a'), entry('b')], meta: null };
    const next = withListEntryStatus(list, 'b', 'unwatched');

    expect(next.data.map((item) => item.status)).toEqual(['finished', 'unwatched']);
    expect(withListEntryStatus(list, 'missing', 'unwatched')).toBe(list);
  });

  it('changes several entries at once and leaves lists without them alone', () => {
    const list: ApiResult<LibraryEntry[]> = { data: [entry('a'), entry('b'), entry('c')], meta: null };

    expect(withListEntriesStatus(list, ['a', 'c'], 'unwatched').data.map((each) => each.status)).toEqual(['unwatched', 'finished', 'unwatched']);
    expect(withListEntriesStatus(list, ['z'], 'unwatched')).toBe(list);
  });
});
