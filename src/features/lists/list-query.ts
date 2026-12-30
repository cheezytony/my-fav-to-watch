import { DECADES, MAX_FILTER_VALUES, sameSpan, spanParam, type YearSpan } from '@/api/catalog-filters';
import { inCategory } from '@/features/media/categories';
import type { EntryStatus, MediaCategory, MediaItem } from '@/types';

/**
 * rank is a playlist's own order and popular a person's credits from TMDB's popularity; the rest
 * work on libraries and playlists alike.
 */
export type ListSort = 'rank' | 'popular' | 'added' | 'rating' | 'title' | 'year';

export type SortOrder = 'asc' | 'desc';

/**
 * Narrowing a library or playlist. Each list may hold several values: a title passes when it matches
 * any value of each list that is set, and every list that is set. Ratings run 0 to 5, where 0 is not rated.
 * The library service applies the same rules.
 */
export type ListFilters = {
  /** Kinds and anime. An anime film passes Movies and Anime alike. */
  kinds?: MediaCategory[];
  statuses?: EntryStatus[];
  ratings?: number[];
  years?: YearSpan[];
  genres?: string[];
  /** ISO 3166-1 alpha-2 codes, such as NG or GB. */
  countries?: string[];
  /**
   * A list's own groups, such as a crew member's jobs or an artist's release types. Only lists whose
   * rows carry tags offer it; the library service never gets it.
   */
  tags?: string[];
};

export type ListQuery = { sort: ListSort; order: SortOrder; filters: ListFilters };

/** Genres, countries and tags a list could be filtered by. */
export type ListFacets = { genres: string[]; countries: string[]; tags?: string[] };

export const EMPTY_FACETS: ListFacets = { genres: [], countries: [] };

/** Newest and best first, names A to Z, and a playlist from #1 down. */
export const DEFAULT_ORDER: Record<ListSort, SortOrder> = {
  rank: 'asc',
  popular: 'desc',
  added: 'desc',
  rating: 'desc',
  title: 'asc',
  year: 'desc',
};

export const SORT_LABEL: Record<ListSort, string> = {
  rank: 'Rank',
  popular: 'Popularity',
  added: 'Date added',
  rating: 'Rating',
  title: 'Name',
  year: 'Year',
};

const ORDER_LABEL: Record<ListSort, Record<SortOrder, string>> = {
  rank: { asc: '#1 first', desc: 'Last first' },
  popular: { asc: 'Least popular first', desc: 'Most popular first' },
  added: { asc: 'Oldest first', desc: 'Newest first' },
  rating: { asc: 'Lowest first', desc: 'Highest first' },
  title: { asc: 'A to Z', desc: 'Z to A' },
  year: { asc: 'Oldest first', desc: 'Newest first' },
};

/** "Newest first", "A to Z" and the like, for the button that flips the order. */
export const orderLabel = ({ sort, order }: Pick<ListQuery, 'sort' | 'order'>): string => ORDER_LABEL[sort][order];

export const LIBRARY_SORTS: ListSort[] = ['added', 'rating', 'title', 'year'];

/** No rating sort here: a playlist's Rank already says what comes first. */
export const PLAYLIST_SORTS: ListSort[] = ['rank', 'added', 'title', 'year'];

export const defaultQuery = (sort: ListSort): ListQuery => ({ sort, order: DEFAULT_ORDER[sort], filters: {} });

/** Picks a sort with its own default order; picking the sort already in use flips the order instead. */
export const withSort = (query: ListQuery, sort: ListSort): ListQuery =>
  query.sort === sort ? flipOrder(query) : { ...query, sort, order: DEFAULT_ORDER[sort] };

export const flipOrder = (query: ListQuery): ListQuery => ({ ...query, order: query.order === 'asc' ? 'desc' : 'asc' });

type ListKey = Exclude<keyof ListFilters, 'years'>;

type ListValue<K extends ListKey> = NonNullable<ListFilters[K]>[number];

const compareValues = (a: string | number, b: string | number): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));

const withList = <K extends keyof ListFilters>(filters: ListFilters, key: K, list: NonNullable<ListFilters[K]>): ListFilters => {
  const { [key]: _old, ...rest } = filters;

  return list.length ? { ...rest, [key]: list } : rest;
};

/** Adds a value to one filter, or takes it out when it is already there. A full list takes no more. */
export const toggleFilter = <K extends ListKey>(filters: ListFilters, key: K, value: ListValue<K>): ListFilters => {
  const list = (filters[key] ?? []) as ListValue<K>[];

  if (list.includes(value)) {
    return withList(filters, key, list.filter((each) => each !== value) as NonNullable<ListFilters[K]>);
  }

  if (list.length >= MAX_FILTER_VALUES) {
    return filters;
  }

  return withList(filters, key, [...list, value].sort(compareValues) as NonNullable<ListFilters[K]>);
};

export const hasYear = (filters: ListFilters, span: YearSpan): boolean => (filters.years ?? []).some((each) => sameSpan(each, span));

export const toggleYear = (filters: ListFilters, span: YearSpan): ListFilters => {
  const years = filters.years ?? [];

  if (hasYear(filters, span)) {
    return withList(filters, 'years', years.filter((each) => !sameSpan(each, span)));
  }

  return years.length >= MAX_FILTER_VALUES ? filters : withList(filters, 'years', [...years, span]);
};

/** Every value picked, across all the filters. */
export const activeFilterCount = (filters: ListFilters): number =>
  (filters.kinds?.length ?? 0) +
  (filters.statuses?.length ?? 0) +
  (filters.ratings?.length ?? 0) +
  (filters.years?.length ?? 0) +
  (filters.genres?.length ?? 0) +
  (filters.countries?.length ?? 0) +
  (filters.tags?.length ?? 0);

