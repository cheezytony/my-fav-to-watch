import { genreMatches } from './catalog-filters.js';
import type { CatalogItem } from './catalog-item.js';

/** How a page of suggestions is shared out: mostly films, then music, then shows. */
export const SUGGESTION_SHARES = { movie: 0.4, album: 0.35, show: 0.25 } as const;

/** Music searched for when the person picked no music genre. */
export const DEFAULT_MUSIC_TERMS = ['Pop'];

/** Puts titles in any of the wanted genres first, keeping the source's order within each group. */
export const preferGenres = (items: CatalogItem[], genres: string[]): CatalogItem[] => {
  if (!genres.length) {
    return items;
  }

  const matches = (item: CatalogItem): boolean => genres.some((genre) => genreMatches(item.genres, genre));

  return [...items.filter(matches), ...items.filter((item) => !matches(item))];
};

/** Takes one from each list in turn, so the grid mixes films, music and shows. */
export const interleave = (lists: CatalogItem[][]): CatalogItem[] => {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const mixed: CatalogItem[] = [];

  for (let index = 0; index < longest; index += 1) {
    lists.forEach((list) => {
      if (list[index]) {
        mixed.push(list[index]);
      }
    });
  }

  return mixed;
};
