import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { type CatalogFilters, genreMatches, yearInRange } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { mapItunesAlbums, mapItunesTracks } from './itunes.mapper.js';
import type { ItunesSearch } from './itunes.types.js';
import { normalize } from '../text.js';

/** Same words, or one inside the other: "Essence" matches "Essence (feat. Tems)". */
const close = (a: string, b: string): boolean => {
  const [x, y] = [normalize(a), normalize(b)];

  return Boolean(x && y) && (x === y || x.includes(y) || y.includes(x));
};

/**
 * Albums and tracks from the iTunes Search API, the stand-in when MusicBrainz is down. It has no
 * filters of its own, so year and genre are checked on what comes back.
 */
@Injectable()
export class ItunesClient {
  constructor(
    private readonly http: HttpClient,
    private readonly config: AppConfigService,
    private readonly cache: CacheService,
  ) {}

  /**
   * The iTunes id of the same album or track, found by title and artist, or null when nothing
   * matches closely. Used to find music links for a MusicBrainz title. Cached for a week.
   */
  async matchId(kind: 'album' | 'track', title: string, creator: string): Promise<string | null> {
    const { id } = await this.cache.getOrSet(
      CACHE_KEYS.itunesMatch(kind, `${normalize(title)}|${normalize(creator)}`),
      CACHE_TTL.listenLinks,
      async () => {
        const term = `${title} ${creator}`.slice(0, 200);
        const items = kind === 'album' ? await this.searchAlbums(term, 5) : await this.searchTracks(term, 5);
        const match = items.find((item) => close(item.title, title) && close(item.creator, creator));

        return { id: match ? match.id.slice(4) : null };
      },
    );

    return id;
  }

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