export const hasListFilters = (filters: ListFilters): boolean => activeFilterCount(filters) > 0;

/** The longest library search the service takes, in characters. */
export const MAX_LIBRARY_SEARCH = 100;

/**
 * The query as the library service takes it, as comma lists, leaving out what is not set. A search
 * goes as q, with its spaces tidied, so "dune " and "dune" share one cached answer.
 */
export const libraryParams = ({ sort, order, filters }: ListQuery, search = ''): Record<string, string> => ({
  ...librarySearchParam(search),
  sort: sort === 'rank' || sort === 'popular' ? 'added' : sort,
  order,
  ...(filters.kinds?.length ? { kind: filters.kinds.join(',') } : {}),
  ...(filters.statuses?.length ? { status: filters.statuses.join(',') } : {}),
  ...(filters.ratings?.length ? { rating: filters.ratings.join(',') } : {}),
  ...(filters.years?.length ? { years: filters.years.map(spanParam).join(',') } : {}),
  ...(filters.genres?.length ? { genre: filters.genres.join(',') } : {}),
  ...(filters.countries?.length ? { country: filters.countries.join(',') } : {}),
});

const librarySearchParam = (search: string): Record<string, string> => {
  const q = search.replace(/\s+/g, ' ').trim().slice(0, MAX_LIBRARY_SEARCH);

  return q ? { q } : {};
};

/** One title in a list, with what sorting and filtering need beyond the item itself. */
export type ListRow = {
  item: MediaItem;
  /** Its place in a playlist, from 0; its place in the list as loaded for a library. */
  rank: number;
  addedAt: string;
  /** 0 when not rated. */
  rating: number;
  status?: EntryStatus;
  /** TMDB's popularity, for a person's credits. */
  popularity?: number;
  /** The row's own groups that the tags filter picks from. */
  tags?: string[];
};

const inSpan = (year: number, { from, to }: YearSpan): boolean => (from === undefined || year >= from) && (to === undefined || year <= to);

/** Whether one row passes the filters. A status filter passes no row without a status. */
export const matchesListFilters = (row: ListRow, filters: ListFilters): boolean =>
  (!filters.kinds?.length || filters.kinds.some((kind) => inCategory(row.item, kind))) &&
  (!filters.statuses?.length || (row.status !== undefined && filters.statuses.includes(row.status))) &&
  (!filters.ratings?.length || filters.ratings.includes(row.rating)) &&
  (!filters.years?.length || filters.years.some((span) => inSpan(row.item.year, span))) &&
  (!filters.genres?.length || filters.genres.some((genre) => row.item.genres.includes(genre))) &&
  (!filters.countries?.length || (row.item.country !== undefined && filters.countries.includes(row.item.country))) &&
  (!filters.tags?.length || filters.tags.some((tag) => row.tags?.includes(tag) ?? false));

const KEY: Record<ListSort, (row: ListRow) => string | number | null> = {
  rank: (row) => row.rank,
  popular: (row) => row.popularity ?? null,
  added: (row) => Date.parse(row.addedAt) || 0,
  // Not rated goes last whichever way the order runs.
  rating: (row) => (row.rating > 0 ? row.rating : null),
  title: (row) => row.item.title.toLocaleLowerCase(),
  year: (row) => row.item.year,
};

/** The rows sorted; ties keep their rank. */
export const sortRows = (rows: readonly ListRow[], { sort, order }: Pick<ListQuery, 'sort' | 'order'>): ListRow[] => {
  const key = KEY[sort];
  const direction = order === 'asc' ? 1 : -1;

  return [...rows].sort((a, b) => {
    const left = key(a);
    const right = key(b);

    if (left === null || right === null) {
      return left === right ? a.rank - b.rank : left === null ? 1 : -1;
    }

    return direction * compareValues(left, right) || a.rank - b.rank;
  });
};

/** The rows that pass the filters, in the order asked for. */
export const applyListQuery = (rows: readonly ListRow[], query: ListQuery): ListRow[] =>
  sortRows(
    rows.filter((row) => matchesListFilters(row, query.filters)),
    query,
  );

/** The genres and countries the rows have, A to Z, for filter chips. */
export const facetsOf = (items: readonly MediaItem[]): ListFacets => ({
  genres: [...new Set(items.flatMap((item) => item.genres))].sort((a, b) => a.localeCompare(b)),
  countries: [...new Set(items.flatMap((item) => (item.country ? [item.country] : [])))].sort(),
});

/** Lower case with accents taken off, so "beyonce" finds "Beyoncé". */
const foldText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim();

/** True when every word typed is found in one of the fields. An empty search matches everything. */
export const matchesText = (search: string, fields: readonly (string | undefined)[]): boolean => {
  const words = foldText(search).split(/\s+/).filter(Boolean);
  const haystack = fields.filter(Boolean).map((field) => foldText(field as string)).join(' ');

  return words.every((word) => haystack.includes(word));
};

/** The tags the rows carry, in the order first seen, for the tags filter. */
export const tagsOf = (rows: readonly ListRow[]): string[] => [...new Set(rows.flatMap((row) => row.tags ?? []))];

/** Whether a playlist shows in its own ranked order, so its titles can be moved. */
export const isRankedView = (query: ListQuery): boolean => query.sort === 'rank' && query.order === 'asc' && !hasListFilters(query.filters);

const RATING_LABELS = ['Not rated', '1 star', '2 stars', '3 stars', '4 stars', '5 stars'];

export const ratingLabel = (rating: number): string => RATING_LABELS[rating] ?? `${rating} stars`;

/** Rating chips, best first. */
export const RATING_OPTIONS = [5, 4, 3, 2, 1, 0];

/** Decade chips, the same as catalog search offers. */
export const YEAR_OPTIONS = DECADES;
