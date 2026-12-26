import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { PagePicks } from '@/hooks/use-page-picks';
import { type QuickAddManyState, useQuickAddMany } from '@/hooks/use-quick-add-many';
import type { LibraryEntry, MediaItem } from '@/types';
import { PickBar } from '../page-picks';

jest.mock('@/hooks/use-quick-add-many', () => ({ useQuickAddMany: jest.fn() }));
jest.mock('@/api/item-memory', () => ({ rememberItems: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../picked-strip', () => ({ PickedStrip: () => null }));

const item = (id: string, kind: MediaItem['kind'] = 'track'): MediaItem => ({
  id,
  kind,
  title: `Title ${id}`,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

const entry = (picked: MediaItem): LibraryEntry => ({ id: `e-${picked.id}`, userId: 'u1', item: picked, status: 'unwatched', rating: 0, note: '', isPublic: true, addedAt: '2026-12-26T00:00:00Z' });

const picksOf = (picked: MediaItem[]): PagePicks => ({
  selecting: true,
  setSelecting: jest.fn(),
  picked,
  isPicked: () => true,
  full: false,
  toggle: jest.fn(),
  toggleAll: jest.fn(),
  allPicked: () => true,
  remove: jest.fn(),
  clear: jest.fn(),
});

const withState = (state: QuickAddManyState, add = jest.fn()): jest.Mock => {
  jest.mocked(useQuickAddMany).mockReturnValue({ state, add });

  return add;
};

describe('PickBar', () => {
  it('adds the picks to the library on one tap, without opening the add sheet', async () => {
    const add = withState({ kind: 'idle' });

    await render(<PickBar picks={picksOf([item('a'), item('b')])} />);
    await fireEvent.press(screen.getByLabelText('Add 2 picked titles to your library'));

    expect(add).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shows how many went in, and as what', async () => {
    const picked = [item('a'), item('b'), item('c')];

    withState({ kind: 'done', outcome: { added: [entry(picked[0] as MediaItem), entry(picked[1] as MediaItem)], alreadyIds: ['c'], failed: [] } });
    await render(<PickBar picks={picksOf(picked)} />);

    expect(screen.getByText('Added 2 titles to your library as unheard. 1 title was already in it.')).toBeTruthy();
  });

  it('names both kinds when films and music went in together', async () => {
    const picked = [item('a'), item('m', 'movie')];

    withState({ kind: 'done', outcome: { added: picked.map(entry), alreadyIds: [], failed: [] } });
    await render(<PickBar picks={picksOf(picked)} />);

    expect(screen.getByText('Added 2 titles to your library as not watched or heard yet.')).toBeTruthy();
  });

  it('still opens the playlist picker for Add to playlist, since a playlist has to be chosen', async () => {
    withState({ kind: 'idle' });
    await render(<PickBar picks={picksOf([item('a'), item('b')])} />);
    await fireEvent.press(screen.getByText('Add 2 to playlist'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/sheets/pick-playlists/[itemId]', params: { itemId: 'a,b' } });
  });
});
