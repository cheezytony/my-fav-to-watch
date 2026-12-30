import { askButtonLabel, firstName, friendAskRows, isReviewEntry, reviewByline, reviewsHint } from '@/features/reviews/reviews';
import type { ItemReviews, PublicUser, Review } from '@/types';

const person = (id: string, name = `${id} Test`): PublicUser => ({ id, handle: id, name, bio: '', avatarPalette: ['#000', '#fff'], favoriteGenres: [] });

const review = (user: PublicUser, extra: Partial<Review> = {}): Review => ({
  entryId: `entry-${user.id}`,
  user,
  rating: 4,
  note: '',
  status: 'finished',
  isPublic: true,
  reviewedAt: '2026-12-30T10:00:00.000Z',
  requested: false,
  ...extra,
});

const view = (extra: Partial<ItemReviews> = {}): ItemReviews => ({
  itemId: 'tmm_1',
  myEntryId: null,
  mine: null,
  friends: [],
  pending: [],
  askedOfMe: [],
  ...extra,
});

describe('friend reviews', () => {
  it('counts a rating or a note as a review, not a bare entry', () => {
    expect(isReviewEntry({ rating: 3, note: '' })).toBe(true);
    expect(isReviewEntry({ rating: 0, note: ' Loved it ' })).toBe(true);
    expect(isReviewEntry({ rating: 0, note: '   ' })).toBe(false);
  });

  it('uses the first name, or the handle for a blank name', () => {
    expect(firstName(person('ada', 'Ada Lovelace'))).toBe('Ada');
    expect(firstName(person('ben', '  '))).toBe('@ben');
  });

  it('puts friends who can be asked first, then those asked, then those who reviewed', () => {
    const [ada, ben, cy] = [person('ada'), person('ben'), person('cy')];
    const rows = friendAskRows([ada, ben, cy], view({ friends: [review(ada)], pending: [{ id: 'r1', user: ben, requestedAt: '' }] }));

    expect(rows.map((row) => [row.friend.id, row.state])).toEqual([
      ['cy', 'open'],
      ['ben', 'asked'],
      ['ada', 'reviewed'],
    ]);
    expect(friendAskRows([ada], undefined)).toEqual([{ friend: ada, state: 'open' }]);
  });

  it('words the ask button by how many are picked', () => {
    expect(askButtonLabel(0)).toBe('Pick friends to ask');
    expect(askButtonLabel(1)).toBe('Ask 1 friend');
    expect(askButtonLabel(3)).toBe('Ask 3 friends');
  });

  it('explains an empty section, and stays quiet once there is something to show', () => {
    expect(reviewsHint(view(), 0)).toMatch(/Share a playlist or group/);
    expect(reviewsHint(view(), 2)).toMatch(/None of your friends/);
    expect(reviewsHint(view({ friends: [review(person('ada'))] }), 2)).toBeUndefined();
  });

  it('labels your own review and the ones you asked for', () => {
    const ada = person('ada', 'Ada L');
    const mine = review(person('me'));

    expect(reviewByline(view({ mine }), mine)).toBe('You');
    expect(reviewByline(view(), review(ada, { requested: true }))).toBe('Ada L · you asked');
    expect(reviewByline(view(), review(ada))).toBe('Ada L');
  });
});
