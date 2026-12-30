import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useSheets } from '@/context/sheet-context';
import { useAddEntries } from '@/hooks/api/use-library';
import { useDropReviewRequest, useFriends, useItemReviews } from '@/hooks/api/use-reviews';
import type { ItemReviews as ItemReviewsData, MediaItem, PublicUser } from '@/types';
import { ItemReviews } from '../item-reviews';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/api/item-memory', () => ({ rememberItems: jest.fn() }));
jest.mock('@/context/sheet-context', () => ({ useSheets: jest.fn() }));
jest.mock('@/hooks/api/use-library', () => ({ useAddEntries: jest.fn() }));
jest.mock('@/hooks/api/use-reviews', () => ({ useItemReviews: jest.fn(), useFriends: jest.fn(), useDropReviewRequest: jest.fn() }));

const item: MediaItem = { id: 'tmm_1', kind: 'movie', title: 'Heat', creator: 'Michael Mann', year: 1995, genres: [], palette: ['#000000', '#FFFFFF'], motif: 0, detail: '' };

const person = (id: string, name: string): PublicUser => ({ id, handle: id, name, bio: '', avatarPalette: ['#000000', '#FFFFFF'], favoriteGenres: [] });

const [ada, ben, cy] = [person('ada', 'Ada Lovelace'), person('ben', 'Ben Okri'), person('cy', 'Cy Twombly')];

const data: ItemReviewsData = {
  itemId: 'tmm_1',
  myEntryId: 'mine-1',
  mine: { entryId: 'mine-1', user: person('me', 'Me Myself'), rating: 3, note: 'Long but good', status: 'finished', isPublic: false, reviewedAt: '2026-12-30T10:00:00Z', requested: false },
  friends: [{ entryId: 'ada-1', user: ada, rating: 5, note: 'The diner scene', status: 'finished', isPublic: true, reviewedAt: '2026-12-30T11:00:00Z', requested: true }],
  pending: [{ id: 'req-ben', user: ben, requestedAt: '2026-12-30T09:00:00Z' }],
  askedOfMe: [{ id: 'req-cy', user: cy, requestedAt: '2026-12-30T08:00:00Z' }],
};

const setup = (reviews: ItemReviewsData | undefined, friends: PublicUser[] = [ada, ben, cy]) => {
  const drop = jest.fn();
  const confirm = jest.fn().mockResolvedValue(true);

  jest.mocked(useItemReviews).mockReturnValue({ data: reviews ? { data: reviews, meta: null } : undefined, isLoading: false, isError: false } as never);
  jest.mocked(useFriends).mockReturnValue({ data: { data: friends, meta: null } } as never);
  jest.mocked(useDropReviewRequest).mockReturnValue({ mutate: drop } as never);
  jest.mocked(useAddEntries).mockReturnValue({ mutate: jest.fn(), isPending: false } as never);
  jest.mocked(useSheets).mockReturnValue({ confirm } as never);

  return { drop, confirm };
};

describe('ItemReviews', () => {
  beforeEach(() => jest.mocked(router.push).mockClear());

  it('shows who reviewed, who is awaited and who asked, then the reviews with yours first', async () => {
    setup(data);

    await render(<ItemReviews item={item} />);

    expect(screen.getByText('Friends who reviewed')).toBeTruthy();
    expect(screen.getByText('Ada · 5★')).toBeTruthy();
    expect(screen.getByText('Ben')).toBeTruthy();
    expect(screen.getByText('Cy · reply')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('Ada Lovelace · you asked')).toBeTruthy();
    expect(screen.getByText('The diner scene')).toBeTruthy();
    expect(screen.getByText(/Only you can see this/)).toBeTruthy();
    expect(screen.getByText('Edit your review')).toBeTruthy();
  });

  it('takes back an ask once confirmed', async () => {
    const { drop, confirm } = setup(data);

    await render(<ItemReviews item={item} />);
    await fireEvent.press(screen.getByText('Ben'));

    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Stop waiting on Ben?' }));
    expect(drop).toHaveBeenCalledWith({ id: 'req-ben', itemId: 'tmm_1' });
  });

  it('opens the library sheet to answer an ask', async () => {
    setup(data);

    await render(<ItemReviews item={item} />);
    await fireEvent.press(screen.getByText('Cy · reply'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/sheets/entry/[id]', params: { id: 'mine-1' } });
  });

  it('opens the ask sheet for this title', async () => {
    setup(data);

    await render(<ItemReviews item={item} />);
    await fireEvent.press(screen.getByText('Ask friends'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/sheets/ask-reviews/[itemId]', params: { itemId: 'tmm_1' } });
  });

  it('leaves out your own card and the write button inside the library sheet', async () => {
    setup(data);

    await render(<ItemReviews item={item} inEntrySheet />);

    expect(screen.queryByText('You')).toBeNull();
    expect(screen.queryByText('Edit your review')).toBeNull();
    expect(screen.getByText('Cy')).toBeTruthy();
  });

  it('explains how to get friends when there are none', async () => {
    setup({ ...data, mine: null, myEntryId: null, friends: [], pending: [], askedOfMe: [] }, []);

    await render(<ItemReviews item={item} />);

    expect(screen.getByText(/Share a playlist or group with friends/)).toBeTruthy();
    expect(screen.getByText('Write a review')).toBeTruthy();
  });
});
