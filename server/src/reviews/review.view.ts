import type { EntryStatus } from '../library/library-entry.entity.js';
import type { PublicUserView } from '../users/user.view.js';

/** Someone's review of a title: the rating and note on their library entry for it. */
export type ReviewView = {
  /** The library entry the review lives on. */
  entryId: string;
  user: PublicUserView;
  /** 0 to 5; 0 means not rated. */
  rating: number;
  note: string;
  status: EntryStatus;
  /** False when only its writer can see it. */
  isPublic: boolean;
  /** When the entry last changed. */
  reviewedAt: string;
  /** True when the viewer asked this person for it. */
  requested: boolean;
};

/** A review request, from the side of whoever is looking: the other person and when it was asked. */
export type ReviewRequestView = {
  id: string;
  user: PublicUserView;
  requestedAt: string;
};

/** Everything about one title's reviews that the viewer may see. */
export type ItemReviewsView = {
  itemId: string;
  /** The viewer's own library entry for the title, reviewed or not, so the app can open it. */
  myEntryId: string | null;
  /** The viewer's own review, whoever can see it. */
  mine: ReviewView | null;
  /** Friends' reviews the viewer can see, newest first. */
  friends: ReviewView[];
  /** People the viewer asked whose review the viewer can't see yet, oldest ask first. */
  pending: ReviewRequestView[];
  /** People who asked for the viewer's review and can't see it yet, oldest ask first. */
  askedOfMe: ReviewRequestView[];
};
