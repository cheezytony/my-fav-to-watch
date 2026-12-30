import type { FormRequest, JsonRequest } from '../src/common/http/http-client.js';
import { UpstreamError } from '../src/common/http/http-client.js';
import { browseFixture } from './browse-fixtures.js';

export const RG_FALLOUT_OST = '0a1b2c3d-1111-4222-8333-444455556666';
export const RG_MADE_IN_LAGOS = '5f2e7d4c-aaaa-4bbb-8ccc-ddddeeeeffff';
export const REC_ESSENCE = '9c8b7a6d-1234-4567-89ab-cdef01234567';
export const REC_ESSENCE_LIVE = '9c8b7a6d-1234-4567-89ab-cdef0123456a';

export const TMDB_MOVIE_SEARCH = {
  results: [
    { id: 353081, title: 'Mission: Impossible - Fallout', release_date: '2018-07-13' },
    { id: 954, title: 'Mission: Impossible', release_date: '1996-05-22' },
    { id: 999999, title: 'Mission: Impossible 9', release_date: '' },
    // X-rated titles: one flagged in the search answer, one only in its details. Neither may reach the catalog.
    { id: 777001, title: 'Mission: Explicit', release_date: '2019-01-01', adult: true },
    { id: 777002, title: 'Mission: Unrated', release_date: '2020-01-01' },
  ],
};

export const TMDB_MOVIE_DETAILS: Record<number, object> = {
  353081: {
    id: 353081,
    title: 'Mission: Impossible - Fallout',
    release_date: '2018-07-13',
    runtime: 147,
    genres: [{ name: 'Action' }, { name: 'Thriller' }],
    poster_path: '/AkJQpZp9WoNdj7pLYSj1L0RcMMN.jpg',
    origin_country: ['US'],
    credits: {
      cast: [
        { name: 'Henry Cavill', order: 1 },
        { name: 'Tom Cruise', order: 0 },
        { name: 'Ving Rhames', order: 2 },
        { name: 'Simon Pegg', order: 3 },
      ],
      crew: [
        { name: 'Christopher McQuarrie', job: 'Director' },
        { name: 'Lorne Balfe', job: 'Original Music Composer' },
      ],
    },
  },
  954: {
    id: 954,
    title: 'Mission: Impossible',
    release_date: '1996-05-22',
    runtime: 110,
    genres: [{ name: 'Action' }, { name: 'Adventure' }],
    poster_path: null,
    production_countries: [{ iso_3166_1: 'US' }, { iso_3166_1: 'GB' }],
    credits: { cast: [{ name: 'Tom Cruise', order: 0 }], crew: [{ name: 'Brian De Palma', job: 'Director' }] },
  },
  777001: {
    id: 777001,
    adult: true,
    title: 'Mission: Explicit',
    release_date: '2019-01-01',
    genres: [{ name: 'Action' }],
  },
  777002: {
    id: 777002,
    adult: true,
    title: 'Mission: Unrated',
    release_date: '2020-01-01',
    genres: [{ name: 'Action' }],
  },
};

export const TMDB_TV_SEARCH = { results: [{ id: 95396, name: 'Severance', first_air_date: '2022-02-17' }] };

/**
 * What a search starting "spirit" finds: anime (animated and Japanese) beside animation from
 * elsewhere and a live-action Japanese title, so the anime category has something to leave out.
 */
export const TMDB_ANIME_MOVIE_SEARCH = {
  results: [
    { id: 9023, title: 'Spirit: Stallion of the Cimarron', release_date: '2002-05-24' },
    { id: 129, title: 'Spirited Away', release_date: '2001-07-20' },
    { id: 670, title: 'Spirit of Tokyo', release_date: '2003-11-01' },
  ],
};

export const TMDB_ANIME_TV_SEARCH = {
  results: [
    { id: 209867, name: "Frieren: Beyond Journey's End", first_air_date: '2023-09-29' },
    { id: 72720, name: 'Spirit Riding Free', first_air_date: '2017-05-05' },
  ],
};

