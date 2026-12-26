/** Fixtures for title, person and artist pages. Kept apart from search fixtures so either can change alone. */
/** The same ids as the search fixtures, repeated here because fixtures.ts imports this file. */
const RG_MADE_IN_LAGOS = '5f2e7d4c-aaaa-4bbb-8ccc-ddddeeeeffff';
const REC_ESSENCE = '9c8b7a6d-1234-4567-89ab-cdef01234567';

export const ARTIST_WIZKID = '1fd51a8e-8b2a-4b31-a4c5-111122223333';
export const ARTIST_TEMS = '2ae62b9f-9c3b-4c42-b5d6-444455556666';
export const RG_MORE_LOVE = '3bf73c0a-ad4c-4d53-86e7-777788889999';
export const RG_ESSENCE_SINGLE = '4c084d1b-be5d-4e64-97f8-aaaabbbbcccc';
export const RG_HITS = '5d195e2c-cf6e-4f75-a809-ddddeeeeffff';
export const RG_LIVE = '6e2a6f3d-d07f-4086-b91a-000011112222';
export const REC_GHETTO_LOVE = '7f3b704e-e180-4197-8c2b-333344445555';
export const REC_TRUE_LOVE = '804c815f-f291-42a8-9d3c-666677778888';
export const DEEZER_WIZKID_PICTURE =
  'https://e-cdns-images.dzcdn.net/images/artist/0123456789abcdef0123456789abcdef/250x250-000000-80-0-0.jpg';

const wizkid = { name: 'Wizkid', artist: { id: ARTIST_WIZKID, name: 'Wizkid' } };

export const TMDB_INCEPTION = {
  id: 27205,
  title: 'Inception',
  release_date: '2010-07-15',
  runtime: 148,
  genres: [{ name: 'Action' }, { name: 'Science Fiction' }],
  poster_path: '/inception.jpg',
  origin_country: ['US'],
  credits: {
    cast: [
      { id: 24045, name: 'Joseph Gordon-Levitt', order: 1, character: 'Arthur' },
      { id: 6193, name: 'Leonardo DiCaprio', order: 0, character: 'Dom Cobb' },
      { name: 'No id', order: 2 },
    ],
    crew: [
      { id: 525, name: 'Christopher Nolan', job: 'Director' },
      { id: 525, name: 'Christopher Nolan', job: 'Writer' },
    ],
  },
};

export const TMDB_ADULT_MOVIE = { id: 777001, adult: true, title: 'Adult film', release_date: '2001-01-01' };

export const TMDB_THRONES = {
  id: 1399,
  name: 'Game of Thrones',
  first_air_date: '2011-04-17',
  number_of_seasons: 8,
  networks: [{ name: 'HBO' }],
  created_by: [
    { id: 9813, name: 'David Benioff' },
    { id: 228068, name: 'D. B. Weiss' },
  ],
  genres: [{ name: 'Drama' }],
  poster_path: '/got.jpg',
  origin_country: ['US'],
  credits: { cast: [{ id: 22970, name: 'Peter Dinklage', order: 0, character: 'Tyrion Lannister' }] },
};

