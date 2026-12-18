import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { closeMatch, withoutFeatures } from '../text.js';

type DeezerSearch = {
  data?: { title?: string; link?: string; artist?: { name?: string } }[];
};

/** Deezer's public search, no key needed. Used only to find the Deezer page for an album or track. */
@Injectable()
export class DeezerClient {
  constructor(
    private readonly http: HttpClient,
    private readonly cache: CacheService,
    private readonly config: AppConfigService,
  ) {}

  /** The Deezer link for the same album or track, or null when nothing matches closely. Cached for a week. */
  async findUrl(kind: 'album' | 'track', title: string, creator: string): Promise<string | null> {
    const { url } = await this.cache.getOrSet(
      CACHE_KEYS.serviceMatch('deezer', kind, `${title}|${creator}`),
      CACHE_TTL.listenLinks,
      async () => {
        const params = new URLSearchParams({ q: `${withoutFeatures(title)} ${creator}`.slice(0, 200), limit: '5' });
        const answer = await this.http.getJson<DeezerSearch>({
          source: 'deezer',
          url: `${this.config.get('DEEZER_BASE_URL')}/search${kind === 'album' ? '/album' : ''}?${params.toString()}`,
        });
        const match = (answer.data ?? []).find(
          (item) =>
            closeMatch(withoutFeatures(item.title ?? ''), withoutFeatures(title)) &&
            closeMatch(item.artist?.name ?? '', creator),
        );

        return { url: match?.link ?? null };
      },
    );

    return url;
  }
}
