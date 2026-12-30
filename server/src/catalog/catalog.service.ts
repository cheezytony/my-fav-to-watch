import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../cache/cache-keys.js';
import { CacheService } from '../cache/cache.service.js';
import { UpstreamUnavailableException } from '../common/errors/app-exceptions.js';
import { UpstreamError } from '../common/http/http-client.js';
import { AppLogger } from '../common/logging/app-logger.js';
import {
  CATALOG_KINDS,
  type CatalogItem,
  type CatalogKind,
  type CatalogSource,
  SOURCE_BY_KIND,
} from './catalog-item.js';
import { type CatalogFilters, filtersKey, tidyFilters } from './catalog-filters.js';
import { dedupeItems } from './dedupe.js';
import { DEFAULT_MUSIC_TERMS, interleave, preferGenres, SUGGESTION_SHARES } from './suggestions.js';
import type { SearchKind } from './dto/search-catalog.query.js';
import { ItunesClient } from './providers/itunes.client.js';
import { MusicBrainzClient } from './providers/musicbrainz.client.js';
import { TmdbClient } from './providers/tmdb.client.js';
import { encodeCursor, MAX_KIND_OFFSET, type SearchCursor } from './search-cursor.js';
import { normalize } from './text.js';

export type SourceStatus = 'ok' | 'unavailable';

type SourceStatuses = Partial<Record<CatalogSource, SourceStatus>>;

export type CatalogSearchResult = { items: CatalogItem[]; sources: SourceStatuses; cached?: boolean };

/** One page of a search, with where the next page starts, or null when there is no next page. */
export type CatalogSearchPage = CatalogSearchResult & { nextCursor: SearchCursor | null };

type KindResult = { items: CatalogItem[]; sources: SourceStatuses };

/** A kind still being searched, where its page starts and how many it gives to this page. */
type KindSlot = { kind: CatalogKind; offset: number; take: number };

/** How well a title matches the query: the same title, then titles that start with it, then the rest. */
const titleScore = (item: CatalogItem, query: string): number => {
  const title = normalize(item.title);

  return title === query ? 3 : title.startsWith(query) ? 2 : title.includes(query) ? 1 : 0;
};

/**
 * Searches each source the kind needs, in parallel. A source that fails is reported in the
 * result rather than failing the search; only when every source fails is it an error.
 */
@Injectable()
export class CatalogService {
  constructor(
    private readonly tmdb: TmdbClient,
    private readonly musicBrainz: MusicBrainzClient,
    private readonly itunes: ItunesClient,
    private readonly cache: CacheService,
    private readonly logger: AppLogger,
  ) {}

  /**
   * One page of a search. Each kind the search covers gives an equal share of the page from where
   * its last page ended, so pages never repeat or skip a title. A kind with no more results drops
   * out of the cursor and the others share its place on later pages.
   */
  async search(
    query: string,
    kind: SearchKind,
    limit: number,
    rawFilters: CatalogFilters = {},
    cursor?: SearchCursor,
  ): Promise<CatalogSearchPage> {
    // Anime is films and shows that are anime, so it searches those two kinds with the anime filter on.
    const filters = tidyFilters(kind === 'anime' ? { ...rawFilters, anime: true } : rawFilters);
    const normalized = normalize(query);
    const slots = this.slots(kind, limit, cursor);
    // The whole answer is cached too, so a repeat search is one Redis read and no provider call.
    const { value, hit } = await this.cache.lookup(
      CACHE_KEYS.searchResult(kind, normalized, limit, filtersKey(filters), encodeCursor(cursor ?? {}) ?? ''),
      (result: CatalogSearchPage) => this.resultTtl(result, CACHE_TTL.search),
      () => this.searchUncached(normalized, slots, filters),
    );

    return { ...value, cached: hit };
  }

