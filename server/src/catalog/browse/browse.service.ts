import { Inject, Injectable, Optional } from '@nestjs/common';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache-keys.js';
import { CacheService } from '../../cache/cache.service.js';
import { NotFoundException, UpstreamUnavailableException } from '../../common/errors/app-exceptions.js';
import { UpstreamError } from '../../common/http/http-client.js';
import { AppLogger } from '../../common/logging/app-logger.js';
import { CATALOG_ITEM_SINK, type CatalogItemSink } from '../../media/media-items.service.js';
import { DeezerClient } from '../providers/deezer.client.js';
import {
  mapItunesAlbumDetails,
  mapItunesArtistPage,
  mapItunesTrackDetails,
} from '../providers/itunes-browse.mapper.js';
import { ItunesClient } from '../providers/itunes.client.js';
import { itunesArtistNames } from '../providers/itunes-credits.js';
import type { ItunesResult } from '../providers/itunes.types.js';
import { mapMbAlbumDetails, mapMbArtistPage, mapMbTrackDetails } from '../providers/musicbrainz-browse.mapper.js';
import { MusicBrainzClient } from '../providers/musicbrainz.client.js';
import type {
  MbArtist,
  MbRecording,
  MbReleaseBrowse,
  MbReleaseGroupBrowse,
  MbReleaseGroupRef,
} from '../providers/musicbrainz.types.js';
import { mapPersonPage, movieCredits, showCredits } from '../providers/tmdb-browse.mapper.js';
import { mapTmdbMovie, mapTmdbShow } from '../providers/tmdb.mapper.js';
import { TmdbClient } from '../providers/tmdb.client.js';
import { normalize } from '../text.js';
import type { TmdbMovieDetails, TmdbShowDetails } from '../providers/tmdb.types.js';
import {
  ARTIST_ID,
  type ArtistPage,
  type Browsed,
  type BrowseSource,
  type CatalogCredit,
  PERSON_ID,
  type PersonPage,
  type TitleDetails,
} from './browse.types.js';

/** Catalog title ids by prefix, as search hands them out. */
export const TITLE_ID = /^(tmm_\d{1,10}|tmt_\d{1,10}|mba_[0-9a-f-]{36}|mbt_[0-9a-f-]{36}|ita_\d{1,12}|itt_\d{1,12})$/;

/** Release groups read for one artist page at most: two browse calls. */
const MAX_RELEASE_GROUPS = 200;

const RELEASE_GROUP_PAGE = 100;

/** What the app knows about a title or artist, used to find it on iTunes when MusicBrainz is down. */
export type BrowseHints = { title?: string; creator?: string; name?: string };

type Stored<T> = { value: T; source: BrowseSource };

/** The source has no such id: a 400 or 404 from it means the id is wrong, not that it is down. */
const isMissing = (error: unknown): boolean =>
  error instanceof UpstreamError && (error.status === 404 || error.status === 400);

/**
 * The pages behind a title: who made it and what else they made. A film or show opens its
 * director, creators and cast; each person opens what they acted in and worked on. An album or
 * track opens its artists; each artist opens their albums, EPs and singles; each album opens its
 * tracklist. Music comes from MusicBrainz, or from iTunes when MusicBrainz is down. Each page is
 * cached whole.
 */
@Injectable()
export class BrowseService {
  constructor(
    private readonly tmdb: TmdbClient,
    private readonly musicBrainz: MusicBrainzClient,
    private readonly itunes: ItunesClient,
    private readonly deezer: DeezerClient,
    private readonly cache: CacheService,
    private readonly logger: AppLogger,
    /** Saved titles, to find a MusicBrainz title on iTunes by name. Missing when there is no database. */
    @Optional() @Inject(CATALOG_ITEM_SINK) private readonly items?: CatalogItemSink,
  ) {}

  /** A title with its people, and its tracklist (albums) or album (tracks). */
  title(id: string, hints: BrowseHints = {}): Promise<Browsed<TitleDetails>> {
    if (!TITLE_ID.test(id)) {
      throw new NotFoundException('That title');
    }

    return this.cached('title', id, () => this.loadTitle(id, hints), 'That title');
  }

  /** A person's films and shows, in front of and behind the camera. */
  person(id: string): Promise<Browsed<PersonPage>> {
    if (!PERSON_ID.test(id)) {
      throw new NotFoundException('That person');
    }

    return this.cached(
      'person',
      id,
      async () => ({
        value: mapPersonPage(await this.tmdb.person(Number(id.slice(4))), this.tmdb.imageBase()),
        source: 'tmdb',
      }),
      'That person',
    );
  }