export const TMDB_DICAPRIO = {
  id: 6193,
  name: 'Leonardo DiCaprio',
  known_for_department: 'Acting',
  profile_path: '/leo.jpg',
  birthday: '1974-11-11',
  place_of_birth: 'Los Angeles, California, USA',
  combined_credits: {
    cast: [
      {
        id: 27205,
        media_type: 'movie',
        title: 'Inception',
        release_date: '2010-07-15',
        poster_path: '/inception.jpg',
        character: 'Dom Cobb',
        popularity: 80,
      },
      {
        id: 597,
        media_type: 'movie',
        title: 'Titanic',
        release_date: '1997-11-18',
        poster_path: '/titanic.jpg',
        character: 'Jack Dawson',
        popularity: 90,
      },
      {
        id: 1100,
        media_type: 'tv',
        name: 'Late Night',
        first_air_date: '2014-02-17',
        character: 'Self',
        popularity: 99,
        genre_ids: [10767],
      },
      { id: 777001, media_type: 'movie', title: 'Adult film', release_date: '2001-01-01', adult: true, popularity: 95 },
      { id: 9999, media_type: 'movie', title: 'Untitled project', release_date: '', popularity: 70 },
      {
        id: 4500,
        media_type: 'tv',
        name: 'The Oscars',
        first_air_date: '1953-03-19',
        character: 'Self - Nominee',
        popularity: 98,
      },
      {
        id: 4000,
        media_type: 'tv',
        name: 'Growing Pains',
        first_air_date: '1985-09-24',
        character: 'Luke Brower',
        popularity: 20,
        origin_country: ['US'],
      },
      {
        id: 4000,
        media_type: 'tv',
        name: 'Growing Pains',
        first_air_date: '1985-09-24',
        character: 'Luke',
        popularity: 20,
      },
    ],
    crew: [
      { id: 27205, media_type: 'movie', title: 'Inception', release_date: '2010-07-15', job: 'Thanks', popularity: 80 },
      {
        id: 64690,
        media_type: 'movie',
        title: 'The Revenant',
        release_date: '2015-12-25',
        job: 'Producer',
        popularity: 40,
      },
      {
        id: 64690,
        media_type: 'movie',
        title: 'The Revenant',
        release_date: '2015-12-25',
        job: 'Executive Producer',
        popularity: 40,
      },
    ],
  },
};

export const TMDB_ADULT_PERSON = { id: 777, name: 'Adult performer', adult: true, combined_credits: { cast: [] } };

const track = (id: string, position: number, title: string, length: number, credit = [wizkid]): object => ({
  id: `t${position}`,
  position,
  title,
  length,
  'artist-credit': credit,
  recording: { id, title, length, 'first-release-date': '2020-10-30' },
});

export const MB_MADE_IN_LAGOS_RELEASES = {
  releases: [
    {
      id: 'deluxe',
      title: 'Made in Lagos (Deluxe Edition)',
      status: 'Official',
      date: '2021-08-27',
      'release-group': {
        id: RG_MADE_IN_LAGOS,
        title: 'Made in Lagos',
        'primary-type': 'Album',
        'first-release-date': '2020-10-30',
        'artist-credit': [wizkid],
      },
      'artist-credit': [wizkid],
      media: [{ position: 1, tracks: [track(REC_TRUE_LOVE, 1, 'True Love', 200_000)] }],
    },
    {
      id: 'standard',
      title: 'Made in Lagos',
      status: 'Official',
      date: '2020-10-30',
      country: 'NG',
      'release-group': {
        id: RG_MADE_IN_LAGOS,
        title: 'Made in Lagos',
        'primary-type': 'Album',
        'first-release-date': '2020-10-30',
        'artist-credit': [wizkid],
      },
      'artist-credit': [wizkid],
      media: [
        { position: 1, tracks: [track(REC_TRUE_LOVE, 1, 'True Love', 200_000)] },
        {
          position: 2,
          tracks: [
            track(REC_ESSENCE, 1, 'Essence', 248_000, [
              { ...wizkid, joinphrase: ' feat. ' } as never,
              { name: 'Tems', artist: { id: ARTIST_TEMS, name: 'Tems' } } as never,
            ]),
            track(REC_GHETTO_LOVE, 2, 'Ghetto Love', 190_000),
          ],
        },
      ],
    },
  ],
};

export const MB_ESSENCE_RECORDING = {
  id: REC_ESSENCE,
  title: 'Essence',
  length: 248_000,
  'first-release-date': '2020-10-30',
  tags: [{ name: 'afrobeats', count: 2 }],
  'artist-credit': [
    { ...wizkid, joinphrase: ' feat. ' },
    { name: 'Tems', artist: { id: ARTIST_TEMS, name: 'Tems' } },
  ],
  releases: [
    {
      title: 'Made in Lagos',
      status: 'Official',
      date: '2020-10-30',
      country: 'NG',
      'release-group': { id: RG_MADE_IN_LAGOS, title: 'Made in Lagos', 'primary-type': 'Album' },
    },
  ],
};