export const TMDB_ANIME_MOVIE_DETAILS: Record<number, object> = {
  129: {
    id: 129,
    title: 'Spirited Away',
    release_date: '2001-07-20',
    runtime: 125,
    original_language: 'ja',
    genres: [
      { id: 16, name: 'Animation' },
      { id: 10751, name: 'Family' },
      { id: 14, name: 'Fantasy' },
    ],
    origin_country: ['JP'],
    credits: {
      cast: [{ id: 19587, name: 'Rumi Hiiragi', order: 0 }],
      crew: [{ name: 'Hayao Miyazaki', job: 'Director' }],
    },
  },
  9023: {
    id: 9023,
    title: 'Spirit: Stallion of the Cimarron',
    release_date: '2002-05-24',
    runtime: 83,
    original_language: 'en',
    genres: [
      { id: 16, name: 'Animation' },
      { id: 12, name: 'Adventure' },
    ],
    origin_country: ['US'],
    credits: { cast: [{ name: 'Matt Damon', order: 0 }], crew: [{ name: 'Kelly Asbury', job: 'Director' }] },
  },
  670: {
    id: 670,
    title: 'Spirit of Tokyo',
    release_date: '2003-11-01',
    runtime: 101,
    original_language: 'ja',
    genres: [{ id: 18, name: 'Drama' }],
    origin_country: ['JP'],
    credits: { cast: [], crew: [] },
  },
};

export const TMDB_ANIME_TV_DETAILS: Record<number, object> = {
  209867: {
    id: 209867,
    name: "Frieren: Beyond Journey's End",
    first_air_date: '2023-09-29',
    number_of_seasons: 1,
    // No origin country: the language alone says it is Japanese.
    original_language: 'ja',
    networks: [{ name: 'Nippon TV' }],
    genres: [
      { id: 16, name: 'Animation' },
      { id: 10759, name: 'Action & Adventure' },
    ],
    credits: { cast: [{ name: 'Atsumi Tanezaki', order: 0 }] },
  },
  72720: {
    id: 72720,
    name: 'Spirit Riding Free',
    first_air_date: '2017-05-05',
    number_of_seasons: 8,
    original_language: 'en',
    networks: [{ name: 'Netflix' }],
    genres: [
      { id: 16, name: 'Animation' },
      { id: 10751, name: 'Family' },
    ],
    origin_country: ['US'],
    credits: { cast: [{ name: 'Amber Frank', order: 0 }] },
  },
};

export const TMDB_TV_DETAILS: Record<number, object> = {
  95396: {
    id: 95396,
    name: 'Severance',
    first_air_date: '2022-02-17',
    number_of_seasons: 2,
    episode_run_time: [50],
    seasons: [
      { season_number: 0, episode_count: 1, name: 'Specials' },
      { season_number: 1, episode_count: 3, name: 'Season 1' },
      { season_number: 2, episode_count: 3, name: 'Season 2' },
    ],
    networks: [{ name: 'Apple TV+' }],
    created_by: [{ name: 'Dan Erickson' }],
    genres: [{ name: 'Drama' }, { name: 'Mystery' }, { name: 'Sci-Fi & Fantasy' }],
    poster_path: '/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg',
    origin_country: ['US'],
    credits: {
      cast: [
        { name: 'Adam Scott', order: 0 },
        { name: 'Britt Lower', order: 1 },
      ],
    },
  },
};

/** Severance cut short for the schedule tests: season 2's last episode hasn't aired. */
export const TMDB_TV_SEASONS: Record<string, object> = {
  '95396/1': {
    season_number: 1,
    episodes: [
      { episode_number: 1, name: 'Good News About Hell', runtime: 57, air_date: '2022-02-18' },
      { episode_number: 2, name: 'Half Loop', runtime: 55, air_date: '2022-02-18' },
      { episode_number: 3, name: 'In Perpetuity', runtime: null, air_date: '2022-02-25' },
    ],
  },
  '95396/2': {
    season_number: 2,
    episodes: [
      { episode_number: 1, name: 'Hello, Ms. Cobel', runtime: 60, air_date: '2025-01-17' },
      { episode_number: 2, name: 'Goodbye, Mrs. Selvig', runtime: 50, air_date: '2025-01-24' },
      { episode_number: 3, name: 'Who Is Alive?', runtime: 52, air_date: '2099-01-31' },
    ],
  },
};

