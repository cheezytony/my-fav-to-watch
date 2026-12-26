import { removeEntryConfirm, withoutListEntries, withoutListEntry } from '@/features/library/remove-entry';
import type { ApiResult } from '@/hooks/use-api-request';
import type { LibraryEntry } from '@/types';

const entry = (id: string): LibraryEntry => ({
  id,
  userId: 'user-1',
  item: { id: `tmm_${id}`, kind: 'movie', title: `Title ${id}`, creator: 'Someone', year: 2020, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' },
  status: 'finished',
  rating: 0,
  note: '',
  isPublic: true,
  addedAt: '2026-12-20T00:00:00.000Z',
});

describe('removing a library entry', () => {
  it('asks with a danger confirm that names the title', () => {
    expect(removeEntryConfirm('Inception')).toEqual(
      expect.objectContaining({ title: 'Remove Inception?', confirmLabel: 'Remove it', cancelLabel: 'Keep it', tone: 'danger' }),
    );
  });

  it('drops the entry from a cached list and keeps the rest in order', () => {
    const list: ApiResult<LibraryEntry[]> = { data: [entry('a'), entry('b'), entry('c')], meta: null };

    expect(withoutListEntry(list, 'b').data.map((each) => each.id)).toEqual(['a', 'c']);
  });

  it('gives back a list without that entry unchanged', () => {
    const list: ApiResult<LibraryEntry[]> = { data: [entry('a')], meta: null };

    expect(withoutListEntry(list, 'z')).toBe(list);
  });

  it('takes several entries out at once and leaves lists without them alone', () => {
    const list: ApiResult<LibraryEntry[]> = { data: [entry('a'), entry('b'), entry('c')], meta: null };

    expect(withoutListEntries(list, ['a', 'c', 'z']).data.map((each) => each.id)).toEqual(['b']);
    expect(withoutListEntries(list, ['z'])).toBe(list);
  });
});