  /** An artist's albums, EPs and singles. */
  artist(id: string, hints: BrowseHints = {}): Promise<Browsed<ArtistPage>> {
    if (!ARTIST_ID.test(id)) {
      throw new NotFoundException('That artist');
    }

    return this.cached('artist', id, () => this.loadArtist(id, hints), 'That artist');
  }

  /**
   * One cached page. A page from the fallback source keeps only briefly, so MusicBrainz is asked
   * again once it is back. A page the source has nothing for is a 404; a source that is down, a 502.
   */
  private async cached<T>(
    page: 'title' | 'person' | 'artist',
    id: string,
    load: () => Promise<{ value: T | null; source: BrowseSource }>,
    what: string,
  ): Promise<Browsed<T>> {
    const missing = new NotFoundException(what);
    let lookup: { value: Stored<T>; hit: boolean };

    try {
      lookup = await this.cache.lookup<Stored<T>>(
        CACHE_KEYS.browse(page, id),
        (stored) => (stored.source === 'itunes' && id.startsWith('mb') ? CACHE_TTL.emptySearch : CACHE_TTL.browse),
        async () => {
          const { value, source } = await load();

          if (value === null) {
            throw missing;
          }

          return { value, source };
        },
      );
    } catch (error) {
      if (error === missing || error instanceof NotFoundException || isMissing(error)) {
        throw missing;
      }

      if (error instanceof UpstreamError) {
        this.logger.warn(
          { msg: 'Browse source failed', page, source: error.source, status: error.status, err: error.message },
          BrowseService.name,
        );

        throw new UpstreamUnavailableException([error.source]);
      }

      throw error;
    }

    return { value: lookup.value.value, source: lookup.value.source, cached: lookup.hit };
  }

  private async loadTitle(
    id: string,
    hints: BrowseHints,
  ): Promise<{ value: TitleDetails | null; source: BrowseSource }> {
    const [prefix, key] = [id.slice(0, 3), id.slice(4)];

    switch (prefix) {
      case 'tmm':
      case 'tmt':
        return { value: await this.screenTitle(prefix === 'tmm' ? 'movie' : 'tv', Number(key)), source: 'tmdb' };
      case 'ita':
        return { value: mapItunesAlbumDetails(await this.itunes.lookup(key, 'song')), source: 'itunes' };
      case 'itt':
        return { value: await this.itunesTrack(await this.itunes.lookup(key)), source: 'itunes' };
      default:
        return this.musicTitle(id, prefix === 'mba' ? 'album' : 'track', hints);
    }
  }

  private async screenTitle(media: 'movie' | 'tv', key: number): Promise<TitleDetails | null> {
    const imageBase = this.tmdb.imageBase();

    if (media === 'movie') {
      const movie = await this.tmdb.titleDetails<TmdbMovieDetails>('movie', key);
      // The mapper leaves X-rated titles out.
      const item = mapTmdbMovie(movie ?? {}, imageBase);

      return item ? { item, people: movieCredits(movie) } : null;
    }

    const show = await this.tmdb.titleDetails<TmdbShowDetails>('tv', key);
    const item = mapTmdbShow(show ?? {}, imageBase);

    return item ? { item, people: showCredits(show) } : null;
  }

  /** An album or track from MusicBrainz, else the same one found on iTunes by title and artist. */
  private async musicTitle(
    id: string,
    kind: 'album' | 'track',
    hints: BrowseHints,
  ): Promise<{ value: TitleDetails | null; source: BrowseSource }> {
    const mbid = id.slice(4);
    const coverBase = this.musicBrainz.coverBase();

    try {
      if (kind === 'album') {
        const browse = await this.musicBrainz.lookup<MbReleaseBrowse>('release', {
          'release-group': mbid,
          inc: 'recordings+artist-credits+release-groups+tags',
          limit: '10',
        });

        return { value: mapMbAlbumDetails(mbid, browse.releases ?? [], coverBase), source: 'musicbrainz' };
      }

      const recording = await this.musicBrainz.lookup<MbRecording>(`recording/${mbid}`, {
        inc: 'artist-credits+releases+release-groups+tags',
      });

      return { value: mapMbTrackDetails(recording, coverBase), source: 'musicbrainz' };
    } catch (error) {
      if (!(error instanceof UpstreamError) || isMissing(error)) {
        throw error;
      }

      const saved = await this.items?.find(id).catch(() => null);
      const title = saved?.title ?? hints.title;
      const creator = saved?.creator ?? hints.creator;
      const match = title && creator ? await this.itunes.matchId(kind, title, creator) : null;

      if (!match) {
        throw error;
      }

      this.logger.warn({ msg: 'Title page from iTunes while MusicBrainz is down', id, kind }, BrowseService.name);

      const results = await this.itunes.lookup(match, kind === 'album' ? 'song' : undefined);

      return {
        value: kind === 'album' ? mapItunesAlbumDetails(results) : await this.itunesTrack(results),
        source: 'itunes',
      };
    }
  }