export const MB_WIZKID = {
  id: ARTIST_WIZKID,
  name: 'Wizkid',
  type: 'Person',
  country: 'NG',
  'life-span': { begin: '2009' },
  genres: [
    { name: 'afrobeats', count: 5 },
    { name: 'afropop', count: 2 },
  ],
};

export const MB_WIZKID_GROUPS = {
  'release-group-count': 6,
  'release-groups': [
    {
      id: RG_MADE_IN_LAGOS,
      title: 'Made in Lagos',
      'primary-type': 'Album',
      'secondary-types': [],
      'first-release-date': '2020-10-30',
      'artist-credit': [wizkid],
    },
    {
      id: RG_MORE_LOVE,
      title: 'More Love, Less Ego',
      'primary-type': 'Album',
      'secondary-types': [],
      'first-release-date': '2022-11-11',
      'artist-credit': [wizkid],
    },
    {
      id: RG_ESSENCE_SINGLE,
      title: 'Essence',
      'primary-type': 'Single',
      'secondary-types': [],
      'first-release-date': '2021-04-09',
      'artist-credit': [wizkid],
    },
    {
      id: RG_HITS,
      title: 'Greatest Hits',
      'primary-type': 'Album',
      'secondary-types': ['Compilation'],
      'first-release-date': '2023-01-01',
    },
    {
      id: RG_LIVE,
      title: 'Live in London',
      'primary-type': 'Album',
      'secondary-types': ['Live'],
      'first-release-date': '2019-06-01',
    },
    { id: '9e5c9e5c-0000-4000-8000-000000000000', title: 'Coming soon', 'primary-type': 'EP', 'secondary-types': [] },
  ],
};

const collection = (collectionId: number, collectionName: string, releaseDate: string, extra: object = {}): object => ({
  wrapperType: 'collection',
  collectionType: 'Album',
  collectionId,
  artistId: 464296,
  artistName: 'Wizkid',
  collectionName,
  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/ab/cd/ef/source/100x100bb.jpg',
  releaseDate,
  primaryGenreName: 'Afrobeats',
  ...extra,
});

const song = (
  trackId: number,
  trackName: string,
  discNumber: number,
  trackNumber: number,
  artist: { artistId: number; artistName: string } = { artistId: 464296, artistName: 'Wizkid' },
): object => ({
  wrapperType: 'track',
  kind: 'song',
  trackId,
  ...artist,
  collectionId: 1440833098,
  collectionName: 'Made in Lagos',
  trackName,
  releaseDate: '2020-10-30T07:00:00Z',
  primaryGenreName: 'Afrobeats',
  trackTimeMillis: 200_000,
  discNumber,
  trackNumber,
  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/ab/cd/ef/source/100x100bb.jpg',
});

/** iTunes lookups by id: an album with its songs, one song, an artist with their albums. */
export const ITUNES_LOOKUPS: Record<string, object[]> = {
  '1440833098': [
    collection(1440833098, 'Made in Lagos', '2020-10-30T07:00:00Z', { trackCount: 3 }),
    song(1440833265, 'Essence (feat. Tems)', 1, 11),
    song(1440833100, 'Reckless', 1, 2),
    song(1440833099, 'Ginger Me', 1, 1),
  ],
  '1440833265': [song(1440833265, 'Essence (feat. Tems)', 1, 11)],
  // Two lead artists under Wizkid's id, one featured artist iTunes has, and one it doesn't.
  '1440833300': [
    song(1440833300, 'Ojuelegba (Remix) [feat. Nobody Known]', 1, 1, {
      artistId: 464296,
      artistName: 'Wizkid, Burna Boy feat. Tems',
    }),
  ],
  // A duo whose own iTunes artist is named with an ampersand.
  '1440833400': [song(1440833400, 'The Boxer', 1, 1, { artistId: 7710, artistName: 'Simon & Garfunkel' })],
  '7710': [{ wrapperType: 'artist', artistId: 7710, artistName: 'Simon & Garfunkel' }],
  '464296': [
    { wrapperType: 'artist', artistId: 464296, artistName: 'Wizkid', primaryGenreName: 'Afrobeats' },
    collection(1440833098, 'Made in Lagos', '2020-10-30T07:00:00Z'),
    collection(1, 'Essence (feat. Tems) - Single', '2021-04-09T07:00:00Z'),
    collection(2, 'Soundman, Vol. 1 - EP', '2019-12-12T07:00:00Z'),
    collection(4, 'The Way (feat. Wizkid)', '2014-01-01T07:00:00Z', { trackCount: 1 }),
    collection(3, 'Made in Lagos', '2020-10-30T07:00:00Z'),
  ],
};

