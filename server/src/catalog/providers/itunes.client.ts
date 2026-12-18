import { Injectable } from '@nestjs/common';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { type CatalogFilters, genreMatches, yearInRange } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { mapItunesAlbums, mapItunesTracks } from './itunes.mapper.js';
import type { ItunesSearch } from './itunes.types.js';

/**
 * Albums and tracks from the iTunes Search API, the stand-in when MusicBrainz is down. It has no
 * filters of its own, so year and genre are checked on what comes back.
 */
@Injectable()
export class ItunesClient {
  constructor(
    private readonly http: HttpClient,
    private readonly config: AppConfigService,
  ) {}

  async searchAlbums(query: string, limit: number, filters: CatalogFilters = {}): Promise<CatalogItem[]> {
    const response = await this.search(query, 'album', limit);

    return this.keep(mapItunesAlbums(response.results ?? []), limit, filters);
  }

  async searchTracks(query: string, limit: number, filters: CatalogFilters = {}): Promise<CatalogItem[]> {
    const response = await this.search(query, 'song', limit);

    return this.keep(mapItunesTracks(response.results ?? []), limit, filters);
  }

  private search(term: string, entity: 'album' | 'song', limit: number): Promise<ItunesSearch> {
    // Ask for more when filtering afterwards may drop some.
    const params = new URLSearchParams({ term, entity, media: 'music', limit: String(Math.min(limit * 3, 50)) });

    return this.http.getJson<ItunesSearch>({
      source: 'itunes',
      url: `${this.config.get('ITUNES_BASE_URL')}/search?${params.toString()}`,
    });
  }

  private keep(items: CatalogItem[], limit: number, filters: CatalogFilters): CatalogItem[] {
    return items
      .filter((item) => yearInRange(item.year, filters) && (!filters.genre || genreMatches(item.genres, filters.genre)))
      .slice(0, limit);
  }
}
