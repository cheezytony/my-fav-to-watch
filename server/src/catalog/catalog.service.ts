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
import type { SearchKind } from './dto/search-catalog.query.js';
import { ItunesClient } from './providers/itunes.client.js';
import { MusicBrainzClient } from './providers/musicbrainz.client.js';
import { TmdbClient } from './providers/tmdb.client.js';
import { normalize } from './text.js';

export type SourceStatus = 'ok' | 'unavailable';

type SourceStatuses = Partial<Record<CatalogSource, SourceStatus>>;

export type CatalogSearchResult = { items: CatalogItem[]; sources: SourceStatuses };

type KindResult = { items: CatalogItem[]; sources: SourceStatuses };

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

  async search(
    query: string,
    kind: SearchKind,
    limit: number,
    rawFilters: CatalogFilters = {},
  ): Promise<CatalogSearchResult> {
    const filters = tidyFilters(rawFilters);
    const kinds: CatalogKind[] = kind === 'all' ? [...CATALOG_KINDS] : [kind];
    // Searching everything asks each kind for half the page, then keeps the best matches.
    const perKind = kind === 'all' ? Math.ceil(limit / 2) : limit;
    const normalized = normalize(query);
    const settled = await Promise.allSettled(kinds.map((each) => this.searchKind(each, normalized, perKind, filters)));
    const sources: SourceStatuses = {};
    const lists: CatalogItem[][] = [];

    // A source that failed for one kind stays reported as unavailable.
    const mark = (source: CatalogSource, status: SourceStatus): void => {
      sources[source] = sources[source] === 'unavailable' ? 'unavailable' : status;
    };

    settled.forEach((outcome, index) => {
      if (outcome.status === 'fulfilled') {
        Object.entries(outcome.value.sources).forEach(([source, status]) => mark(source as CatalogSource, status));
        lists.push(outcome.value.items);

        return;
      }

      const source =
        outcome.reason instanceof UpstreamError
          ? (outcome.reason.source as CatalogSource)
          : SOURCE_BY_KIND[kinds[index]];

      mark(source, 'unavailable');
      this.logFailure(source, kinds[index], outcome.reason);
    });

    if (!lists.length) {
      throw new UpstreamUnavailableException(Object.keys(sources));
    }

    return { items: this.rank(lists, normalized).slice(0, limit), sources };
  }

  private async searchKind(
    kind: CatalogKind,
    query: string,
    limit: number,
    filters: CatalogFilters,
  ): Promise<KindResult> {
    const primary = SOURCE_BY_KIND[kind];

    try {
      return { items: await this.searchSource(primary, kind, query, limit, filters), sources: { [primary]: 'ok' } };
    } catch (error) {
      // iTunes can't filter by country of origin, so a country search has no fallback.
      if (primary !== 'musicbrainz' || filters.country) {
        throw error;
      }

      this.logFailure(primary, kind, error);

      const items = await this.searchSource('itunes', kind, query, limit, filters);

      return { items, sources: { musicbrainz: 'unavailable', itunes: 'ok' } };
    }
  }

  private searchSource(
    source: CatalogSource,
    kind: CatalogKind,
    query: string,
    limit: number,
    filters: CatalogFilters,
  ): Promise<CatalogItem[]> {
    const key = CACHE_KEYS.search(source, kind, query, limit, filtersKey(filters));
    const ttl = (items: CatalogItem[]): number => (items.length ? CACHE_TTL.search : CACHE_TTL.emptySearch);

    return this.cache.getOrSet(key, ttl, () => {
      switch (kind) {
        case 'movie':
          return this.tmdb.searchMovies(query, limit, filters);
        case 'show':
          return this.tmdb.searchShows(query, limit, filters);
        case 'album':
          return source === 'itunes'
            ? this.itunes.searchAlbums(query, limit, filters)
            : this.musicBrainz.searchAlbums(query, limit, filters);
        case 'track':
          return source === 'itunes'
            ? this.itunes.searchTracks(query, limit, filters)
            : this.musicBrainz.searchTracks(query, limit, filters);
      }
    });
  }

  /** Keeps each source's own order, lifting close title matches to the top across sources, and lists each title once. */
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
