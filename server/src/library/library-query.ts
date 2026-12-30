import type { CatalogCategory } from '../catalog/catalog-item.js';
import type { YearSpan } from '../catalog/catalog-filters.js';
import type { EntryStatus } from './library-entry.entity.js';

export const LIBRARY_SORTS = ['added', 'rating', 'title', 'year'] as const;

export type LibrarySort = (typeof LIBRARY_SORTS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;

export type SortOrder = (typeof SORT_ORDERS)[number];

/** The order each sort uses when none is asked for: newest and best first, names A to Z. */
export const DEFAULT_ORDER: Record<LibrarySort, SortOrder> = {
  added: 'desc',
  rating: 'desc',
  title: 'asc',
  year: 'desc',
};

/**
 * Narrowing a library. Each list may hold several values: an entry passes when it matches any value
 * of each list that is set, and every list that is set. Ratings run 0 to 5, where 0 is not rated.
 */
export type LibraryFilters = {
  /** Kinds and anime. Anime overlaps movie and show: an anime film passes "movie" and "anime" alike. */
  kinds?: CatalogCategory[];
  statuses?: EntryStatus[];
  ratings?: number[];
  years?: YearSpan[];
  genres?: string[];
  countries?: string[];
};

export type LibraryListQuery = {
  filters: LibraryFilters;
  /** Words that must each be found in the title, its people, its album or the note. Empty finds everything. */
  q: string;
  sort: LibrarySort;
  order: SortOrder;
};

/** Values a library could be filtered by, from every entry in it whatever the filters. */
export type LibraryFacets = {
  genres: string[];
  countries: string[];
};
