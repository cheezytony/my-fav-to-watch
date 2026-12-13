import { normalize } from './text.js';

/** Narrows a search by release years, genre and country of origin (ISO 3166-1 alpha-2). */
export type CatalogFilters = {
  yearFrom?: number;
  yearTo?: number;
  genre?: string;
  country?: string;
};

export const COUNTRY_CODE = /^[A-Z]{2}$/;

/** MusicBrainz codes for worldwide and Europe-wide releases; they name no country of origin. */
const NOT_A_COUNTRY = new Set(['XW', 'XE', 'XU', 'XC', 'XG', 'XK']);

/** A two-letter country code, or undefined for anything else, including MusicBrainz's region codes. */
export const countryCode = (value: unknown): string | undefined =>
  typeof value === 'string' && COUNTRY_CODE.test(value) && !NOT_A_COUNTRY.has(value) ? value : undefined;

/** Names the sources use for the same genre: TMDB says "Science Fiction" and "Music" where the app says "Sci-fi" and "Musical". */
const GENRE_ALIASES: Record<string, string[]> = {
  'sci fi': ['science fiction'],
  musical: ['music'],
  'r b': ['rnb', 'rhythm and blues'],
  'hip hop': ['hiphop', 'rap'],
};

/** True when any genre is the wanted one or holds it as whole words: "Action" finds "Action & Adventure". */
export const genreMatches = (genres: string[], wanted: string): boolean => {
  const target = normalize(wanted);
  const accepted = [target, ...(GENRE_ALIASES[target] ?? [])];

  return genres.some((genre) => {
    const padded = ` ${normalize(genre)} `;

    return accepted.some((name) => name && padded.includes(` ${name} `));
  });
};

export const yearInRange = (year: number, filters: CatalogFilters): boolean =>
  (filters.yearFrom === undefined || year >= filters.yearFrom) &&
  (filters.yearTo === undefined || year <= filters.yearTo);

export const hasFilters = (filters: CatalogFilters): boolean =>
  filters.yearFrom !== undefined || filters.yearTo !== undefined || Boolean(filters.genre) || Boolean(filters.country);

/** One year asked for exactly, which TMDB can filter on itself. */
export const exactYear = (filters: CatalogFilters): number | undefined =>
  filters.yearFrom !== undefined && filters.yearFrom === filters.yearTo ? filters.yearFrom : undefined;

/** Puts a reversed range the right way round and drops empty values, so equal filters share a cache key. */
export const tidyFilters = ({ yearFrom, yearTo, genre, country }: CatalogFilters): CatalogFilters => {
  const [from, to] =
    yearFrom !== undefined && yearTo !== undefined && yearFrom > yearTo ? [yearTo, yearFrom] : [yearFrom, yearTo];

  return {
    ...(from !== undefined ? { yearFrom: from } : {}),
    ...(to !== undefined ? { yearTo: to } : {}),
    ...(genre ? { genre } : {}),
    ...(country ? { country } : {}),
  };
};

/** A stable text form of the filters for cache keys. */
export const filtersKey = (filters: CatalogFilters): string =>
  [filters.yearFrom ?? '', filters.yearTo ?? '', normalize(filters.genre ?? ''), filters.country ?? ''].join('|');
