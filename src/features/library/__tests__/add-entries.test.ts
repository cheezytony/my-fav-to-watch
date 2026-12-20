import { addButtonLabel, addOutcomeMessages, settleInBatches, sortAddResults } from '@/features/library/add-entries';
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

const already: ApiError = { code: 'ALREADY_IN_LIBRARY', message: 'That one is already in your library.' };
const unknown: ApiError = { code: 'UNKNOWN_TITLE', message: 'That title wasn’t found.' };

describe('settleInBatches', () => {
  it('runs no more than the limit at once and keeps results in order', async () => {
    let running = 0;
    let peak = 0;

    const results = await settleInBatches([1, 2, 3, 4, 5], 2, async (n) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;

      if (n === 3) {
        throw new Error('three');
      }

      return n * 10;
    });

    expect(peak).toBe(2);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled', 'rejected', 'fulfilled', 'fulfilled']);
    expect(results[4]).toEqual({ status: 'fulfilled', value: 50 });
  });
});

describe('sortAddResults', () => {
  it('splits added, already in the library and failed picks', () => {
    const outcome = sortAddResults(
      ['a', 'b', 'c', 'd'],
      [
        { status: 'fulfilled', value: entry('a') },
        { status: 'rejected', reason: already },
        { status: 'rejected', reason: unknown },
        { status: 'rejected', reason: new Error('network') },
      ],
    );

    expect(outcome.added.map((added) => added.item.id)).toEqual(['a']);
    expect(outcome.alreadyIds).toEqual(['b']);
    expect(outcome.failed.map((failure) => [failure.itemId, failure.error.code])).toEqual([
      ['c', 'UNKNOWN_TITLE'],
      ['d', 'UNKNOWN'],
    ]);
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

  it('needs at least one pick and takes up to 20', async () => {
    const base = { status: 'finished', rating: 0, note: '', isPublic: true };

    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: [] })).rejects.toThrow('Pick at least one title');
    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: ['a', 'b', 'c'] })).resolves.toBeTruthy();
    await expect(ADD_ENTRIES_SCHEMA.validate({ ...base, itemIds: Array.from({ length: 21 }, (_, i) => `t${i}`) })).rejects.toThrow('up to 20');
  });
});
