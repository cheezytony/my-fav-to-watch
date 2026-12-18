import { Inject, Injectable, Optional } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { NotFoundException, UpstreamUnavailableException } from '../../common/errors/app-exceptions.js';
import { AppLogger } from '../../common/logging/app-logger.js';
import { CATALOG_ITEM_SINK, type CatalogItemSink } from '../../media/media-items.service.js';
import type { CatalogKind } from '../catalog-item.js';
import { ItunesClient } from '../providers/itunes.client.js';
import { DeezerClient } from '../providers/deezer.client.js';
import { SpotifyClient } from '../providers/spotify.client.js';
import { TmdbClient } from '../providers/tmdb.client.js';
import { appleMusicUrl, buildListenLinks, type ExactLinks } from './listen-links.js';
import type { LinkSubject, ListenLinks, MediaLinks, WatchLinks } from './media-links.js';
import { buildWhereToWatch } from './where-to-watch.js';

type Cached<T> = { value: T; cached: boolean };

/** Catalog ids by prefix: tmm_ films, tmt_ shows, mba_ / ita_ albums, mbt_ / itt_ tracks. */
export const LINKABLE_ID = /^(tmm|tmt|mba|mbt|ita|itt)_[A-Za-z0-9-]{1,36}$/;

const KIND_BY_PREFIX: Record<string, CatalogKind> = {
  tmm: 'movie',
  tmt: 'show',
  mba: 'album',
  ita: 'album',
  mbt: 'track',
  itt: 'track',
};

export type SubjectHints = { title?: string; creator?: string };

/**
 * Where a title can be played: the music apps for an album or track, the streaming services,
 * rentals and shops for a film or show in one country. Each answer is cached whole, and the
 * provider calls behind it are cached too.
 */
@Injectable()
export class LinksService {
  constructor(
    private readonly tmdb: TmdbClient,
    private readonly itunes: ItunesClient,
    private readonly deezer: DeezerClient,
    private readonly spotify: SpotifyClient,
    private readonly cache: CacheService,
    private readonly logger: AppLogger,
    /** Saved titles. Missing when there is no database, and then the app's title and artist are used. */
    @Optional() @Inject(CATALOG_ITEM_SINK) private readonly items?: CatalogItemSink,
  ) {}

  /** The title behind an id, from the database first, else from what the app sent. */
  async subject(id: string, hints: SubjectHints = {}): Promise<LinkSubject> {
    const kind = KIND_BY_PREFIX[id.slice(0, 3)];
    const saved = await this.items?.find(id).catch(() => null);
    const title = saved?.title ?? hints.title;

    if (!LINKABLE_ID.test(id) || !kind || !title) {
      throw new NotFoundException('That title');
    }

    return { id, kind, title, creator: saved?.creator ?? hints.creator ?? '' };
  }

  async linksFor(subject: LinkSubject, region: string): Promise<Cached<MediaLinks>> {
    const { value, hit } = await this.cache.lookup<MediaLinks>(
      CACHE_KEYS.mediaLinks(subject.id, region),
      (links) => this.ttl(links),
      () =>
        subject.kind === 'movie' || subject.kind === 'show'
          ? this.watch(subject, region)
          : this.listen(subject, region),
    );

    return { value, cached: hit };
  }

  /** Exact music links keep for a week; a list made only of searches is retried within the hour. */
  private ttl(links: MediaLinks): number {
    if (links.type === 'watch') {
      return CACHE_TTL.watchProviders;
    }

    return links.links.some((link) => link.exact) ? CACHE_TTL.listenLinks : CACHE_TTL.searchLinks;
  }

  private async watch(subject: LinkSubject, region: string): Promise<WatchLinks> {
    const tmdbId = Number(subject.id.slice(4));

    try {
      const answer = await this.tmdb.watchProviders(subject.kind === 'movie' ? 'movie' : 'tv', tmdbId);

      return buildWhereToWatch(answer, subject.title, region, this.tmdb.logoBase());
    } catch (error) {
      this.logFailure('tmdb', subject.id, error);
      throw new UpstreamUnavailableException(['tmdb']);
    }
  }

  /**
   * Exact pages where a service can be matched: Apple Music from the iTunes id (MusicBrainz titles are
   * matched by name first), Deezer from its public search, Spotify when its keys are set. Each lookup
   * stands alone, so one service failing still leaves the others, and every app gets a search link.
   */
  private async listen(subject: LinkSubject, region: string): Promise<ListenLinks> {
    const kind = subject.kind === 'album' ? 'album' : 'track';
    const exact: ExactLinks = {};

    const find = async (service: keyof ExactLinks, lookup: () => Promise<string | null>): Promise<void> => {
      try {
        exact[service] = (await lookup()) ?? undefined;
      } catch (error) {
        this.logFailure(service, subject.id, error);
      }
    };

    await Promise.all([
      find('appleMusic', async () => {
        const itunesId = /^it[at]_/.test(subject.id)
          ? subject.id.slice(4)
          : await this.itunes.matchId(kind, subject.title, subject.creator);

        return itunesId ? appleMusicUrl(kind, itunesId, region) : null;
      }),
      subject.creator ? find('deezer', () => this.deezer.findUrl(kind, subject.title, subject.creator)) : null,
      subject.creator
        ? find('spotify', () => this.spotify.findUrl(kind, subject.title, subject.creator, region))
        : null,
    ]);

    return { type: 'listen', region, links: buildListenLinks(subject, region, exact) };
  }

  private logFailure(source: string, id: string, error: unknown): void {
    this.logger.warn(
      { msg: 'Could not load links', source, id, err: error instanceof Error ? error.message : String(error) },
      LinksService.name,
    );
  }
}
