import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import type { CatalogItem } from '../catalog-item.js';
import { yearOf } from '../text.js';
import { mapTmdbMovie, mapTmdbShow } from './tmdb.mapper.js';
import type { TmdbMovieDetails, TmdbSearchResponse, TmdbShowDetails } from './tmdb.types.js';

type TmdbMedia = 'movie' | 'tv';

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

  async searchMovies(query: string, limit: number): Promise<CatalogItem[]> {
    const ids = await this.searchIds('movie', query, limit);
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');
    const details = await Promise.all(ids.map((id) => this.details<TmdbMovieDetails>('movie', id)));

    return details.map((movie) => mapTmdbMovie(movie, imageBase)).filter((item): item is CatalogItem => item !== null);
  }

  async searchShows(query: string, limit: number): Promise<CatalogItem[]> {
    const ids = await this.searchIds('tv', query, limit);
    const imageBase = this.config.get('TMDB_IMAGE_BASE_URL');
    const details = await Promise.all(ids.map((id) => this.details<TmdbShowDetails>('tv', id)));

    return details.map((show) => mapTmdbShow(show, imageBase)).filter((item): item is CatalogItem => item !== null);
  }

  private async searchIds(media: TmdbMedia, query: string, limit: number): Promise<number[]> {
    const params = new URLSearchParams({ query, include_adult: 'false', language: 'en-US', page: '1' });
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
