import { Injectable } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { HttpClient } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { closeMatch, withoutFeatures } from '../text.js';

type SpotifyToken = { access_token?: string; expires_in?: number };

type SpotifyItem = { name?: string; artists?: { name?: string }[]; external_urls?: { spotify?: string } };

type SpotifySearch = { albums?: { items?: SpotifyItem[] }; tracks?: { items?: SpotifyItem[] } };

/**
 * Finds the Spotify page for an album or track with Spotify's search, when SPOTIFY_CLIENT_ID and
 * SPOTIFY_CLIENT_SECRET are set. Without them it finds nothing and the app offers a Spotify search.
 * The app token lives in memory only, never in the shared cache.
 */
@Injectable()
export class SpotifyClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly cache: CacheService,
    private readonly config: AppConfigService,
  ) {}

  get isConfigured(): boolean {
    return Boolean(this.config.get('SPOTIFY_CLIENT_ID') && this.config.get('SPOTIFY_CLIENT_SECRET'));
  }

  async findUrl(kind: 'album' | 'track', title: string, creator: string, region: string): Promise<string | null> {
    if (!this.isConfigured) {
      return null;
    }

    const { url } = await this.cache.getOrSet(
      CACHE_KEYS.serviceMatch('spotify', kind, `${title}|${creator}|${region}`),
      CACHE_TTL.listenLinks,
      async () => {
        const params = new URLSearchParams({
          q: `${kind}:${withoutFeatures(title)} artist:${creator}`.slice(0, 250),
          type: kind,
          limit: '5',
          market: region,
        });
        const answer = await this.http.getJson<SpotifySearch>({
          source: 'spotify',
          url: `${this.config.get('SPOTIFY_API_BASE_URL')}/search?${params.toString()}`,
          headers: { Authorization: `Bearer ${await this.accessToken()}` },
        });
        const items = (kind === 'album' ? answer.albums?.items : answer.tracks?.items) ?? [];
        const match = items.find(
          (item) =>
            closeMatch(withoutFeatures(item.name ?? ''), withoutFeatures(title)) &&
            (item.artists ?? []).some((artist) => closeMatch(artist.name ?? '', creator)),
        );

        return { url: match?.external_urls?.spotify ?? null };
      },
    );

    return url;
  }

  /** Spotify's client-credentials token, reused until a minute before it runs out. */
  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 60_000) {
      return this.token.value;
    }

    const basic = Buffer.from(
      `${this.config.get('SPOTIFY_CLIENT_ID')}:${this.config.get('SPOTIFY_CLIENT_SECRET')}`,
    ).toString('base64');
    const answer = await this.http.postForm<SpotifyToken>({
      source: 'spotify',
      url: this.config.get('SPOTIFY_TOKEN_URL'),
      headers: { Authorization: `Basic ${basic}` },
      form: { grant_type: 'client_credentials' },
    });

    if (!answer.access_token) {
      throw new Error('spotify gave no token');
    }

    this.token = { value: answer.access_token, expiresAt: Date.now() + (answer.expires_in ?? 3600) * 1000 };

    return this.token.value;
  }
}
