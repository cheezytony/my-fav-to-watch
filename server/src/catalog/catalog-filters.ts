import { normalize } from './text.js';

/** A span of release years. Either end may be open: { to: 1979 } is everything up to 1979. */
export type YearSpan = { from?: number; to?: number };

/**
 * Narrows a search by release years, genres and countries of origin (ISO 3166-1 alpha-2). A
 * title passes when it matches any value of each list that is set, and every list that is set.
 */
export type CatalogFilters = {
  years?: YearSpan[];
  genres?: string[];
  countries?: string[];
  /** Only anime: animated Japanese films and shows. Set by searching the anime category. */
  anime?: boolean;
};

/** The most values one list may hold, so a search can't grow without bound. */
export const MAX_FILTER_VALUES = 10;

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

const inSpan = (year: number, { from, to }: YearSpan): boolean =>
  (from === undefined || year >= from) && (to === undefined || year <= to);

/** True when no years are asked for, or the year falls in any of the spans. */
export const yearInRange = (year: number, filters: CatalogFilters): boolean =>
  !filters.years?.length || filters.years.some((span) => inSpan(year, span));

/** True when no genres are asked for, or the title has any of them. */
export const anyGenreMatches = (genres: string[], filters: CatalogFilters): boolean =>
  !filters.genres?.length || filters.genres.some((wanted) => genreMatches(genres, wanted));

/** True when no countries are asked for, or the title is from any of them. */
export const anyCountryMatches = (countries: string[], filters: CatalogFilters): boolean =>
  !filters.countries?.length || filters.countries.some((wanted) => countries.includes(wanted));

export const hasFilters = (filters: CatalogFilters): boolean =>
  Boolean(filters.years?.length || filters.genres?.length || filters.countries?.length || filters.anime);

/** One year asked for exactly, which TMDB can filter on itself. */
export const exactYear = (filters: CatalogFilters): number | undefined => {
  const [only, ...others] = filters.years ?? [];

  return only && others.length === 0 && only.from !== undefined && only.from === only.to ? only.from : undefined;
};

const LOWEST = Number.NEGATIVE_INFINITY;
const HIGHEST = Number.POSITIVE_INFINITY;

/**
 * Turns reversed spans round, sorts them and joins any that overlap or touch, so the 2000s and
 * the 2010s become 2000 to 2019. Equal sets of years then look alike.
 */
export const mergeYears = (spans: YearSpan[]): YearSpan[] => {
  const sorted = spans
    .map(({ from, to }) =>
      from !== undefined && to !== undefined && from > to ? { from: to, to: from } : { from, to },
    )
    .sort((a, b) => (a.from ?? LOWEST) - (b.from ?? LOWEST) || (a.to ?? HIGHEST) - (b.to ?? HIGHEST));
  const merged: YearSpan[] = [];

  for (const span of sorted) {
    const last = merged.at(-1);

    if (last && (last.to ?? HIGHEST) + 1 >= (span.from ?? LOWEST)) {
      last.to = (last.to ?? HIGHEST) >= (span.to ?? HIGHEST) ? last.to : span.to;
    } else {
      merged.push({ ...span });
    }
  }

  return merged.map(({ from, to }) => ({
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  }));
};

const uniqueSorted = (values: string[], keyOf: (value: string) => string): string[] => {
  const byKey = new Map<string, string>();

  for (const value of values) {
    const key = keyOf(value);

    if (key && !byKey.has(key)) {
      byKey.set(key, value);
    }
  }

  return [...byKey.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value);
};

/** Merges the years, drops repeats and empty lists and sorts the rest, so equal filters share a cache key. */
export const tidyFilters = ({ years = [], genres = [], countries = [], anime }: CatalogFilters): CatalogFilters => {
  const spans = mergeYears(years);
  const genreList = uniqueSorted(genres, normalize);
  const countryList = uniqueSorted(countries, (code) => code);

  return {
    ...(spans.length ? { years: spans } : {}),
    ...(genreList.length ? { genres: genreList } : {}),
    ...(countryList.length ? { countries: countryList } : {}),
    ...(anime ? { anime: true } : {}),
  };
};

/** A stable text form of tidy filters for cache keys. */
export const filtersKey = (filters: CatalogFilters): string =>
  [
    `y:${(filters.years ?? []).map(({ from, to }) => `${from ?? ''}-${to ?? ''}`).join(',')}`,
    `g:${(filters.genres ?? []).map(normalize).join(',')}`,
    `c:${(filters.countries ?? []).join(',')}`,
    // Left out when off, so keys made before anime existed still match.
    ...(filters.anime ? ['a:1'] : []),
  ].join('|');
