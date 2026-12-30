import type { MediaCategory, MediaItem } from '@/types';

/** A span of release years. Either end may be open: { to: 1979 } is everything up to 1979. */
export type YearSpan = { from?: number; to?: number };

/**
 * Narrowing a catalog search by when a title came out, its genres and where it is from. Each list
 * may hold several values: a title passes when it matches any value of each list that is set, and
 * every list that is set. The catalog service applies the same rules.
 */
export type CatalogFilters = {
  years?: YearSpan[];
  genres?: string[];
  /** ISO 3166-1 alpha-2 codes, such as NG or GB. */
  countries?: string[];
};

export type YearRange = YearSpan & { label: string };

/** The most values one filter may hold at once; the catalog service refuses more. */
export const MAX_FILTER_VALUES = 10;

export const CATALOG_YEARS = {
  min: 1870,
  max: 2100,
} as const;

/** Decade chips in the filter panel, newest first. */
export const DECADES: YearRange[] = [
  { label: '2020s', from: 2020, to: 2029 },
  { label: '2010s', from: 2010, to: 2019 },
  { label: '2000s', from: 2000, to: 2009 },
  { label: '1990s', from: 1990, to: 1999 },
  { label: '1980s', from: 1980, to: 1989 },
  { label: 'Earlier', to: 1979 },
];

export const SCREEN_GENRES: string[] = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Musical',
  'Mystery',
  'Romance',
  'Sci-fi',
  'Sports',
  'Thriller',
  'War',
];

export const MUSIC_GENRES: string[] = [
  'Afrobeats',
  'Afrobeat',
  'Alternative',
  'Amapiano',
  'Country',
  'Dance',
  'Electronic',
  'Folk',
  'Funk',
  'Hip-hop',
  'Jazz',
  'Pop',
  'R&B',
  'Reggae',
  'Reggaeton',
  'Rock',
  'Soul',
];

/** Countries offered as chips, by ISO code. Other codes still filter; they just have no chip. */
export const COUNTRY_NAMES: Record<string, string> = {
  NG: 'Nigeria',
  US: 'United States',
  GB: 'United Kingdom',
  KR: 'South Korea',
  JP: 'Japan',
  FR: 'France',
  CA: 'Canada',
  AU: 'Australia',
  IE: 'Ireland',
  ZA: 'South Africa',
  JM: 'Jamaica',
  PR: 'Puerto Rico',
  DE: 'Germany',
  ES: 'Spain',
  IT: 'Italy',
  MX: 'Mexico',
  BR: 'Brazil',
  SE: 'Sweden',
  NZ: 'New Zealand',
  TW: 'Taiwan',
  HK: 'Hong Kong',
  BB: 'Barbados',
};

export const COUNTRY_PATTERN = /^[A-Z]{2}$/;

/** Genres worth offering for a kind filter: screen genres for films, shows and anime, music genres for albums and tracks. */
export const genresFor = (kind: MediaCategory | 'all'): string[] => {
  if (kind === 'movie' || kind === 'show' || kind === 'anime') {
    return SCREEN_GENRES;
  }

  if (kind === 'album' || kind === 'track') {
    return MUSIC_GENRES;
  }

  return [...SCREEN_GENRES, ...MUSIC_GENRES];
};

const words = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Names the sources use for the same genre: TMDB says "Science Fiction" and "Music" where the app says "Sci-fi" and "Musical". */
const GENRE_ALIASES: Record<string, string[]> = {
  'sci fi': ['science fiction'],
  musical: ['music'],
  'r b': ['rnb', 'rhythm and blues'],
  'hip hop': ['hiphop', 'rap'],
};

/**
 * True when any of a title's genres is the wanted one, or contains it as whole words, so "Action"
 * finds TMDB's "Action & Adventure" and "Sci-fi" finds "Sci-Fi & Fantasy".
 */
export const genreMatches = (genres: string[], wanted: string): boolean => {
  const target = words(wanted);
  const accepted = [target, ...(GENRE_ALIASES[target] ?? [])];

  return genres.some((genre) => {
    const padded = ` ${words(genre)} `;

    return accepted.some((name) => name && padded.includes(` ${name} `));
  });
};

export const sameSpan = (a: YearSpan, b: YearSpan): boolean => a.from === b.from && a.to === b.to;

/** Spans in order of their first year, an open start first. */
const sortSpans = (spans: YearSpan[]): YearSpan[] =>
  [...spans].sort(
    (a, b) => (a.from ?? Number.NEGATIVE_INFINITY) - (b.from ?? Number.NEGATIVE_INFINITY) || (a.to ?? Number.POSITIVE_INFINITY) - (b.to ?? Number.POSITIVE_INFINITY),
  );

/** The filters with one list replaced, leaving the list out when it is empty. */
const withList = <K extends keyof CatalogFilters>(filters: CatalogFilters, key: K, list: NonNullable<CatalogFilters[K]>): CatalogFilters => {
  const { [key]: _old, ...rest } = filters;

  return list.length ? { ...rest, [key]: list } : rest;
};

/** Adds a value to a sorted list, or takes it out when it is already there. A full list takes no more. */
const toggled = <T>(list: T[], value: T, same: (a: T, b: T) => boolean, sort: (items: T[]) => T[]): T[] => {
  if (list.some((each) => same(each, value))) {
    return list.filter((each) => !same(each, value));
  }

  return list.length >= MAX_FILTER_VALUES ? list : sort([...list, value]);
};

const byName = (items: string[]): string[] => [...items].sort((a, b) => a.localeCompare(b));

