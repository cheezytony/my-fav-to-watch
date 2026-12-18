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
  /** Music links rarely change, and Odesli allows only a few calls a minute. */
  listenLinks: 7 * 24 * 60 * 60,
  /** Links built only from searches, kept briefly so an exact match is tried again soon. */
  searchLinks: 60 * 60,
} as const;

const digest = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 24);

/** Namespaced keys, entity:id:field. Free text is hashed so a key never carries raw input. */
export const CACHE_KEYS = {
  search: (source: string, kind: string, query: string, limit: number, filters = ''): string =>
    `search:${source}:${kind}:${digest(`${query}|${limit}|${filters}`)}`,
  searchResult: (kind: string, query: string, limit: number, filters = ''): string =>
    `search:result:${kind}:${digest(`${query}|${limit}|${filters}`)}`,
  suggestions: (genres: string[], music: string[], limit: number): string =>
    `suggestions:${digest(`${genres.join(',')}|${music.join(',')}|${limit}`)}`,
  tmdbDetails: (media: 'movie' | 'tv', id: number): string => `tmdb:${media}:${id}:details`,
  tmdbGenres: (media: 'movie' | 'tv'): string => `tmdb:genres:${media}`,
  tmdbWatchProviders: (media: 'movie' | 'tv', id: number): string => `tmdb:${media}:${id}:providers`,
  odesliLinks: (type: string, itunesId: string, region: string): string =>
    `odesli:itunes:${type}:${itunesId}:${region}`,
  itunesMatch: (kind: string, query: string): string => `itunes:match:${kind}:${digest(query)}`,
  mediaLinks: (id: string, region: string): string => `links:${id}:${region}`,
} as const;
