import type { MediaItem } from '@/types';
import { MAX_PICKS } from './picks';

/** Titles picked on a page, in the order picked. */
export type Picks = readonly MediaItem[];

/** Picks the title, or lets it go if it was picked. Nothing changes once `max` are picked. */
export const togglePick = (picks: Picks, item: MediaItem, max = MAX_PICKS): MediaItem[] => {
  if (picks.some((picked) => picked.id === item.id)) {
    return picks.filter((picked) => picked.id !== item.id);
  }

  return picks.length >= max ? [...picks] : [...picks, item];
};

/** Picks every title not picked yet, in list order, until `max` are picked. */
export const pickEvery = (picks: Picks, items: readonly MediaItem[], max = MAX_PICKS): MediaItem[] => {
  const held = new Set(picks.map((picked) => picked.id));
  const next = [...picks];

  for (const item of items) {
    if (next.length >= max) {
      break;
    }

    if (!held.has(item.id)) {
      held.add(item.id);
      next.push(item);
    }
  }

  return next;
};

/** Lets every one of these titles go. */
export const unpickEvery = (picks: Picks, items: readonly MediaItem[]): MediaItem[] => {
  const gone = new Set(items.map((item) => item.id));

  return picks.filter((picked) => !gone.has(picked.id));
};

/** Whether every title in the list is picked, so its button can offer to let them all go. */
export const allPicked = (picks: Picks, items: readonly MediaItem[]): boolean => {
  const held = new Set(picks.map((picked) => picked.id));

  return items.length > 0 && items.every((item) => held.has(item.id));
};
