import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import type { OdesliLinks } from './odesli.types.js';

/**
 * Odesli (song.link) matches an Apple Music album or song to the same one on Spotify, YouTube
 * Music, YouTube, Deezer, Boomplay and others. It allows about ten calls a minute without a key,
 * so answers are cached for a week.
 */
@Injectable()
export class OdesliClient {
  constructor(
    private readonly http: HttpClient,
    private readonly cache: CacheService,
    private readonly config: AppConfigService,
  ) {}

  /** Links for an iTunes album (collection) or song (track) id, for listeners in one country. */
  links(type: 'album' | 'song', itunesId: string, region: string): Promise<OdesliLinks> {
    return this.cache.getOrSet(CACHE_KEYS.odesliLinks(type, itunesId, region), CACHE_TTL.listenLinks, () => {
      const params = new URLSearchParams({ platform: 'itunes', type, id: itunesId, userCountry: region });

      return this.http.getJson<OdesliLinks>({
        source: 'odesli',
        url: `${this.config.get('ODESLI_BASE_URL')}/links?${params.toString()}`,
      });
    });
  }
}
