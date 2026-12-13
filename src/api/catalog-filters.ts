import type { MediaItem, MediaKind } from '@/types';

/**
 * Narrowing a catalog search by when a title came out, its genre and where it is from. The same
 * rules run on the built-in catalog, the live catalog and, server side, the catalog service.
 */
export type CatalogFilters = {
  yearFrom?: number;
  yearTo?: number;
  genre?: string;
  /** ISO 3166-1 alpha-2 code, such as NG or GB. */
  country?: string;
};

export type YearRange = { label: string; from?: number; to?: number };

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

/** Genres worth offering for a kind filter: screen genres for films and shows, music genres for albums and tracks. */
export const genresFor = (kind: MediaKind | 'all'): string[] => {
  if (kind === 'movie' || kind === 'show') {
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

export const activeFilterCount = (filters: CatalogFilters): number =>
  Number(filters.yearFrom !== undefined || filters.yearTo !== undefined) + Number(Boolean(filters.genre)) + Number(Boolean(filters.country));

export const hasFilters = (filters: CatalogFilters): boolean => activeFilterCount(filters) > 0;

/** Whether one title passes every filter that is set. A title with no country passes no country filter. */
export const matchesFilters = (item: MediaItem, filters: CatalogFilters): boolean =>
  (filters.yearFrom === undefined || item.year >= filters.yearFrom) &&
  (filters.yearTo === undefined || item.year <= filters.yearTo) &&
  (!filters.genre || genreMatches(item.genres, filters.genre)) &&
  (!filters.country || item.country === filters.country);

const yearParam = (value: string | undefined): number | undefined => {
  const year = Number(value);

  return value && Number.isInteger(year) && year >= CATALOG_YEARS.min && year <= CATALOG_YEARS.max ? year : undefined;
};

/** Reads filters from query-string values, dropping anything malformed. */
export const parseFilters = (query: Record<string, string | undefined>): CatalogFilters => {
  const yearFrom = yearParam(query.yearFrom);
  const yearTo = yearParam(query.yearTo);
  const genre = query.genre?.trim().slice(0, 40);
  const country = query.country?.trim().toUpperCase();

  return {
    ...(yearFrom !== undefined ? { yearFrom } : {}),
    ...(yearTo !== undefined ? { yearTo } : {}),
    ...(genre ? { genre } : {}),
    ...(country && COUNTRY_PATTERN.test(country) ? { country } : {}),
  };
};

/** The filters as query-string values, leaving out the ones not set. */
export const filterParams = (filters: CatalogFilters): Record<string, string> =>
  Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => [key, String(value)]),
  );