  /**
   * An iTunes song with every artist it credits. iTunes gives one artist id and one name, so the
   * names are split out ("A, B feat. C", "Song (feat. D)") and each is found by its exact name. A
   * name iTunes has no artist for is left out of the credits; the song's own artist always stays.
   */
  private async itunesTrack(results: ItunesResult[]): Promise<TitleDetails | null> {
    const details = mapItunesTrackDetails(results);
    const song = results.find((result) => result.kind === 'song');

    if (!details || !song?.artistId) {
      return details;
    }

    const ownId = String(song.artistId);
    const { leadText, lead, featured } = itunesArtistNames(song.artistName, song.trackName);

    if (lead.length + featured.length <= 1) {
      return details;
    }

    // The song's own artist, by the name iTunes keeps for its id: "Simon & Garfunkel" is one act.
    const ownName =
      lead.length > 1
        ? ((await this.itunes.lookup(ownId).catch(() => []))
            .find((result) => result.wrapperType === 'artist')
            ?.artistName?.trim() ?? null)
        : leadText;
    const names =
      ownName && normalize(ownName) === normalize(leadText) ? [leadText, ...featured] : [...lead, ...featured];
    const ids = await Promise.all(
      names.map((name) =>
        ownName && normalize(name) === normalize(ownName)
          ? Promise.resolve(ownId)
          : this.itunes.exactArtistId(name).catch(() => null),
      ),
    );
    const seen = new Set<string>();
    const people = names.flatMap((name, index): CatalogCredit[] => {
      const id = ids[index];

      if (!id || seen.has(id)) {
        return [];
      }

      seen.add(id);

      return [{ id: `itr_${id}`, name, role: 'artist' }];
    });

    if (!seen.has(ownId)) {
      people.unshift({ id: `itr_${ownId}`, name: ownName ?? leadText, role: 'artist' });
    }

    return { ...details, people };
  }

  private async loadArtist(
    id: string,
    hints: BrowseHints,
  ): Promise<{ value: ArtistPage | null; source: BrowseSource }> {
    if (id.startsWith('itr_')) {
      return {
        value: await this.withPicture(mapItunesArtistPage(await this.itunes.lookup(id.slice(4), 'album'))),
        source: 'itunes',
      };
    }

    const mbid = id.slice(4);

    try {
      const artist = await this.musicBrainz.lookup<MbArtist>(`artist/${mbid}`, { inc: 'genres' });
      const groups = await this.releaseGroups(mbid);

      return {
        value: await this.withPicture(mapMbArtistPage(artist, groups, this.musicBrainz.coverBase())),
        source: 'musicbrainz',
      };
    } catch (error) {
      if (!(error instanceof UpstreamError) || isMissing(error)) {
        throw error;
      }

      const match = hints.name ? await this.itunes.matchArtistId(hints.name) : null;

      if (!match) {
        throw error;
      }

      this.logger.warn({ msg: 'Artist page from iTunes while MusicBrainz is down', id }, BrowseService.name);

      return {
        value: await this.withPicture(mapItunesArtistPage(await this.itunes.lookup(match, 'album'))),
        source: 'itunes',
      };
    }
  }

  /** An artist's albums, EPs and singles, a page of 100 at a time, up to MAX_RELEASE_GROUPS. */
  private async releaseGroups(mbid: string): Promise<MbReleaseGroupRef[]> {
    const groups: MbReleaseGroupRef[] = [];

    while (groups.length < MAX_RELEASE_GROUPS) {
      const page = await this.musicBrainz.lookup<MbReleaseGroupBrowse>('release-group', {
        artist: mbid,
        type: 'album|ep|single',
        inc: 'artist-credits+genres',
        limit: String(RELEASE_GROUP_PAGE),
        ...(groups.length ? { offset: String(groups.length) } : {}),
      });
      const rows = page['release-groups'] ?? [];

      groups.push(...rows);

      if (rows.length < RELEASE_GROUP_PAGE || groups.length >= (page['release-group-count'] ?? 0)) {
        break;
      }
    }

    return groups;
  }

  /** Adds the artist's photo from Deezer when it has one. A failure there only leaves the photo out. */
  private async withPicture(page: ArtistPage | null): Promise<ArtistPage | null> {
    if (!page) {
      return null;
    }

    const imageUrl = await this.deezer.artistPicture(page.artist.name).catch(() => null);

    return imageUrl ? { ...page, artist: { ...page.artist, imageUrl } } : page;
  }
}
