import { largerArtwork, mapItunesAlbums, mapItunesTracks } from './itunes.mapper.js';

describe('iTunes mapper', () => {
  it('asks for larger artwork and drops anything that is not https', () => {
    expect(largerArtwork('https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg')).toBe(
      'https://is1-ssl.mzstatic.com/image/thumb/a/600x600bb.jpg',
    );
    expect(largerArtwork('http://example.com/100x100bb.jpg')).toBeUndefined();
    expect(largerArtwork(undefined)).toBeUndefined();
  });

  it('keeps albums with an id, a title and a year', () => {
    const items = mapItunesAlbums([
      {
        collectionType: 'Album',
        collectionId: 7,
        collectionName: 'Made in Lagos',
        artistName: 'Wizkid',
        trackCount: 1,
        releaseDate: '2020-10-30T07:00:00Z',
      },
      { collectionType: 'Album', collectionId: 8, collectionName: 'No year' },
      { collectionType: 'Compilation', collectionId: 9, collectionName: 'Hits', releaseDate: '2020' },
    ]);

    expect(items).toEqual([
      expect.objectContaining({
        id: 'ita_7',
        title: 'Made in Lagos',
        creator: 'Wizkid',
        year: 2020,
        detail: '1 track',
        source: 'itunes',
      }),
    ]);
    expect(items[0]).not.toHaveProperty('country');
  });

  it('keeps songs only, with their album and length', () => {
    const items = mapItunesTracks([
      {
        kind: 'song',
        trackId: 3,
        trackName: 'Essence',
        collectionName: 'Made in Lagos',
        releaseDate: '2020-10-30',
        trackTimeMillis: 248_000,
      },
      { kind: 'music-video', trackId: 4, trackName: 'Essence (Video)', releaseDate: '2021' },
    ]);

    expect(items).toEqual([
      expect.objectContaining({
        id: 'itt_3',
        title: 'Essence',
        creator: 'Unknown artist',
        album: 'Made in Lagos',
        detail: '4:08',
      }),
    ]);
  });
});
