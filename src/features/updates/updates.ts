import type { UndoLabel } from '@/features/undo/undo-notes';
import type { SubscriptionTargetType, UpdateStory } from '@/types';

/** "just now", "5 min ago", "3 h ago", "2 d ago". */
export const timeAgo = (iso: string, now = Date.now()): string => {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));

  if (minutes < 1) {
    return 'just now';
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.round(minutes / 60);

  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
};

/** How a subscription reads: "Friday Movies", or "Ada's library". */
export const targetName = (type: SubscriptionTargetType, name: string): string => (type === 'library' ? `${name}’s library` : name);

/** What the subscribe button says to a screen reader. */
export const subscribeButtonLabel = (type: SubscriptionTargetType, subscribed: boolean): string => {
  const what = { playlist: 'this playlist', group: 'this group', library: 'this library' }[type];

  return subscribed ? `Unsubscribe from ${what}` : `Subscribe to updates from ${what}`;
};

/** The Undo pop-up after subscribing or unsubscribing. */
export const subscriptionLabel = (type: SubscriptionTargetType, subscribed: boolean, name: string): UndoLabel => ({
  done: subscribed ? 'Subscribed to updates' : 'Unsubscribed',
  failed: subscribed ? 'Couldn’t subscribe' : 'Couldn’t unsubscribe',
  body: targetName(type, name),
});

/** How many of a story’s titles are left over past the covers it shows. A story with no titles, like a join, has none. */
export const moreTitles = (story: Pick<UpdateStory, 'items' | 'count'>): number =>
  story.items.length === 0 ? 0 : Math.max(0, story.count - story.items.length);
