import {
  countTitles,
  everySelected,
  itemMatches,
  libraryAddNotice,
  markedNotice,
  markLabels,
  playlistMatches,
  removeEntriesConfirm,
  removeItemsConfirm,
  selectEvery,
  toggleSelected,
  unselectEvery,
} from '../selection';
import type { LibraryEntry, MediaItem, MediaKind, PublicUser } from '@/types';

const item = (id: string, title: string, extra: Partial<MediaItem> = {}): MediaItem => ({
  id,
  kind: 'movie',
  title,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
  ...extra,
});

const entry = (id: string, title: string, kind: MediaKind = 'movie'): Pick<LibraryEntry, 'item'> & { id: string } => ({
  id,
  item: item(`i_${id}`, title, { kind }),
});

const key = (row: { id: string }): string => row.id;

describe('picking rows', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  const c = { id: 'c' };

  it('picks a row, lets it go, and takes no more once full', () => {
    expect(toggleSelected([], a, key, 2)).toEqual([a]);
    expect(toggleSelected([a], a, key, 2)).toEqual([]);
    expect(toggleSelected([a, b], c, key, 2)).toEqual([a, b]);
    expect(toggleSelected([a, b], b, key, 2)).toEqual([a]);
  });

  it('picks every row not picked yet up to the limit, and lets them all go', () => {
    expect(selectEvery([b], [a, b, c], key, 10)).toEqual([b, a, c]);
    expect(selectEvery([], [a, b, c], key, 2)).toEqual([a, b]);
    expect(unselectEvery([a, b, c], [a, c], key)).toEqual([b]);
    expect(everySelected([a, b], [a, b], key)).toBe(true);
    expect(everySelected([a], [a, b], key)).toBe(false);
    expect(everySelected([a], [], key)).toBe(false);
  });
});

describe('searching titles and playlists', () => {
  const owner = { id: 'u1', name: 'Tobi Ade', handle: 'tobi' } as PublicUser;
  const track = item('t1', 'Essence', { kind: 'track', creator: 'Wizkid', album: 'Made in Lagos' });
  const film = item('m1', 'Amélie', { cast: ['Audrey Tautou'] });

  it('finds a title by its name, people or album, every word, accents folded', () => {
    expect(itemMatches(track, 'lagos')).toBe(true);
    expect(itemMatches(track, 'wizkid essence')).toBe(true);
    expect(itemMatches(track, 'wizkid amelie')).toBe(false);
    expect(itemMatches(film, 'amelie tautou')).toBe(true);
    expect(itemMatches(film, '')).toBe(true);
  });

  it('finds a playlist by its name, description, owner or a title in it', () => {
    const playlist = { title: 'Road trip', description: 'For the long drive', owner, items: [track] };

    expect(playlistMatches(playlist, 'road')).toBe(true);
    expect(playlistMatches(playlist, 'drive')).toBe(true);
    expect(playlistMatches(playlist, 'tobi')).toBe(true);
    expect(playlistMatches(playlist, 'essence')).toBe(true);
    expect(playlistMatches(playlist, 'amelie')).toBe(false);
  });
});

describe('bulk action wording', () => {
  it('words the status buttons for what is picked', () => {
    expect(markLabels(['movie', 'show'])).toEqual({ done: 'Mark watched', notYet: 'Mark unwatched' });
    expect(markLabels(['album', 'track'])).toEqual({ done: 'Mark heard', notYet: 'Mark unheard' });
    expect(markLabels(['movie', 'track'])).toEqual({ done: 'Mark finished', notYet: 'Mark not yet' });
    expect(markLabels([])).toEqual({ done: 'Mark watched', notYet: 'Mark unwatched' });
  });

  it('says what was marked', () => {
    expect(markedNotice([entry('1', 'Dune')], 'done')).toBe('Dune marked watched');
    expect(markedNotice([entry('1', 'A', 'album'), entry('2', 'B', 'track')], 'notYet')).toBe('2 titles marked unheard');
    expect(countTitles(3)).toBe('3 titles');
  });

  it('asks before removing, naming one title or counting several', () => {
    expect(removeEntriesConfirm([entry('1', 'Dune')])).toEqual(
      expect.objectContaining({ title: 'Remove Dune?', confirmLabel: 'Remove it', cancelLabel: 'Keep it', tone: 'danger' }),
    );
    expect(removeEntriesConfirm([entry('1', 'Dune'), entry('2', 'Heat')])).toEqual(
      expect.objectContaining({ title: 'Remove 2 titles?', confirmLabel: 'Remove 2', cancelLabel: 'Keep them' }),
    );
    expect(removeItemsConfirm([item('a', 'Dune'), item('b', 'Heat')], 'Faves', 3).message).toContain('for everyone in it');
    expect(removeItemsConfirm([item('a', 'Dune')], 'Faves', 1).message).toBe('It leaves “Faves”. The titles below move up to close the gaps.');
  });

  it('says what a picked add to the library did', () => {
    const added = [{ ...entry('1', 'Dune'), userId: 'u', status: 'unwatched', rating: 0, note: '', isPublic: true, addedAt: '' }] as LibraryEntry[];

    expect(libraryAddNotice({ added, alreadyIds: [], failed: [] })).toEqual({
      title: 'Added to your library',
      body: 'Dune added as not watched or heard yet.',
      tone: 'success',
    });
    expect(libraryAddNotice({ added: [], alreadyIds: ['a', 'b'], failed: [] })).toEqual({
      title: 'Already in your library',
      body: '2 titles were already in your library.',
      tone: 'info',
    });
    expect(libraryAddNotice({ added: [], alreadyIds: [], failed: [{ itemId: 'x', error: { code: 'E', message: 'Offline.' } }] })).toEqual({
      title: 'Couldn’t add those',
      body: '1 title couldn’t be added: Offline.',
      tone: 'error',
    });
  });
});
