import type { CatalogItem } from './catalog-item.js';
import { normalize } from './text.js';

/** What makes two results the same title to a reader: kind, title, creator and year, ignoring case and accents. */
const sameTitleKey = (item: CatalogItem): string =>
  [item.kind, normalize(item.title), normalize(item.creator), item.year].join('|');

/**
 * Drops repeats and keeps the first of each, so the best-ranked copy wins. A repeat is the same id, or the same
 * title by the same creator in the same year under another id, such as an album's clean and explicit editions.
 */
export const dedupeItems = (items: CatalogItem[]): CatalogItem[] => {
  const seen = new Set<string>();

  return items.filter((item) => {
    const keys = [`id:${item.id}`, `title:${sameTitleKey(item)}`];

    if (keys.some((key) => seen.has(key))) {
      return false;
    }

    keys.forEach((key) => seen.add(key));

    return true;
  });
};
