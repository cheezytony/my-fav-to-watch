import { activeFilterCount, filterParams, genreMatches, genresFor, matchesFilters, MUSIC_GENRES, parseFilters, SCREEN_GENRES } from '@/api/catalog-filters';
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
    expect(matchesFilters(item({}), { yearFrom: 2010, yearTo: 2019, genre: 'Crime', country: 'NG' })).toBe(true);
  });

  it('fails a title outside the years, without the genre, or from elsewhere', () => {
    expect(matchesFilters(item({}), { yearFrom: 2020 })).toBe(false);
    expect(matchesFilters(item({}), { yearTo: 1999 })).toBe(false);
    expect(matchesFilters(item({}), { genre: 'Comedy' })).toBe(false);
    expect(matchesFilters(item({}), { country: 'GB' })).toBe(false);
  });

  it('fails a title with no country when a country is asked for', () => {
    expect(matchesFilters(item({ country: undefined }), { country: 'NG' })).toBe(false);
  });
});

describe('parseFilters and filterParams', () => {
  it('reads valid query values and drops the rest', () => {
    expect(parseFilters({ yearFrom: '2010', yearTo: '2019', genre: ' Drama ', country: 'ng' })).toEqual({
      yearFrom: 2010,
      yearTo: 2019,
      genre: 'Drama',
      country: 'NG',
    });
    expect(parseFilters({ yearFrom: 'soon', yearTo: '99999', genre: '', country: 'Nigeria' })).toEqual({});
  });

  it('writes only the filters that are set', () => {
    expect(filterParams({ yearFrom: 1990, country: 'GB' })).toEqual({ yearFrom: '1990', country: 'GB' });
    expect(filterParams({})).toEqual({});
  });

  it('counts years as one filter', () => {
    expect(activeFilterCount({ yearFrom: 2010, yearTo: 2019, genre: 'Pop' })).toBe(2);
  });
});

describe('genresFor', () => {
  it('offers screen genres for films and shows, music genres for albums and tracks', () => {
    expect(genresFor('movie')).toBe(SCREEN_GENRES);
    expect(genresFor('track')).toBe(MUSIC_GENRES);
    expect(genresFor('all')).toEqual([...SCREEN_GENRES, ...MUSIC_GENRES]);
  });
});
