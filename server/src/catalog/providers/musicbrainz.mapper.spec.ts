import { MB_RECORDING_SEARCH, MB_RELEASE_SEARCH, REC_ESSENCE, RG_MADE_IN_LAGOS } from '../../../test/fixtures.js';
import { artistName, mapMbAlbums, mapMbTracks } from './musicbrainz.mapper.js';

const COVERS = 'https://coverartarchive.org';

describe('artistName', () => {
  it('joins credits with their join phrases', () => {
    expect(artistName([{ name: 'Wizkid', joinphrase: ' feat. ' }, { name: 'Tems' }])).toBe('Wizkid feat. Tems');
  });
});

describe('mapMbAlbums', () => {
  it('folds editions into one album and keeps the best-ranked one', () => {
    expect(mapMbAlbums(MB_RELEASE_SEARCH.releases, COVERS, 10)).toEqual([
      {
        id: `mba_${RG_MADE_IN_LAGOS}`,
        kind: 'album',
        title: 'Made in Lagos',
        creator: 'Wizkid',
        year: 2020,
        genres: ['Afrobeats', 'Afropop'],
        country: 'NG',
        detail: '14 tracks',
        imageUrl: `${COVERS}/release-group/${RG_MADE_IN_LAGOS}/front-250`,
        source: 'musicbrainz',
      },
    ]);
  });

  it('keeps ids within the app limit of 40 characters', () => {
    expect(mapMbAlbums(MB_RELEASE_SEARCH.releases, COVERS, 10)[0].id.length).toBeLessThanOrEqual(40);
  });
});

describe('mapMbTracks', () => {
  it('lists a song once, with its original album and length', () => {
    const tracks = mapMbTracks(MB_RECORDING_SEARCH.recordings, COVERS, 10);

    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toEqual(
      expect.objectContaining({
        id: `mbt_${REC_ESSENCE}`,
        creator: 'Wizkid feat. Tems',
        album: 'Made in Lagos',
        detail: '4:08',
        year: 2020,
      }),
    );
    // Its album came out worldwide (XW), which names no country.
    expect(tracks[0]).not.toHaveProperty('country');
  });

  it('stops at the limit', () => {
    const many = Array.from({ length: 5 }, (_, index) => ({
      ...MB_RECORDING_SEARCH.recordings[0],
      id: `9c8b7a6d-1234-4567-89ab-cdef0123450${index}`,
      title: `Song ${index}`,
    }));

    expect(mapMbTracks(many, COVERS, 3)).toHaveLength(3);
  });
});
