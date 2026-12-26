import { itunesArtistNames } from './itunes-credits.js';

describe('iTunes artist names', () => {
  it('takes featured artists from the track name', () => {
    expect(itunesArtistNames('Wizkid', 'Essence (feat. Tems)')).toEqual({
      leadText: 'Wizkid',
      lead: ['Wizkid'],
      featured: ['Tems'],
    });
  });

  it('splits lead and featured artists out of the artist name', () => {
    expect(itunesArtistNames('Wizkid, Burna Boy feat. Tems & Justin Bieber', 'Song')).toEqual({
      leadText: 'Wizkid, Burna Boy',
      lead: ['Wizkid', 'Burna Boy'],
      featured: ['Tems', 'Justin Bieber'],
    });
    expect(itunesArtistNames('Drake x Future', 'Life Is Good [with Wizkid]').featured).toEqual(['Wizkid']);
    expect(itunesArtistNames('Drake x Future', 'Life Is Good').lead).toEqual(['Drake', 'Future']);
  });

  it('names each artist once, and leaves "and" inside a band name alone', () => {
    expect(itunesArtistNames('Florence and the Machine feat. Tems', 'Song (feat. TEMS)')).toEqual({
      leadText: 'Florence and the Machine',
      lead: ['Florence and the Machine'],
      featured: ['Tems'],
    });
  });

  it('has a single name for a song with one artist', () => {
    expect(itunesArtistNames('Wizkid', 'Ginger Me')).toEqual({ leadText: 'Wizkid', lead: ['Wizkid'], featured: [] });
  });
});
