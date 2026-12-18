import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { type CatalogFilters, exactYear, genreMatches, hasFilters, yearInRange } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { yearOf } from '../text.js';
import { mapTmdbMovie, mapTmdbShow, tmdbCountries } from './tmdb.mapper.js';
import type { TmdbWatchProviders } from './tmdb-watch.types.js';
import type { TmdbMovieDetails, TmdbSearchResponse, TmdbShowDetails } from './tmdb.types.js';

export type TmdbMedia = 'movie' | 'tv';

type TmdbDetails = TmdbMovieDetails | TmdbShowDetails;

/** Results TMDB returns on one search page. */
const TMDB_PAGE_SIZE = 20;

/** Genre and country are checked on every genre and country a title has, not only the ones shown. */
const passesTmdbFilters = (details: TmdbDetails, filters: CatalogFilters): boolean => {
  const genres = (details.genres ?? []).map((genre) => genre.name ?? '').filter(Boolean);

  return (
    (!filters.genre || genreMatches(genres, filters.genre)) &&
    (!filters.country || tmdbCountries(details).includes(filters.country))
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

  searchMovies(query: string, limit: number, filters: CatalogFilters = {}): Promise<CatalogItem[]> {
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');

    return this.search<TmdbMovieDetails>('movie', query, limit, filters, (movie) => mapTmdbMovie(movie, imageBase));
  }

  searchShows(query: string, limit: number, filters: CatalogFilters = {}): Promise<CatalogItem[]> {
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');

    return this.search<TmdbShowDetails>('tv', query, limit, filters, (show) => mapTmdbShow(show, imageBase));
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

  /** Small logos for the watch providers, from the same image host as posters. */
  logoBase(): string {
    return this.config.get('TMDB_IMAGE_BASE_URL').replace(/\/w\d+$/, '/w92');
  }

  private async trending<T extends TmdbDetails>(
    media: TmdbMedia,
    limit: number,
    map: (details: T) => CatalogItem | null,
  ): Promise<CatalogItem[]> {
    const response = await this.get<TmdbSearchResponse>(`/trending/${media}/week?language=en-US`);
    const ids = (response.results ?? [])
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
   * Searches, reads each hit's details and keeps those that pass the filters. With filters on,
   * the whole first page is read, so enough titles are left once the rest are dropped.
   */
  private async search<T extends TmdbDetails>(
    media: TmdbMedia,
    query: string,
    limit: number,
    filters: CatalogFilters,
    map: (details: T) => CatalogItem | null,
  ): Promise<CatalogItem[]> {
    const ids = await this.searchIds(media, query, hasFilters(filters) ? TMDB_PAGE_SIZE : limit, exactYear(filters));
    const details = await Promise.all(ids.map((id) => this.details<T>(media, id)));

    return details
      .filter((entry) => passesTmdbFilters(entry, filters))
      .map(map)
      .filter((item): item is CatalogItem => item !== null && yearInRange(item.year, filters))
      .slice(0, limit);
  }

  private async searchIds(media: TmdbMedia, query: string, limit: number, year: number | undefined): Promise<number[]> {
    const params = new URLSearchParams({ query, include_adult: 'false', language: 'en-US', page: '1' });

    if (year !== undefined) {
      params.set(media === 'movie' ? 'primary_release_year' : 'first_air_date_year', String(year));
    }

    const response = await this.get<TmdbSearchResponse>(`/search/${media}?${params.toString()}`);

    return (response.results ?? [])
      .filter(
        (result) => typeof result.id === 'number' && yearOf(result.release_date ?? result.first_air_date) !== null,
      )
      .slice(0, limit)
      .map((result) => result.id as number);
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