export const ITUNES_ARTIST_SEARCH = {
  results: [{ wrapperType: 'artist', artistType: 'Artist', artistId: 464296, artistName: 'WizKid' }],
};

/** Artists found by exact name, for the artists a song features. */
const ITUNES_ARTISTS_BY_NAME: Record<string, object[]> = {
  tems: [
    { wrapperType: 'artist', artistType: 'Artist', artistId: 1446357227, artistName: 'Temsy' },
    { wrapperType: 'artist', artistType: 'Artist', artistId: 1446357228, artistName: 'Tems' },
  ],
  'burna boy': [{ wrapperType: 'artist', artistType: 'Artist', artistId: 470227, artistName: 'Burna Boy' }],
};

export const DEEZER_ARTIST_SEARCH = {
  data: [
    {
      name: 'Someone Else',
      picture_medium:
        'https://e-cdns-images.dzcdn.net/images/artist/ffffffffffffffffffffffffffffffff/250x250-000000-80-0-0.jpg',
    },
    { name: 'WizKid', picture_medium: DEEZER_WIZKID_PICTURE },
  ],
};

/**
 * The answer for a browse call, or undefined to let the search fixtures answer. Searches carry a
 * query; lookups and browses don't.
 */
export const browseFixture = (source: string, url: URL): unknown => {
  const path = url.pathname;

  if (source === 'tmdb') {
    const answers: Record<string, unknown> = {
      '/movie/27205': TMDB_INCEPTION,
      '/movie/777001': TMDB_ADULT_MOVIE,
      '/tv/1399': TMDB_THRONES,
      '/person/6193': TMDB_DICAPRIO,
      '/person/777': TMDB_ADULT_PERSON,
    };
    const match = Object.keys(answers).find((key) => path.endsWith(key));

    return match ? answers[match] : undefined;
  }

  if (source === 'itunes') {
    if (path.endsWith('/lookup')) {
      return { results: ITUNES_LOOKUPS[url.searchParams.get('id') ?? ''] ?? [] };
    }

    if (url.searchParams.get('entity') !== 'musicArtist') {
      return undefined;
    }

    const byName = ITUNES_ARTISTS_BY_NAME[(url.searchParams.get('term') ?? '').toLowerCase()];

    return byName
      ? { results: byName }
      : url.searchParams.get('term')?.toLowerCase().includes('wizkid')
        ? ITUNES_ARTIST_SEARCH
        : { results: [] };
  }

  if (source === 'deezer') {
    return path.endsWith('/search/artist') ? DEEZER_ARTIST_SEARCH : undefined;
  }

  if (source !== 'musicbrainz' || url.searchParams.has('query')) {
    return undefined;
  }

  if (path.endsWith('/release') && url.searchParams.get('release-group') === RG_MADE_IN_LAGOS) {
    return MB_MADE_IN_LAGOS_RELEASES;
  }

  if (path.endsWith(`/recording/${REC_ESSENCE}`)) {
    return MB_ESSENCE_RECORDING;
  }

  if (path.endsWith(`/artist/${ARTIST_WIZKID}`)) {
    return MB_WIZKID;
  }

  if (path.endsWith('/release-group') && url.searchParams.get('artist') === ARTIST_WIZKID) {
    return MB_WIZKID_GROUPS;
  }

  // Any other id is one MusicBrainz doesn't know.
  return { notFound: true };
};
