import { createHash } from 'node:crypto';

/** Cache lifetimes in seconds. Catalog data changes slowly; searches are refreshed more often than details. */
export const CACHE_TTL = {
  search: 6 * 60 * 60,
  suggestions: 6 * 60 * 60,
  emptySearch: 10 * 60,
  details: 7 * 24 * 60 * 60,
  genres: 7 * 24 * 60 * 60,
  /** Which services carry a film changes weekly at most. */
  watchProviders: 12 * 60 * 60,
  /** Music links rarely change. */
  listenLinks: 7 * 24 * 60 * 60,
  /** Person, artist and title pages: filmographies and discographies grow, so a day at most. */
  browse: 24 * 60 * 60,
  /** Links built only from searches, kept briefly so an exact match is tried again soon. */
  searchLinks: 60 * 60,
} as const;

const digest = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 24);

/**
 * Goes into every search and suggestions key. Raise it when the catalog starts leaving titles out,
 * such as X-rated ones, or the titles it sends change shape (r3 added the anime flag), so answers
 * cached before the change are never served.
 */
const CATALOG_RULES = 'r3';

/** Namespaced keys, entity:id:field. Free text is hashed so a key never carries raw input. */
export const CACHE_KEYS = {
  search: (source: string, kind: string, query: string, limit: number, filters = '', offset = 0): string =>
    `search:${source}:${kind}:${digest(`${CATALOG_RULES}|${query}|${limit}|${filters}|${offset}`)}`,
  searchResult: (kind: string, query: string, limit: number, filters = '', cursor = ''): string =>
    `search:result:${kind}:${digest(`${CATALOG_RULES}|${query}|${limit}|${filters}|${cursor}`)}`,
  /** One page of TMDB search hits, kept so a later page of ours doesn't fetch the earlier ones again. */
  tmdbSearchPage: (media: 'movie' | 'tv', query: string, year: number | undefined, page: number): string =>
    `tmdb:${media}:search:${digest(`${CATALOG_RULES}|${query}|${year ?? ''}|${page}`)}`,
  suggestions: (genres: string[], music: string[], limit: number): string =>
    `suggestions:${digest(`${CATALOG_RULES}|${genres.join(',')}|${music.join(',')}|${limit}`)}`,
  tmdbDetails: (media: 'movie' | 'tv', id: number): string => `tmdb:${media}:${id}:details`,
  tmdbGenres: (media: 'movie' | 'tv'): string => `tmdb:genres:${media}`,
  tmdbWatchProviders: (media: 'movie' | 'tv', id: number): string => `tmdb:${media}:${id}:providers`,
  serviceMatch: (service: string, kind: string, query: string): string => `${service}:match:${kind}:${digest(query)}`,
  mediaLinks: (id: string, region: string): string => `links:v2:${id}:${region}`,
  tmdbPerson: (id: number): string => `tmdb:person:${id}:credits`,
  tmdbSeason: (id: number, season: number): string => `tmdb:tv:${id}:season:${season}`,
  /** A browse page as sent: title details, a person's credits or an artist's discography. */
  browse: (page: 'title' | 'person' | 'artist', id: string): string => `browse:v5:${page}:${id}`,
} as const;
