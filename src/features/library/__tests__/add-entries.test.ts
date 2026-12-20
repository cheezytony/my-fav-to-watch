import {
  ADD_CHUNK_SIZE,
  addButtonLabel,
  addOutcomeMessages,
  addProgressLabel,
  chunk,
  failedChunk,
  fromBatchResult,
  mergeOutcomes,
} from '@/features/library/add-entries';
import { ADD_ENTRIES_SCHEMA } from '@/features/library/schemas';
import type { ApiError, LibraryEntry } from '@/types';

const entry = (id: string, title = `Title ${id}`): LibraryEntry => ({
  id: `entry-${id}`,
  userId: 'user-1',
  item: { id, kind: 'movie', title, creator: 'Someone', year: 2020, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' },
  status: 'finished',
  rating: 0,
  note: '',
  isPublic: true,
  addedAt: '2026-12-20T00:00:00.000Z',
});

const unknown: ApiError = { code: 'UNKNOWN_TITLE', message: 'That title wasn’t found.' };

describe('chunk', () => {
  it('splits a long pick into runs of the given size, in order', () => {
    const ids = Array.from({ length: 100 }, (_, i) => `t${i}`);
    const chunks = chunk(ids, ADD_CHUNK_SIZE);

    expect(chunks.map((run) => run.length)).toEqual([25, 25, 25, 25]);
    expect(chunks.flat()).toEqual(ids);
    expect(chunk(['a', 'b', 'c'], 2)).toEqual([['a', 'b'], ['c']]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe('merging chunk results', () => {
  it('keeps what went in, what was already there and what failed, across chunks', () => {
    const first = fromBatchResult({
      added: [entry('a')],
      alreadyIds: ['b'],
      failed: [{ itemId: 'c', code: 'UNKNOWN_TITLE', message: 'That title was not found.' }],
    });
    const second = failedChunk(['d', 'e'], { code: 'NETWORK', message: 'No connection.' });
    const outcome = mergeOutcomes([first, second]);

    expect(outcome.added.map((added) => added.item.id)).toEqual(['a']);
    expect(outcome.alreadyIds).toEqual(['b']);
    expect(outcome.failed.map((failure) => [failure.itemId, failure.error.code])).toEqual([
      ['c', 'UNKNOWN_TITLE'],
      ['d', 'NETWORK'],
      ['e', 'NETWORK'],
    ]);
  });
});

describe('addProgressLabel', () => {
  it('counts titles while a big add runs and says nothing for a small one', () => {
    expect(addProgressLabel(null)).toBeUndefined();
    expect(addProgressLabel({ done: 0, total: 12 })).toBeUndefined();
    expect(addProgressLabel({ done: 50, total: 100 })).toBe('Adding 50 of 100 titles…');
  });
});

describe('addOutcomeMessages', () => {
  const titleOf = (id: string): string => `Title ${id}`;

  it('names a single added title', () => {
    expect(addOutcomeMessages({ added: [entry('a', 'Inception')], alreadyIds: [], failed: [] }, titleOf)).toEqual({
      success: 'Added Inception. Pick more, or close when you’re done.',
    });
  });

  it('counts several added titles and the ones already there', () => {
    const outcome = { added: [entry('a'), entry('b'), entry('c')], alreadyIds: ['d'], failed: [] };

    expect(addOutcomeMessages(outcome, titleOf).success).toBe('Added 3 titles. 1 title was already in your library. Pick more, or close when you’re done.');
  });

  it('says when every pick was already in the library', () => {
    expect(addOutcomeMessages({ added: [], alreadyIds: ['a', 'b'], failed: [] }, titleOf)).toEqual({ success: '2 titles were already in your library.' });
  });

  it('shows what failed beside what went in', () => {
    const messages = addOutcomeMessages({ added: [entry('a')], alreadyIds: [], failed: [{ itemId: 'b', error: unknown }] }, titleOf);

    expect(messages.success).toBe('Added Title a. Pick more, or close when you’re done.');
    expect(messages.error).toBe('Couldn’t add Title b: That title wasn’t found. It’s still picked, so you can try again.');
  });
});

describe('add to library form', () => {
  it('labels the button with the count once more than one title is picked', () => {
    expect(addButtonLabel(0)).toBe('Add to library');
    expect(addButtonLabel(1)).toBe('Add to library');
    expect(addButtonLabel(4)).toBe('Add 4 to library');
  });

  it('needs at least one pick and takes up to 100', async () => {
    const base = { status: 'finished', rating: 0, note: '', isPublic: true };

    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: [] })).rejects.toThrow('Pick at least one title');
    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: ['a', 'b', 'c'] })).resolves.toBeTruthy();
    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: Array.from({ length: 100 }, (_, i) => `t${i}`) })).resolves.toBeTruthy();
    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: Array.from({ length: 101 }, (_, i) => `t${i}`) })).rejects.toThrow('up to 100');
  });
});