export const MB_RELEASE_SEARCH = {
  releases: [
    {
      id: 'r1',
      title: 'Made in Lagos',
      status: 'Official',
      date: '2020-10-30',
      country: 'NG',
      'track-count': 14,
      'artist-credit': [{ name: 'Wizkid' }],
      'release-group': { id: RG_MADE_IN_LAGOS, 'primary-type': 'Album' },
      tags: [
        { name: 'afrobeats', count: 4 },
        { name: 'afropop', count: 2 },
        { name: 'nigeria', count: 1 },
      ],
    },
    {
      id: 'r2',
      title: 'Made in Lagos (Deluxe Edition)',
      status: 'Official',
      date: '2021-08-27',
      'track-count': 18,
      'artist-credit': [{ name: 'Wizkid' }],
      'release-group': { id: RG_MADE_IN_LAGOS, 'primary-type': 'Album' },
    },
    {
      id: 'r3',
      title: 'No date',
      status: 'Official',
      'artist-credit': [{ name: 'X' }],
      'release-group': { id: RG_FALLOUT_OST },
    },
  ],
};

export const MB_RECORDING_SEARCH = {
  recordings: [
    {
      id: REC_ESSENCE,
      title: 'Essence',
      length: 248_000,
      'first-release-date': '2020-10-30',
      'artist-credit': [{ name: 'Wizkid', joinphrase: ' feat. ' }, { name: 'Tems' }],
      releases: [
        {
          title: 'Essence (Remix)',
          status: 'Official',
          date: '2021-08-13',
          'release-group': { id: RG_FALLOUT_OST, 'primary-type': 'Single' },
        },
        {
          title: 'Made in Lagos',
          status: 'Official',
          date: '2020-10-30',
          country: 'XW',
          'release-group': { id: RG_MADE_IN_LAGOS, 'primary-type': 'Album' },
        },
      ],
    },
    {
      id: REC_ESSENCE_LIVE,
      title: 'Essence',
      length: 250_000,
      'first-release-date': '2021-01-01',
      'artist-credit': [{ name: 'Wizkid', joinphrase: ' feat. ' }, { name: 'Tems' }],
      releases: [],
    },
  ],
};

export type FakeRoute = (request: JsonRequest) => unknown;

/** Answers outbound calls from fixtures; set tmdbDown or musicBrainzDown to make a source fail. */
export const ITUNES_ALBUM_SEARCH = {
  resultCount: 2,
  results: [
    {
      wrapperType: 'collection',
      collectionType: 'Album',
      collectionId: 1440833098,
      artistName: 'Wizkid',
      collectionName: 'Made in Lagos',
      artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/ab/cd/ef/source/100x100bb.jpg',
      trackCount: 14,
      releaseDate: '2020-10-30T07:00:00Z',
      primaryGenreName: 'Afrobeats',
    },
    {
      wrapperType: 'collection',
      collectionType: 'Compilation',
      collectionId: 1,
      collectionName: 'Hits',
      releaseDate: '2020-01-01',
    },
  ],
};

export const ITUNES_SONG_SEARCH = {
  resultCount: 1,
  results: [
    {
      wrapperType: 'track',
      kind: 'song',
      trackId: 1440833265,
      artistName: 'Wizkid',
      collectionName: 'Made in Lagos',
      trackName: 'Essence (feat. Tems)',
      artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/ab/cd/ef/source/100x100bb.jpg',
      releaseDate: '2020-10-30T07:00:00Z',
      primaryGenreName: 'Afrobeats',
      trackTimeMillis: 248_000,
    },
  ],
};

export const TMDB_WATCH_PROVIDERS = {
  id: 954,
  results: {
    NG: {
      link: 'https://www.themoviedb.org/movie/954-mission-impossible/watch?locale=NG',
      flatrate: [
        { provider_id: 8, provider_name: 'Netflix', logo_path: '/netflix.jpg', display_priority: 2 },
        { provider_id: 55, provider_name: 'Showmax', logo_path: '/showmax.jpg', display_priority: 1 },
      ],
      rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/apple.jpg', display_priority: 3 }],
      ads: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/netflix.jpg', display_priority: 2 }],
    },
    US: {
      link: 'https://www.themoviedb.org/movie/954-mission-impossible/watch?locale=US',
      flatrate: [{ provider_id: 9, provider_name: 'Amazon Prime Video', logo_path: '/prime.jpg', display_priority: 1 }],
    },
  },
};

export const DEEZER_TRACK_SEARCH = {
  data: [
    { title: 'Essence (feat. Tems)', link: 'https://www.deezer.com/track/1102672222', artist: { name: 'Wizkid' } },
  ],
};

export const DEEZER_ALBUM_SEARCH = {
  data: [{ title: 'Made In Lagos', link: 'javascript:alert(1)', artist: { name: 'Wizkid' } }],
};

