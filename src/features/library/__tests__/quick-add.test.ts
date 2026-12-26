import type { LibraryEntry, MediaItem } from '@/types';
import { quickAddManyMessages, quickAddResult } from '../quick-add';

const item: MediaItem = {
  id: 'mbr_1',
  kind: 'album',
  title: 'Made In Lagos',
  creator: 'Wizkid',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
};

const entry: LibraryEntry = { id: 'e1', userId: 'u1', item, status: 'unwatched', rating: 0, note: '', isPublic: true, addedAt: '2026-12-23T00:00:00Z' };

describe('quickAddResult', () => {
  it('gives the new entry when the title went in', () => {
    expect(quickAddResult({ added: [entry], alreadyIds: [], failed: [] }, 'mbr_1')).toEqual({ kind: 'added', entry });
  });

  it('says when the library already had it', () => {
    expect(quickAddResult({ added: [], alreadyIds: ['mbr_1'], failed: [] }, 'mbr_1')).toEqual({ kind: 'already' });
  });

  it('passes on why it failed, or a plain message when there is none', () => {
    const failed = { added: [], alreadyIds: [], failed: [{ itemId: 'mbr_1', error: { code: 'NOT_FOUND', message: 'We couldn’t find that title.' } }] };

    expect(quickAddResult(failed, 'mbr_1')).toEqual({ kind: 'failed', message: 'We couldn’t find that title.' });
    expect(quickAddResult({ added: [], alreadyIds: [], failed: [] }, 'mbr_1')).toEqual({ kind: 'failed', message: 'We couldn’t add this. Try again.' });
  });
});

describe('quickAddManyMessages', () => {
  const second: LibraryEntry = { ...entry, id: 'e2', item: { ...item, id: 'mbr_2', title: 'Sounds From the Other Side' } };

  it('names one title, or counts several, with how they went in', () => {
    expect(quickAddManyMessages({ added: [entry], alreadyIds: [], failed: [] }, 'unheard')).toEqual({ success: 'Added Made In Lagos to your library as unheard.' });
    expect(quickAddManyMessages({ added: [entry, second], alreadyIds: ['mbr_3'], failed: [] }, 'unheard')).toEqual({
      success: 'Added 2 titles to your library as unheard. 1 title was already in it.',
    });
  });

  it('says when every one was already in the library', () => {
    expect(quickAddManyMessages({ added: [], alreadyIds: ['mbr_1', 'mbr_2'], failed: [] }, '')).toEqual({ success: '2 titles were already in it.' });
  });

  it('says what failed, and that Add tries again', () => {
    const error = { code: 'NOT_FOUND', message: 'We couldn’t find that title.' };

    expect(quickAddManyMessages({ added: [entry], alreadyIds: [], failed: [{ itemId: 'mbr_2', error }] }, 'unheard')).toEqual({
      success: 'Added Made In Lagos to your library as unheard.',
      error: 'Couldn’t add one title: We couldn’t find that title. Tap Add to try again.',
    });
    expect(
      quickAddManyMessages({ added: [], alreadyIds: [], failed: [{ itemId: 'mbr_1', error }, { itemId: 'mbr_2', error }] }, 'unheard'),
    ).toEqual({ error: 'Couldn’t add 2 titles. Tap Add to try again.' });
  });
});
