import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import {
  anyCountryMatches,
  anyGenreMatches,
  type CatalogFilters,
  exactYear,
  hasFilters,
  yearInRange,
} from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { yearOf } from '../text.js';
import { isAdultTitle, isTmdbAnime, mapTmdbMovie, mapTmdbShow, tmdbCountries } from './tmdb.mapper.js';
import type { TmdbWatchProviders } from './tmdb-watch.types.js';
import type { TmdbMovieDetails, TmdbPerson, TmdbSearchResponse, TmdbSeason, TmdbShowDetails } from './tmdb.types.js';

export type TmdbMedia = 'movie' | 'tv';

type TmdbDetails = TmdbMovieDetails | TmdbShowDetails;

/** Search pages read at most: 200 hits, enough for every page the app can ask for. */
const TMDB_MAX_PAGES = 10;

/** With filters on, every hit's details are read, so fewer pages: 60 hits. */
const TMDB_FILTERED_PAGES = 3;

type Window = { limit: number; offset: number };

/** Genres and countries are checked on every genre and country a title has, not only the ones shown. */
const passesTmdbFilters = (details: TmdbDetails, filters: CatalogFilters): boolean => {
  const genres = (details.genres ?? []).map((genre) => genre.name ?? '').filter(Boolean);

  return (
    anyGenreMatches(genres, filters) &&
    anyCountryMatches(tmdbCountries(details), filters) &&
    (!filters.anime || isTmdbAnime(details))
  );
};

/**
 * Films and shows from TMDB. Search gives ids; each hit's details (credits, runtime, network)
 * come from one more call, cached for a week, so repeat searches cost one request or none.
 */
@Injectable()
export class TmdbClient {
  constructor(
    private readonly http: HttpClient,
    private readonly cache: CacheService,
    private readonly config: AppConfigService,
  ) {}

  /** Films matching the query, `limit` of them from `offset` on, after the filters. */
  searchMovies(query: string, limit: number, filters: CatalogFilters = {}, offset = 0): Promise<CatalogItem[]> {
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');

    return this.search<TmdbMovieDetails>('movie', query, { limit, offset }, filters, (movie) =>
      mapTmdbMovie(movie, imageBase),
    );
  }

  /** Shows matching the query, `limit` of them from `offset` on, after the filters. */
  searchShows(query: string, limit: number, filters: CatalogFilters = {}, offset = 0): Promise<CatalogItem[]> {
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');

    return this.search<TmdbShowDetails>('tv', query, { limit, offset }, filters, (show) =>
      mapTmdbShow(show, imageBase),
    );
  }

  /** This week's most watched films, with their details. */
  trendingMovies(limit: number): Promise<CatalogItem[]> {
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');

    return this.trending<TmdbMovieDetails>('movie', limit, (movie) => mapTmdbMovie(movie, imageBase));
  }

  /** This week's most watched shows, with their details. */
  trendingShows(limit: number): Promise<CatalogItem[]> {
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');

    return this.trending<TmdbShowDetails>('tv', limit, (show) => mapTmdbShow(show, imageBase));
  }

  /** Where a film or show can be streamed, rented or bought, in every country JustWatch covers. */
  watchProviders(media: TmdbMedia, id: number): Promise<TmdbWatchProviders> {
    return this.cache.getOrSet(CACHE_KEYS.tmdbWatchProviders(media, id), CACHE_TTL.watchProviders, () =>
      this.get<TmdbWatchProviders>(`/${media}/${id}/watch/providers`),
    );
  }

  /** A film's or show's details with its credits, as TMDB sends them. Cached for a week. */
  titleDetails<T extends TmdbDetails>(media: TmdbMedia, id: number): Promise<T> {
    return this.details<T>(media, id);
  }

  /** One season of a show with its episodes, names and lengths. Cached for a day, as airing shows add episodes. */
  season(id: number, season: number): Promise<TmdbSeason> {
    return this.cache.getOrSet(CACHE_KEYS.tmdbSeason(id, season), CACHE_TTL.browse, () =>
      this.get<TmdbSeason>(`/tv/${id}/season/${season}?language=en-US`),
    );
  }

  /** A person with every film and show they acted in or worked on. Cached for a day. */
  person(id: number): Promise<TmdbPerson> {
    return this.cache.getOrSet(CACHE_KEYS.tmdbPerson(id), CACHE_TTL.browse, () =>
      this.get<TmdbPerson>(`/person/${id}?append_to_response=combined_credits&language=en-US`),
    );
  }

  /** Posters and profile photos come from the same image host. */
  imageBase(): string {
    return this.config.get('TMDB_IMAGE_BASE_URL');
  }

  /** Small logos for the watch providers, from the same image host as posters. */
  logoBase(): string {
    return this.config.get('TMDB_IMAGE_BASE_URL').replace(/\/w\d+$/, '/w92');
  }

