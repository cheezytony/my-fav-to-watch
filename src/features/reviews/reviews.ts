import type { ItemReviews, LibraryEntry, PublicUser } from '@/types';

/** Where a friend stands on a title for the ask sheet. */
export type FriendAskState = 'reviewed' | 'asked' | 'open';

export type FriendAskRow = { friend: PublicUser; state: FriendAskState };

/** The first word of someone's name, or their handle when the name is blank. */
export const firstName = (user: Pick<PublicUser, 'name' | 'handle'>): string => user.name.trim().split(/\s+/)[0] || `@${user.handle}`;

/** Whether a library entry counts as a review: it has a rating or a note. */
export const isReviewEntry = (entry: Pick<LibraryEntry, 'rating' | 'note'>): boolean => entry.rating > 0 || entry.note.trim().length > 0;

/**
 * Each friend with where they stand on the title: their review is in, they were asked already, or
 * they can be asked. Friends who can be asked come first; each group stays A to Z as the API sent it.
 */
export const friendAskRows = (friends: PublicUser[], reviews: ItemReviews | undefined): FriendAskRow[] => {
  const reviewed = new Set(reviews?.friends.map((review) => review.user.id) ?? []);
  const asked = new Set(reviews?.pending.map((request) => request.user.id) ?? []);
  const order: Record<FriendAskState, number> = { open: 0, asked: 1, reviewed: 2 };

  return friends
    .map((friend) => ({
      friend,
      state: (reviewed.has(friend.id) ? 'reviewed' : asked.has(friend.id) ? 'asked' : 'open') as FriendAskState,
    }))
    .sort((a, b) => order[a.state] - order[b.state]);
};

/** The send button's words for the ask sheet. */
export const askButtonLabel = (count: number): string =>
  count === 0 ? 'Pick friends to ask' : count === 1 ? 'Ask 1 friend' : `Ask ${count} friends`;

/** One line under the reviews heading, or undefined when the chips and cards say enough. */
export const reviewsHint = (reviews: ItemReviews, friendCount: number): string | undefined => {
  if (friendCount === 0 && reviews.friends.length === 0 && reviews.pending.length === 0) {
    return 'Share a playlist or group with friends to ask them what they thought.';
  }

  if (reviews.friends.length === 0 && reviews.pending.length === 0) {
    return 'None of your friends has reviewed this yet. Ask them what they thought.';
  }

  return undefined;
};

/** The words above a review: who wrote it, and whether it was asked for. */
export const reviewByline = (reviews: Pick<ItemReviews, 'mine'>, review: ItemReviews['friends'][number]): string =>
  reviews.mine?.entryId === review.entryId ? 'You' : review.requested ? `${review.user.name} · you asked` : review.user.name;
