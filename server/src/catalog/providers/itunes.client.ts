import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { anyGenreMatches, type CatalogFilters, yearInRange } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { mapItunesAlbums, mapItunesTracks } from './itunes.mapper.js';
import type { ItunesResult, ItunesSearch } from './itunes.types.js';
import { closeMatch, normalize } from '../text.js';

/** The most results the iTunes Search API returns for one search. */
const ITUNES_MAX_RESULTS = 200;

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
      CACHE_KEYS.serviceMatch('itunes', kind, `${normalize(title)}|${normalize(creator)}`),
      CACHE_TTL.listenLinks,
      async () => {
        const term = `${title} ${creator}`.slice(0, 200);
        const items = kind === 'album' ? await this.searchAlbums(term, 5) : await this.searchTracks(term, 5);
        const match = items.find((item) => closeMatch(item.title, title) && closeMatch(item.creator, creator));

        return { id: match ? match.id.slice(4) : null };
      },
    );

    return id;
  }

  /** Albums matching the query, `limit` of them from `offset` on, after the filters. */
  async searchAlbums(query: string, limit: number, filters: CatalogFilters = {}, offset = 0): Promise<CatalogItem[]> {
    const response = await this.search(query, 'album', offset + limit);

    return this.keep(mapItunesAlbums(response.results ?? []), { limit, offset }, filters);
  }

  /** Tracks matching the query, `limit` of them from `offset` on, after the filters. */
  async searchTracks(query: string, limit: number, filters: CatalogFilters = {}, offset = 0): Promise<CatalogItem[]> {
    const response = await this.search(query, 'song', offset + limit);

    return this.keep(mapItunesTracks(response.results ?? []), { limit, offset }, filters);
  }

  /**
   * Everything iTunes holds under one id: an artist with their albums (entity album), an album with
   * its songs (entity song), or a single song. The first result is the thing the id names.
   */
  async lookup(id: string, entity?: 'album' | 'song'): Promise<ItunesResult[]> {
    const params = new URLSearchParams({ id, ...(entity ? { entity, limit: String(ITUNES_MAX_RESULTS) } : {}) });
    const response = await this.http.getJson<ItunesSearch>({
      source: 'itunes',
      url: `${this.config.get('ITUNES_BASE_URL')}/lookup?${params.toString()}`,
    });

    return response.results ?? [];
  }

  /** The iTunes id of the artist with this name, or null when none matches closely. Cached for a week. */
  async matchArtistId(name: string): Promise<string | null> {
    const { id } = await this.cache.getOrSet(
      CACHE_KEYS.serviceMatch('itunes', 'artist', normalize(name)),
      CACHE_TTL.listenLinks,
      async () => {
        const params = new URLSearchParams({
          term: name.slice(0, 200),
          entity: 'musicArtist',
          media: 'music',
          limit: '5',
        });
        const response = await this.http.getJson<ItunesSearch>({
          source: 'itunes',
          url: `${this.config.get('ITUNES_BASE_URL')}/search?${params.toString()}`,
        });
        const match = (response.results ?? []).find(
          (result) => result.artistId && closeMatch(result.artistName ?? '', name),
        );

        return { id: match?.artistId ? String(match.artistId) : null };
      },
    );

    return id;
  }

  /**
   * The iTunes id of the artist named exactly this, or null. Stricter than matchArtistId, since a
   * featured name ("Tems") can sit inside many others. Cached for a week.
   */
  async exactArtistId(name: string): Promise<string | null> {
    const { id } = await this.cache.getOrSet(
      CACHE_KEYS.serviceMatch('itunes', 'artist-exact', normalize(name)),
      CACHE_TTL.listenLinks,
      async () => {
        const params = new URLSearchParams({
          term: name.slice(0, 200),
          entity: 'musicArtist',
          media: 'music',
          limit: '10',
        });
        const response = await this.http.getJson<ItunesSearch>({
          source: 'itunes',
          url: `${this.config.get('ITUNES_BASE_URL')}/search?${params.toString()}`,
        });
        const match = (response.results ?? []).find(
          (result) => result.artistId && normalize(result.artistName ?? '') === normalize(name),
        );

        return { id: match?.artistId ? String(match.artistId) : null };
      },
    );

    return id;
  }

  /** iTunes has no offset, so a later page asks for everything up to its end and keeps the tail. */
  private search(term: string, entity: 'album' | 'song', count: number): Promise<ItunesSearch> {
    // Ask for more when filtering afterwards may drop some.
    const params = new URLSearchParams({
      term,
      entity,
      media: 'music',
      limit: String(Math.min(count * 3, ITUNES_MAX_RESULTS)),
    });

    return this.http.getJson<ItunesSearch>({
      source: 'itunes',
      url: `${this.config.get('ITUNES_BASE_URL')}/search?${params.toString()}`,
    });
  }

  private keep(
    items: CatalogItem[],
    { limit, offset }: { limit: number; offset: number },
    filters: CatalogFilters,
  ): CatalogItem[] {
    return items
      .filter((item) => yearInRange(item.year, filters) && anyGenreMatches(item.genres, filters))
      .slice(offset, offset + limit);
  }
}
