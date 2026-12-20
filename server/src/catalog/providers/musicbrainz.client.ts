import { Inject, Injectable } from '@nestjs/common';
import { HttpClient, UpstreamError } from '../../common/http/http-client.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { type CatalogFilters, yearInRange } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { filterClauses, fuzzyQuery } from './lucene.js';
import { mapMbAlbums, mapMbTracks } from './musicbrainz.mapper.js';
import type { MbRecording, MbRecordingSearch, MbRelease, MbReleaseSearch } from './musicbrainz.types.js';

/** MusicBrainz allows one request a second per client; going faster gets every request refused. */
export const MUSICBRAINZ_MIN_INTERVAL_MS = 1_000;

/**
 * Calls allowed to wait in line. Past this a search reports MusicBrainz as busy instead of
 * making the person wait several seconds; film and show results still come back.
 */
export const MUSICBRAINZ_MAX_QUEUED = 4;

/** Rows one search call returns at most. */
const MUSICBRAINZ_PAGE_ROWS = 100;

/** Rows read for one search at most, three calls, so a deep page waits a few seconds at worst. */
const MUSICBRAINZ_MAX_ROWS = 300;

/** Answers MusicBrainz gives when it is overloaded or restarting; one more try often works. */
const RETRY_STATUSES = new Set([502, 503, 504]);

/** After MusicBrainz fails this way, searches skip it for this long and use the fallback straight away. */
export const MUSICBRAINZ_COOLDOWN_MS = 60_000;

/** Injection token for the gap between MusicBrainz calls, so tests can shorten it. */
export const MUSICBRAINZ_INTERVAL = Symbol('MUSICBRAINZ_INTERVAL');

const isBusy = (error: unknown): boolean =>
  error instanceof UpstreamError && error.status !== null && RETRY_STATUSES.has(error.status);

/** Albums and tracks from MusicBrainz, with cover art from the Cover Art Archive. */
@Injectable()
export class MusicBrainzClient {
  private queue: Promise<unknown> = Promise.resolve();
  private lastRequestAt = 0;
  private queued = 0;
  private downUntil = 0;

  constructor(
    private readonly http: HttpClient,
    private readonly config: AppConfigService,
    @Inject(MUSICBRAINZ_INTERVAL) private readonly intervalMs: number,
  ) {}

  /**
   * Albums matching the query. Filters go into the query itself: the release date, a tag for the
   * genre and the release country. Years are checked again on what comes back.
   */
  async searchAlbums(query: string, limit: number, filters: CatalogFilters = {}, offset = 0): Promise<CatalogItem[]> {
    const lucene = `${fuzzyQuery(query, 'release')} AND primarytype:(album OR ep) AND status:official${filterClauses(filters, 'date')}`;
    const end = offset + limit;
    // Editions of one album take several rows, so ask for more than needed before folding them.
    const rows = await this.rows<MbReleaseSearch, MbRelease>('release', lucene, end * 4, (page) => page.releases);
    const items = mapMbAlbums(rows, this.config.get('COVER_ART_BASE_URL'), end * 2);

    return items.filter((item) => yearInRange(item.year, filters)).slice(offset, end);
  }

  async searchTracks(query: string, limit: number, filters: CatalogFilters = {}, offset = 0): Promise<CatalogItem[]> {
    const lucene = `${fuzzyQuery(query, 'recording')} AND video:false${filterClauses(filters, 'firstreleasedate')}`;
    const end = offset + limit;
    const rows = await this.rows<MbRecordingSearch, MbRecording>('recording', lucene, end * 4, (page) => page.recordings);
    const items = mapMbTracks(rows, this.config.get('COVER_ART_BASE_URL'), end * 2);

    return items.filter((item) => yearInRange(item.year, filters)).slice(offset, end);
  }

  /**
   * The first `wanted` rows of a search, up to MUSICBRAINZ_MAX_ROWS. Rows are folded into albums
   * and tracks afterwards, so a later page re-reads the earlier rows rather than starting midway.
   */
  private async rows<P, R>(
    entity: 'release' | 'recording',
    lucene: string,
    wanted: number,
    pick: (page: P) => R[] | undefined,
  ): Promise<R[]> {
    const total = Math.min(wanted, MUSICBRAINZ_MAX_ROWS);
    const rows: R[] = [];

    while (rows.length < total) {
      const size = Math.min(total - rows.length, MUSICBRAINZ_PAGE_ROWS);
      const page = pick(await this.get<P>(entity, lucene, size, rows.length)) ?? [];

      rows.push(...page);

      if (page.length < size) {
        break;
      }
    }

    return rows;
  }

  private get<T>(entity: 'release' | 'recording', lucene: string, limit: number, offset = 0): Promise<T> {
    const params = new URLSearchParams({ query: lucene, limit: String(limit) });

    if (offset > 0) {
      params.set('offset', String(offset));
    }

    return this.request<T>(entity, params);
  }

  /**
   * A lookup or browse, such as `artist/<id>` or `release-group?artist=<id>`, in the same queue as
   * searches so the one-a-second limit holds across everything this process asks.
   */
  lookup<T>(path: string, params: Record<string, string>): Promise<T> {
    return this.request<T>(path, new URLSearchParams(params));
  }

  private request<T>(path: string, params: URLSearchParams): Promise<T> {
    params.set('fmt', 'json');

    if (Date.now() < this.downUntil) {
      return Promise.reject(new UpstreamError('musicbrainz', 503, 'musicbrainz skipped after a recent outage'));
    }

    return this.throttled(() =>
      this.withRetry(() =>
        this.http.getJson<T>({
          source: 'musicbrainz',
          url: `${this.config.get('MUSICBRAINZ_BASE_URL')}/${path}?${params.toString()}`,
          headers: { 'User-Agent': this.config.get('MUSICBRAINZ_USER_AGENT') },
        }),
      ),
    );
  }

  /** Where cover art for a release group comes from. */
  coverBase(): string {
    return this.config.get('COVER_ART_BASE_URL');
  }

  /** Tries once more after the usual gap when MusicBrainz is busy; a second failure starts the cool-down. */
  private async withRetry<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (!isBusy(error)) {
        throw error;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, this.intervalMs));
    this.lastRequestAt = Date.now();

    try {
      return await call();
    } catch (error) {
      if (isBusy(error)) {
        this.downUntil = Date.now() + MUSICBRAINZ_COOLDOWN_MS;
      }

      throw error;
    }
  }

  /** Runs calls one at a time, at least a second apart, across every request this process serves. */
  private throttled<T>(call: () => Promise<T>): Promise<T> {
    if (this.queued >= MUSICBRAINZ_MAX_QUEUED) {
      return Promise.reject(new UpstreamError('musicbrainz', 429, 'musicbrainz queue is full'));
    }

    this.queued += 1;

    const run = this.queue.then(async () => {
      const wait = this.lastRequestAt + this.intervalMs - Date.now();

      if (wait > 0) {
        await new Promise((resolve) => setTimeout(resolve, wait));
      }

      this.lastRequestAt = Date.now();

      return call();
    });

    this.queue = run
      .catch(() => undefined)
      .finally(() => {
        this.queued -= 1;
      });

    return run;
  }
}
