import type { MediaItem } from '@/types';

/**
 * Titles the app has already shown this visit, by id. A picker uses it to keep a picked title on
 * screen after the search changes, and a screen that opens a picker with a title already chosen
 * puts that title here first.
 */
const items = new Map<string, MediaItem>();

/** Enough for a long session of searching, without growing for ever. */
const LIMIT = 500;

export const rememberItems = (next: MediaItem[]): void => {
  next.forEach((item) => {
    items.delete(item.id);
    items.set(item.id, item);
  });

  while (items.size > LIMIT) {
    const oldest = items.keys().next().value;

    if (oldest === undefined) {
      break;
    }

    items.delete(oldest);
  }
};

export const recallItems = (ids: string[]): MediaItem[] =>
  ids.map((id) => items.get(id)).filter((item): item is MediaItem => item !== undefined);

export const forgetItemsForTests = (): void => {
  items.clear();
};