export const SPOTIFY_TRACK_SEARCH = {
  tracks: {
    items: [
      {
        name: 'Essence',
        artists: [{ name: 'Someone Else' }],
        external_urls: { spotify: 'https://open.spotify.com/track/wrong' },
      },
      {
        name: 'Essence (feat. Tems)',
        artists: [{ name: 'Wizkid' }, { name: 'Tems' }],
        external_urls: { spotify: 'https://open.spotify.com/track/5FG7Tl93LdH117jEKYl3Cm' },
      },
    ],
  },
};

export class FakeHttpClient {
  readonly calls: JsonRequest[] = [];
  tmdbDown = false;
  musicBrainzDown = false;
  itunesDown = false;
  deezerDown = false;
  readonly posts: FormRequest[] = [];

  async postForm<T>(request: FormRequest): Promise<T> {
    this.posts.push(request);

    return { access_token: 'spotify-app-token', expires_in: 3600 } as T;
  }

  async getJson<T>(request: JsonRequest): Promise<T> {
    this.calls.push(request);

    const url = new URL(request.url);
    const browsed = this.isDown(request.source) ? undefined : browseFixture(request.source, url);

    if (browsed && typeof browsed === 'object' && 'notFound' in browsed) {
      throw new UpstreamError(request.source, 404, `${request.source} answered 404`);
    }

    if (browsed !== undefined) {
      return browsed as T;
    }

    if (request.source === 'tmdb') {
      if (this.tmdbDown) {
        throw new UpstreamError('tmdb', 503, 'tmdb answered 503');
      }

      return this.tmdb(
        url.pathname,
        Number(url.searchParams.get('page') ?? 1),
        url.searchParams.get('query') ?? '',
      ) as T;
    }

    if (request.source === 'deezer') {
      if (this.deezerDown) {
        throw new UpstreamError('deezer', 503, 'deezer answered 503');
      }

      return (url.pathname.endsWith('/album') ? DEEZER_ALBUM_SEARCH : DEEZER_TRACK_SEARCH) as T;
    }

    if (request.source === 'spotify') {
      return SPOTIFY_TRACK_SEARCH as T;
    }

    if (request.source === 'itunes') {
      if (this.itunesDown) {
        throw new UpstreamError('itunes', 503, 'itunes answered 503');
      }

      return (url.searchParams.get('entity') === 'album' ? ITUNES_ALBUM_SEARCH : ITUNES_SONG_SEARCH) as T;
    }

    if (this.musicBrainzDown) {
      throw new UpstreamError('musicbrainz', 502, 'musicbrainz answered 502');
    }

    return (url.pathname.endsWith('/release') ? MB_RELEASE_SEARCH : MB_RECORDING_SEARCH) as T;
  }

  private isDown(source: string): boolean {
    return (
      (source === 'tmdb' && this.tmdbDown) ||
      (source === 'musicbrainz' && this.musicBrainzDown) ||
      (source === 'itunes' && this.itunesDown) ||
      (source === 'deezer' && this.deezerDown)
    );
  }

  private tmdb(path: string, page: number, query: string): unknown {
    if (path.endsWith('/watch/providers')) {
      return TMDB_WATCH_PROVIDERS;
    }

    const season = /\/tv\/(\d+)\/season\/(\d+)$/.exec(path);

    if (season) {
      return TMDB_TV_SEASONS[`${season[1]}/${season[2]}`] ?? { episodes: [] };
    }

    const details = /\/(movie|tv)\/(\d+)$/.exec(path);

    if (details) {
      const id = Number(details[2]);

      return details[1] === 'movie'
        ? (TMDB_MOVIE_DETAILS[id] ?? TMDB_ANIME_MOVIE_DETAILS[id])
        : (TMDB_TV_DETAILS[id] ?? TMDB_ANIME_TV_DETAILS[id]);
    }

    // Every list here fits on one page, as TMDB says with total_pages.
    if (page > 1) {
      return { results: [], total_pages: 1 };
    }

    const isMovie = /\/movie(\/|$)/.test(path);

    if (query.toLowerCase().startsWith('spirit')) {
      return isMovie ? TMDB_ANIME_MOVIE_SEARCH : TMDB_ANIME_TV_SEARCH;
    }

    // Search and trending answer the same lists: /search/movie, /trending/movie/week.
    return isMovie ? TMDB_MOVIE_SEARCH : TMDB_TV_SEARCH;
  }
}