export const hasYearSpan = (filters: CatalogFilters, span: YearSpan): boolean => (filters.years ?? []).some((each) => sameSpan(each, span));

export const toggleYearSpan = (filters: CatalogFilters, span: YearSpan): CatalogFilters =>
  withList(filters, 'years', toggled(filters.years ?? [], span, sameSpan, sortSpans));

export const toggleGenre = (filters: CatalogFilters, genre: string): CatalogFilters =>
  withList(filters, 'genres', toggled(filters.genres ?? [], genre, (a, b) => a === b, byName));

export const toggleCountry = (filters: CatalogFilters, code: string): CatalogFilters =>
  withList(filters, 'countries', toggled(filters.countries ?? [], code, (a, b) => a === b, byName));

/** Exact years asked for, such as 2018 alone, as opposed to decades. */
export const exactYears = (filters: CatalogFilters): number[] =>
  (filters.years ?? []).flatMap(({ from, to }) => (from !== undefined && from === to ? [from] : []));

/**
 * Swaps one typed exact year for another: the previous one goes, the next one comes in. Either
 * may be missing, as while a year is half typed. Decades and other years stay.
 */
export const replaceExactYear = (filters: CatalogFilters, previous: number | undefined, next: number | undefined): CatalogFilters => {
  const kept = (filters.years ?? []).filter((span) => previous === undefined || !sameSpan(span, { from: previous, to: previous }));
  const added = next !== undefined && !kept.some((span) => sameSpan(span, { from: next, to: next })) && kept.length < MAX_FILTER_VALUES;

  return withList(filters, 'years', sortSpans(added ? [...kept, { from: next, to: next }] : kept));
};

/** Every value picked, across years, genres and countries. */
export const activeFilterCount = (filters: CatalogFilters): number =>
  (filters.years?.length ?? 0) + (filters.genres?.length ?? 0) + (filters.countries?.length ?? 0);

export const hasFilters = (filters: CatalogFilters): boolean => activeFilterCount(filters) > 0;

const inSpan = (year: number, { from, to }: YearSpan): boolean => (from === undefined || year >= from) && (to === undefined || year <= to);

/** Whether one title passes the filters: any of the years, any of the genres and any of the countries. A title with no country passes no country filter. */
export const matchesFilters = (item: MediaItem, filters: CatalogFilters): boolean =>
  (!filters.years?.length || filters.years.some((span) => inSpan(item.year, span))) &&
  (!filters.genres?.length || filters.genres.some((genre) => genreMatches(item.genres, genre))) &&
  (!filters.countries?.length || (item.country !== undefined && filters.countries.includes(item.country)));

const yearParam = (value: string | undefined): number | undefined => {
  const year = Number(value);

  return value && Number.isInteger(year) && year >= CATALOG_YEARS.min && year <= CATALOG_YEARS.max ? year : undefined;
};

/** "1994", "1990-1999", "-1979" or "2020-", the form the catalog service takes. */
export const spanParam = ({ from, to }: YearSpan): string => (from !== undefined && from === to ? String(from) : `${from ?? ''}-${to ?? ''}`);

const SPAN_PARAM = /^(?:(\d{4})|(\d{4})?-(\d{4})?)$/;

const parseSpan = (text: string): YearSpan | undefined => {
  const match = SPAN_PARAM.exec(text);

  if (!match) {
    return undefined;
  }

  const [, exact, fromText, toText] = match;
  const fromRaw = exact ?? fromText;
  const toRaw = exact ?? toText;
  const from = yearParam(fromRaw);
  const to = yearParam(toRaw);
  const outOfBounds = (fromRaw !== undefined && from === undefined) || (toRaw !== undefined && to === undefined);

  if (outOfBounds || (from === undefined && to === undefined)) {
    return undefined;
  }

  return { ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) };
};

const listParam = (value: string | undefined): string[] =>
  [...new Set((value ?? '').split(',').map((part) => part.trim()).filter(Boolean))];

/** Reads filters from query-string values, dropping anything malformed. yearFrom and yearTo still give one span. */
export const parseFilters = (query: Record<string, string | undefined>): CatalogFilters => {
  const yearFrom = yearParam(query.yearFrom);
  const yearTo = yearParam(query.yearTo);
  const spans = listParam(query.years).flatMap((text) => parseSpan(text) ?? []);
  const genres = listParam(query.genre).map((genre) => genre.slice(0, 40));
  const countries = listParam(query.country).map((code) => code.toUpperCase()).filter((code) => COUNTRY_PATTERN.test(code));
  const legacy = yearFrom !== undefined || yearTo !== undefined ? [{ ...(yearFrom !== undefined ? { from: yearFrom } : {}), ...(yearTo !== undefined ? { to: yearTo } : {}) }] : [];
  const withYears = withList({}, 'years', sortSpans([...spans, ...legacy]).slice(0, MAX_FILTER_VALUES));
  const withGenres = withList(withYears, 'genres', genres.slice(0, MAX_FILTER_VALUES));

  return withList(withGenres, 'countries', countries.slice(0, MAX_FILTER_VALUES));
};

/** The filters as query-string values the catalog service takes, as comma lists, leaving out the ones not set. */
export const filterParams = (filters: CatalogFilters): Record<string, string> => ({
  ...(filters.years?.length ? { years: filters.years.map(spanParam).join(',') } : {}),
  ...(filters.genres?.length ? { genre: filters.genres.join(',') } : {}),
  ...(filters.countries?.length ? { country: filters.countries.join(',') } : {}),
});