  private async trending<T extends TmdbDetails>(
    media: TmdbMedia,
    limit: number,
    map: (details: T) => CatalogItem | null,
  ): Promise<CatalogItem[]> {
    // Trending takes no include_adult, so X-rated titles are dropped here and again by the mapper.
    const response = await this.get<TmdbSearchResponse>(`/trending/${media}/week?language=en-US`);
    const ids = (response.results ?? [])
      .filter((result) => !isAdultTitle(result))
      .map((result) => result.id)
      .filter((id): id is number => typeof id === 'number')
      .slice(0, limit);
    // One title whose details fail to load is left out rather than losing the whole list.
    const settled = await Promise.allSettled(ids.map((id) => this.details<T>(media, id)));

    return settled
      .flatMap((outcome) => (outcome.status === 'fulfilled' && outcome.value ? [outcome.value] : []))
      .map(map)
      .filter((item): item is CatalogItem => item !== null);
  }

  /**
   * Searches and reads the hits' details. Without filters only the hits in the window are read.
   * With filters every hit up to the window is read, page by page, since a dropped title moves
   * the rest up; details are cached for a week, so later pages mostly reuse them.
   */
  private async search<T extends TmdbDetails>(
    media: TmdbMedia,
    query: string,
    { limit, offset }: Window,
    filters: CatalogFilters,
    map: (details: T) => CatalogItem | null,
  ): Promise<CatalogItem[]> {
    const year = exactYear(filters);
    const end = offset + limit;

    if (!hasFilters(filters)) {
      const ids = await this.searchIds(media, query, year, end);
      const details = await Promise.all(ids.slice(offset, end).map((id) => this.details<T>(media, id)));

      return details.map(map).filter((item): item is CatalogItem => item !== null);
    }

    const kept: CatalogItem[] = [];

    for (let page = 1; page <= TMDB_FILTERED_PAGES && kept.length < end; page += 1) {
      const { ids, last } = await this.searchPage(media, query, year, page);
      const details = await Promise.all(ids.map((id) => this.details<T>(media, id)));

      kept.push(
        ...details
          .filter((entry) => passesTmdbFilters(entry, filters))
          .map(map)
          .filter((item): item is CatalogItem => item !== null && yearInRange(item.year, filters)),
      );

      if (last) {
        break;
      }
    }

    return kept.slice(offset, end);
  }

  /** The first `count` hit ids that have a year, read from as many search pages as that takes. */
  private async searchIds(media: TmdbMedia, query: string, year: number | undefined, count: number): Promise<number[]> {
    const ids: number[] = [];

    for (let page = 1; page <= TMDB_MAX_PAGES && ids.length < count; page += 1) {
      const result = await this.searchPage(media, query, year, page);

      ids.push(...result.ids);

      if (result.last) {
        break;
      }
    }

    return ids.slice(0, count);
  }

  /** One page of search hits with a year, and whether TMDB has more pages. Cached like searches. */
  private searchPage(
    media: TmdbMedia,
    query: string,
    year: number | undefined,
    page: number,
  ): Promise<{ ids: number[]; last: boolean }> {
    const ttl = ({ ids }: { ids: number[] }): number => (ids.length ? CACHE_TTL.search : CACHE_TTL.emptySearch);

    return this.cache.getOrSet(CACHE_KEYS.tmdbSearchPage(media, query, year, page), ttl, async () => {
      const params = new URLSearchParams({ query, include_adult: 'false', language: 'en-US', page: String(page) });

      if (year !== undefined) {
        params.set(media === 'movie' ? 'primary_release_year' : 'first_air_date_year', String(year));
      }

      const response = await this.get<TmdbSearchResponse>(`/search/${media}?${params.toString()}`);
      const results = response.results ?? [];
      const ids = results
        .filter(
          (result) =>
            typeof result.id === 'number' &&
            !isAdultTitle(result) &&
            yearOf(result.release_date ?? result.first_air_date) !== null,
        )
        .map((result) => result.id as number);

      return { ids, last: !results.length || page >= (response.total_pages ?? page) };
    });
  }

  private details<T>(media: TmdbMedia, id: number): Promise<T> {
    return this.cache.getOrSet(CACHE_KEYS.tmdbDetails(media, id), CACHE_TTL.details, () =>
      this.get<T>(`/${media}/${id}?append_to_response=credits&language=en-US`),
    );
  }

  private get<T>(path: string): Promise<T> {
    return this.http.getJson<T>({
      source: 'tmdb',
      url: `${this.config.get('TMDB_BASE_URL')}${path}`,
      headers: { Authorization: `Bearer ${this.config.get('TMDB_READ_ACCESS_TOKEN')}` },
    });
  }
}
