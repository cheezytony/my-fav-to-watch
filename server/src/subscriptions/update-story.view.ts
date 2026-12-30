import type { MediaItemView } from '../media/media-item.js';
import type { PublicUserView } from '../users/user.view.js';
import type { TargetType, UpdateKind } from './subscription-target.js';

/** The playlist, group or library a story or a subscription is about. */
export type UpdateTargetView = {
  type: TargetType;
  id: string;
  /** The playlist's or group's name, or for a library its owner's name. */
  name: string;
  /** For a library: its owner's handle. */
  handle?: string;
  /** The app route it opens. */
  link: string;
  palette: [string, string];
};

/** Several changes by one person, of one kind, to one place, close together. */
export type UpdateStoryView = {
  id: string;
  kind: UpdateKind;
  text: string;
  target: UpdateTargetView;
  actor: PublicUserView;
  /** Up to six of the titles, newest first, with the stars given for a rating. */
  items: { item: MediaItemView; rating: number | null }[];
  /** How many titles the story covers in all. */
  count: number;
  /** For a playlist started in a group. */
  subject?: { id: string; title: string; link: string };
  /** When the newest change in the story happened. */
  at: string;
  unread: boolean;
};

export type SubscriptionView = { target: UpdateTargetView; subscribedAt: string };

export type UpdatesMeta = { unread: number };
