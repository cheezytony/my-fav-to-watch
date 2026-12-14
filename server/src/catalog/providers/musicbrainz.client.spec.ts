import type { AppConfigService } from '../../config/app-config.service.js';
import type { HttpClient, JsonRequest } from '../../common/http/http-client.js';
import { MUSICBRAINZ_MAX_QUEUED, MusicBrainzClient } from './musicbrainz.client.js';

const GAP_MS = 60;

const config = {
  get: (key: string): string =>
    ({
      MUSICBRAINZ_BASE_URL: 'https://mb.test/ws/2',
      MUSICBRAINZ_USER_AGENT: 'MyFavToWatchTest/0.0 ( test )',
      COVER_ART_BASE_URL: 'https://caa.test',
    })[key] ?? '',
} as unknown as AppConfigService;

describe('MusicBrainzClient', () => {
  it('spaces calls out and sends the user agent and a safe query', async () => {
    const calls: { at: number; request: JsonRequest }[] = [];
    const http = {
      getJson: async (request: JsonRequest): Promise<unknown> => {
        calls.push({ at: Date.now(), request });

        return { releases: [], recordings: [] };
      },
    } as unknown as HttpClient;
    const client = new MusicBrainzClient(http, config, GAP_MS);

    await Promise.all([
      client.searchAlbums('made in lagos', 5),
      client.searchTracks('essence', 5),
      client.searchTracks('ojuelegba', 5),
    ]);

    expect(calls).toHaveLength(3);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(GAP_MS - 5);
    expect(calls[2].at - calls[1].at).toBeGreaterThanOrEqual(GAP_MS - 5);
    expect(calls[0].request.headers).toEqual({ 'User-Agent': 'MyFavToWatchTest/0.0 ( test )' });

    const url = new URL(calls[0].request.url);

    expect(url.pathname).toBe('/ws/2/release');
    expect(url.searchParams.get('query')).toBe(
      '(release:(made in lagos~1) OR artist:(made in lagos~1)) AND primarytype:(album OR ep) AND status:official',
    );
    expect(url.searchParams.get('limit')).toBe('20');
  });

  it('keeps going after a failed call', async () => {
    let first = true;
    const http = {
      getJson: async (): Promise<unknown> => {
        if (first) {
          first = false;
          throw new Error('boom');
        }

        return { recordings: [] };
      },
    } as unknown as HttpClient;
    const client = new MusicBrainzClient(http, config, 0);

    await expect(client.searchTracks('a song', 5)).rejects.toThrow('boom');
    await expect(client.searchTracks('a song', 5)).resolves.toEqual([]);
  });

  it('reports MusicBrainz as busy instead of queueing searches for seconds', async () => {
    const http = { getJson: async (): Promise<unknown> => ({ recordings: [] }) } as unknown as HttpClient;
    const client = new MusicBrainzClient(http, config, 20);
    const searches = Array.from({ length: MUSICBRAINZ_MAX_QUEUED + 2 }, (_, index) =>
      client.searchTracks(`song ${index}`, 5),
    );
    const outcomes = await Promise.allSettled(searches);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(MUSICBRAINZ_MAX_QUEUED);
    expect(outcomes.at(-1)).toEqual(
      expect.objectContaining({ status: 'rejected', reason: expect.objectContaining({ status: 429 }) }),
    );
    await expect(client.searchTracks('later', 5)).resolves.toEqual([]);
  });
});
