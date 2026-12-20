import {
  activeFilterCount,
  filterParams,
  genreMatches,
  genresFor,
  matchesFilters,
  MAX_FILTER_VALUES,
  MUSIC_GENRES,
  parseFilters,
  replaceExactYear,
  SCREEN_GENRES,
  toggleCountry,
  toggleGenre,
  toggleYearSpan,
} from '@/api/catalog-filters';
import type { MediaItem } from '@/types';

const item = (overrides: Partial<MediaItem>): MediaItem => ({
  id: 'item_x',
  kind: 'movie',
  title: 'King of Boys',
  creator: 'Kemi Adetiba',
  year: 2018,
  genres: ['Crime', 'Drama'],
  country: 'NG',
  palette: ['#000000', '#ffffff'],
  motif: 0,
  detail: '',
  ...overrides,
});

describe('genreMatches', () => {
  it('matches whole words and the names other sources use', () => {
    expect(genreMatches(['Action & Adventure'], 'Action')).toBe(true);
    expect(genreMatches(['Science Fiction'], 'Sci-fi')).toBe(true);
    expect(genreMatches(['Sci-Fi & Fantasy'], 'Sci-fi')).toBe(true);
    expect(genreMatches(['Music'], 'Musical')).toBe(true);
    expect(genreMatches(['Hip Hop'], 'Hip-hop')).toBe(true);
    expect(genreMatches(['Rnb'], 'R&B')).toBe(true);
  });

  it('does not match part of a word', () => {
    expect(genreMatches(['Afrobeats'], 'Afrobeat')).toBe(false);
    expect(genreMatches(['Dramedy'], 'Drama')).toBe(false);
  });
});

describe('matchesFilters', () => {
  it('passes a title that meets every filter that is set', () => {
    expect(matchesFilters(item({}), {})).toBe(true);
    expect(matchesFilters(item({}), { years: [{ from: 2010, to: 2019 }], genres: ['Crime'], countries: ['NG'] })).toBe(true);
  });

  it('passes a title that matches any value of each filter', () => {
    expect(
      matchesFilters(item({}), {
        years: [{ to: 1979 }, { from: 2010, to: 2019 }],
        genres: ['Comedy', 'Crime'],
        countries: ['GB', 'NG'],
      }),
    ).toBe(true);
  });

  it('fails a title outside the years, without the genres, or from elsewhere', () => {
    expect(matchesFilters(item({}), { years: [{ from: 2020 }, { to: 1999 }] })).toBe(false);
    expect(matchesFilters(item({}), { genres: ['Comedy', 'Horror'] })).toBe(false);
    expect(matchesFilters(item({}), { countries: ['GB', 'US'] })).toBe(false);
    expect(matchesFilters(item({}), { genres: ['Crime'], countries: ['GB'] })).toBe(false);
  });

  it('fails a title with no country when a country is asked for', () => {
    expect(matchesFilters(item({ country: undefined }), { countries: ['NG'] })).toBe(false);
  });
});

describe('toggling filter values', () => {
  it('adds values in order and takes them out again', () => {
    const two = toggleGenre(toggleGenre({}, 'Drama'), 'Comedy');

    expect(two).toEqual({ genres: ['Comedy', 'Drama'] });
    expect(toggleGenre(toggleGenre(two, 'Drama'), 'Comedy')).toEqual({});
    expect(toggleCountry({ countries: ['NG'] }, 'GB')).toEqual({ countries: ['GB', 'NG'] });
    expect(toggleYearSpan({ years: [{ from: 2010, to: 2019 }] }, { to: 1979 })).toEqual({
      years: [{ to: 1979 }, { from: 2010, to: 2019 }],
    });
  });

  it('takes no more than the most one filter may hold', () => {
    const full = { genres: SCREEN_GENRES.slice(0, MAX_FILTER_VALUES) };
    const extra = SCREEN_GENRES[MAX_FILTER_VALUES] as string;

    expect(toggleGenre(full, extra)).toEqual(full);
    expect(toggleGenre(full, SCREEN_GENRES[0] as string).genres).toHaveLength(MAX_FILTER_VALUES - 1);
  });

  it('swaps a typed year and leaves the decades alone', () => {
    const decade = { years: [{ from: 2010, to: 2019 }] };
    const typed = replaceExactYear(decade, undefined, 1994);

    expect(typed).toEqual({ years: [{ from: 1994, to: 1994 }, { from: 2010, to: 2019 }] });
    expect(replaceExactYear(typed, 1994, 1996)).toEqual({ years: [{ from: 1996, to: 1996 }, { from: 2010, to: 2019 }] });
    expect(replaceExactYear(typed, 1994, undefined)).toEqual(decade);
    expect(replaceExactYear({}, undefined, undefined)).toEqual({});
  });
});

describe('parseFilters and filterParams', () => {
  it('reads valid query values and drops the rest', () => {
    expect(parseFilters({ years: '2010-2019,-1979,1994,1200', genre: ' Drama ,Crime', country: 'ng,GB,Nigeria' })).toEqual({
      years: [{ to: 1979 }, { from: 1994, to: 1994 }, { from: 2010, to: 2019 }],
      genres: ['Drama', 'Crime'],
      countries: ['NG', 'GB'],
    });
    expect(parseFilters({ yearFrom: '2010', yearTo: '2019' })).toEqual({ years: [{ from: 2010, to: 2019 }] });
    expect(parseFilters({ yearFrom: 'soon', yearTo: '99999', years: '90s', genre: '', country: 'Nigeria' })).toEqual({});
  });

  it('writes each filter as a comma list, leaving out the ones not set', () => {
    expect(filterParams({ years: [{ from: 1990, to: 1999 }, { from: 2018, to: 2018 }, { from: 2020 }], countries: ['GB', 'NG'] })).toEqual({
      years: '1990-1999,2018,2020-',
      country: 'GB,NG',
    });
    expect(filterParams({})).toEqual({});
  });

  it('counts every value picked', () => {
    expect(activeFilterCount({ years: [{ from: 2010, to: 2019 }], genres: ['Pop', 'Jazz'] })).toBe(3);
  });
});

describe('genresFor', () => {
  it('offers screen genres for films and shows, music genres for albums and tracks', () => {
    expect(genresFor('movie')).toBe(SCREEN_GENRES);
    expect(genresFor('track')).toBe(MUSIC_GENRES);
    expect(genresFor('all')).toEqual([...SCREEN_GENRES, ...MUSIC_GENRES]);
  });
});