  /** The kinds this page asks, each with its share. No cursor means every kind from the start. */
  private slots(kind: SearchKind, limit: number, cursor?: SearchCursor): KindSlot[] {
    const kinds: CatalogKind[] = kind === 'all' ? [...CATALOG_KINDS] : kind === 'anime' ? ['movie', 'show'] : [kind];
    const active = cursor ? kinds.filter((each) => cursor[each] !== undefined) : kinds;
    const take = Math.max(1, Math.ceil(limit / Math.max(1, active.length)));

    return active.map((each) => ({ kind: each, offset: cursor?.[each] ?? 0, take }));
  }

  /** Full answers keep for the usual time; empty ones or ones missing a source only briefly. */
  private resultTtl(result: CatalogSearchResult, full: number): number {
    return result.items.length && !Object.values(result.sources).includes('unavailable') ? full : CACHE_TTL.emptySearch;
  }

  private async searchUncached(
    normalized: string,
    slots: KindSlot[],
    filters: CatalogFilters,
  ): Promise<CatalogSearchPage> {
    if (!slots.length) {
      return { items: [], sources: {}, nextCursor: null };
    }

    // One more than the share, so the page knows whether the kind has more.
    const settled = await Promise.allSettled(
      slots.map(({ kind, offset, take }) => this.searchKind(kind, normalized, take + 1, filters, offset)),
    );
    const sources: SourceStatuses = {};
    const lists: CatalogItem[][] = [];
    const next: SearchCursor = {};

    // A source that failed for one kind stays reported as unavailable.
    const mark = (source: CatalogSource, status: SourceStatus): void => {
      sources[source] = sources[source] === 'unavailable' ? 'unavailable' : status;
    };

    settled.forEach((outcome, index) => {
      const { kind, offset, take } = slots[index];

      if (outcome.status === 'fulfilled') {
        Object.entries(outcome.value.sources).forEach(([source, status]) => mark(source as CatalogSource, status));
        lists.push(outcome.value.items.slice(0, take));

        if (outcome.value.items.length > take && offset + take < MAX_KIND_OFFSET) {
          next[kind] = offset + take;
        }

        return;
      }

      const source =
        outcome.reason instanceof UpstreamError ? (outcome.reason.source as CatalogSource) : SOURCE_BY_KIND[kind];

      mark(source, 'unavailable');
      this.logFailure(source, kind, outcome.reason);
      // A kind whose source failed keeps its place, so the next page tries it again.
      next[kind] = offset;
    });

    if (!lists.length) {
      throw new UpstreamUnavailableException(Object.keys(sources));
    }

    const items = this.rank(lists, normalized);
    const hasNext = Object.keys(next).length > 0 && (items.length > 0 || lists.some((list) => list.length > 0));

    return { items, sources, nextCursor: hasNext ? next : null };
  }

  /**
   * Popular titles to start a library with: this week's trending films and shows, the person's
   * screen genres first, and albums from their music genres. Cached as a whole for a few hours.
   */
  async suggestions(genres: string[], music: string[], limit: number): Promise<CatalogSearchResult> {
    const screenGenres = [...new Set(genres)].sort();
    const musicGenres = [...new Set(music)].sort();

    const { value, hit } = await this.cache.lookup(
      CACHE_KEYS.suggestions(screenGenres, musicGenres, limit),
      (result: CatalogSearchResult) => this.resultTtl(result, CACHE_TTL.suggestions),
      () => this.buildSuggestions(screenGenres, musicGenres, limit),
    );

    return { ...value, cached: hit };
  }

