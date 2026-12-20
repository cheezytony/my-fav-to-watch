import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { closeMatch, withoutFeatures } from '../text.js';

type DeezerArtistSearch = { data?: { name?: string; picture_medium?: string }[] };

/** Deezer's artist photos live on its image CDN; anything else is dropped. */
const DEEZER_PICTURE =
  /^https:\/\/(e-cdns-images|cdn-images)\.dzcdn\.net\/images\/artist\/[0-9a-f]{32}\/\d+x\d+-[\w-]+\.jpg$/;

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

  /** A photo of the artist with this name, or null. Cached for a week. */
  async artistPicture(name: string): Promise<string | null> {
    const { url } = await this.cache.getOrSet(
      CACHE_KEYS.serviceMatch('deezer', 'artist', name),
      CACHE_TTL.listenLinks,
      async () => {
        const params = new URLSearchParams({ q: name.slice(0, 200), limit: '5' });
        const answer = await this.http.getJson<DeezerArtistSearch>({
          source: 'deezer',
          url: `${this.config.get('DEEZER_BASE_URL')}/search/artist?${params.toString()}`,
        });
        const match = (answer.data ?? []).find((artist) => closeMatch(artist.name ?? '', name));
        const picture = match?.picture_medium ?? '';

        return { url: DEEZER_PICTURE.test(picture) ? picture : null };
      },
    );

    return url;
  }
}
