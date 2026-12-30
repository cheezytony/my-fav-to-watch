import { mapMbArtistPage } from './musicbrainz-browse.mapper.js';
import { mapPersonPage, tmdbGenreNames } from './tmdb-browse.mapper.js';

describe('genres on browse pages', () => {
  it('names TMDB genre ids, splitting a show’s joined genres and keeping each name once', () => {
    expect(tmdbGenreNames([28, 10759, 878, 10765, 99999])).toEqual(['Action', 'Adventure', 'Science Fiction', 'Fantasy']);
    expect(tmdbGenreNames(undefined)).toEqual([]);
  });

  it('gives a person’s credits genres from their ids', () => {
    const page = mapPersonPage(
      {
        id: 525,
        name: 'Christopher Nolan',
        combined_credits: {
          cast: [],
          crew: [{ id: 27205, media_type: 'movie', title: 'Inception', release_date: '2010-07-15', job: 'Director', genre_ids: [28, 878], popularity: 90 }],
        },
      },
      'https://image.tmdb.org/t/p',
    );

    expect(page?.crew[0]?.item.genres).toEqual(['Action', 'Science Fiction']);
  });

  it('marks a person’s anime credits from their genre ids and language', () => {
    const page = mapPersonPage(
      {
        id: 1255,
        name: 'Kana Hanazawa',
        combined_credits: {
          cast: [
            { id: 372058, media_type: 'movie', title: 'Your Name.', release_date: '2016-08-26', genre_ids: [16, 10749], original_language: 'ja', origin_country: ['JP'], character: 'Mitsuha', popularity: 80 },
            { id: 1396, media_type: 'tv', name: 'Live Action', first_air_date: '2010-01-01', genre_ids: [18], original_language: 'ja', origin_country: ['JP'], character: 'Aoi', popularity: 40 },
          ],
          crew: [],
        },
      },
      'https://image.tmdb.org/t/p',
    );

    expect(page?.acting.map((credit) => [credit.item.id, credit.item.anime ?? false])).toEqual([
      ['tmm_372058', true],
      ['tmt_1396', false],
    ]);
  });

  it('gives an artist’s releases their top genres', () => {
    const page = mapMbArtistPage(
      { id: 'a74b1b7f-71a5-4011-9441-d0b5e4122711', name: 'Radiohead' },
      [
        {
          id: 'b1392450-e666-3926-a536-22c65f834433',
          title: 'OK Computer',
          'primary-type': 'Album',
          'first-release-date': '1997-05-21',
          genres: [
            { name: 'alternative rock', count: 12 },
            { name: 'art rock', count: 7 },
          ],
        },
      ],
      'https://coverartarchive.org',
    );

    expect(page?.albums[0]?.genres).toEqual(['Alternative Rock', 'Art Rock']);
  });
});