  private async buildSuggestions(genres: string[], music: string[], limit: number): Promise<CatalogSearchResult> {
    const share = (kind: keyof typeof SUGGESTION_SHARES): number =>
      Math.max(1, Math.round(limit * SUGGESTION_SHARES[kind]));
    const terms = (music.length ? music : DEFAULT_MUSIC_TERMS).slice(0, 4);
    const perTerm = Math.max(1, Math.ceil(share('album') / terms.length));
    const [movies, shows, albums] = await Promise.allSettled([
      this.tmdb.trendingMovies(20),
      this.tmdb.trendingShows(20),
      Promise.all(terms.map((term) => this.itunes.searchAlbums(term, perTerm))).then((lists) => interleave(lists)),
    ]);
    const sources: SourceStatuses = {};
    const lists: CatalogItem[][] = [];

    const keep = (
      source: CatalogSource,
      kind: CatalogKind,
      outcome: PromiseSettledResult<CatalogItem[]>,
      pick: (items: CatalogItem[]) => CatalogItem[],
    ): void => {
      if (outcome.status === 'fulfilled') {
        sources[source] = sources[source] === 'unavailable' ? 'unavailable' : 'ok';
        lists.push(pick(outcome.value));

        return;
      }

      sources[source] = 'unavailable';
      this.logFailure(source, kind, outcome.reason);
    };

    keep('tmdb', 'movie', movies, (items) => preferGenres(items, genres).slice(0, share('movie')));
    keep('itunes', 'album', albums, (items) => items.slice(0, share('album')));
    keep('tmdb', 'show', shows, (items) => preferGenres(items, genres).slice(0, share('show')));

    if (!lists.length) {
      throw new UpstreamUnavailableException(Object.keys(sources));
    }

    return { items: dedupeItems(interleave(lists)).slice(0, limit), sources };
  }

  private async searchKind(
    kind: CatalogKind,
    query: string,
    limit: number,
    filters: CatalogFilters,
    offset = 0,
  ): Promise<KindResult> {
    const primary = SOURCE_BY_KIND[kind];

    try {
      return {
        items: await this.searchSource(primary, kind, query, limit, filters, offset),
        sources: { [primary]: 'ok' },
      };
    } catch (error) {
      // iTunes can't filter by country of origin, so a country search has no fallback.
      if (primary !== 'musicbrainz' || filters.countries?.length) {
        throw error;
      }

      this.logFailure(primary, kind, error);

      const items = await this.searchSource('itunes', kind, query, limit, filters, offset);

      return { items, sources: { musicbrainz: 'unavailable', itunes: 'ok' } };
    }
  }

  private searchSource(
    source: CatalogSource,
    kind: CatalogKind,
    query: string,
    limit: number,
    filters: CatalogFilters,
    offset: number,
  ): Promise<CatalogItem[]> {
    const key = CACHE_KEYS.search(source, kind, query, limit, filtersKey(filters), offset);
    const ttl = (items: CatalogItem[]): number => (items.length ? CACHE_TTL.search : CACHE_TTL.emptySearch);

    return this.cache.getOrSet(key, ttl, () => {
      switch (kind) {
        case 'movie':
          return this.tmdb.searchMovies(query, limit, filters, offset);
        case 'show':
          return this.tmdb.searchShows(query, limit, filters, offset);
        case 'album':
          return source === 'itunes'
            ? this.itunes.searchAlbums(query, limit, filters, offset)
            : this.musicBrainz.searchAlbums(query, limit, filters, offset);
        case 'track':
          return source === 'itunes'
            ? this.itunes.searchTracks(query, limit, filters, offset)
            : this.musicBrainz.searchTracks(query, limit, filters, offset);
      }
    });
  }

  /** Keeps each source's own order, lifting close title matches to the top of the page, and lists each title once. */
  private rank(lists: CatalogItem[][], query: string): CatalogItem[] {
    return dedupeItems(
      lists
        .flatMap((items) => items.map((item, position) => ({ item, position, score: titleScore(item, query) })))
        .sort((a, b) => b.score - a.score || a.position - b.position)
        .map(({ item }) => item),
    );
  }

  private logFailure(source: CatalogSource, kind: CatalogKind, reason: unknown): void {
    if (reason instanceof UpstreamError) {
      // A refused token is a setup problem, not a passing outage.
      const level = reason.status === 401 || reason.status === 403 ? 'error' : 'warn';

      this.logger[level](
        { msg: 'Catalog source failed', source, kind, status: reason.status, err: reason.message },
        CatalogService.name,
      );

      return;
    }

    const error = reason instanceof Error ? reason : new Error(String(reason));

    this.logger.error(
      { msg: 'Catalog search crashed', source, kind, err: { message: error.message, stack: error.stack } },
      CatalogService.name,
    );
  }
}
