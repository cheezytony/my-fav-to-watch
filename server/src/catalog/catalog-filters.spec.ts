import {
  countryCode,
  exactYear,
  filtersKey,
  genreMatches,
  hasFilters,
  tidyFilters,
  yearInRange,
} from './catalog-filters.js';

describe('catalog filters', () => {
  it('matches genres as whole words and by the names other sources use', () => {
    expect(genreMatches(['Action & Adventure'], 'Action')).toBe(true);
    expect(genreMatches(['Science Fiction'], 'Sci-fi')).toBe(true);
    expect(genreMatches(['Music'], 'Musical')).toBe(true);
    expect(genreMatches(['Hip Hop'], 'hip-hop')).toBe(true);
    expect(genreMatches(['Afrobeats'], 'Afrobeat')).toBe(false);
  });

  it('accepts two-letter country codes and drops region codes', () => {
    expect(countryCode('NG')).toBe('NG');
    expect(countryCode('XW')).toBeUndefined();
    expect(countryCode('ng')).toBeUndefined();
    expect(countryCode(42)).toBeUndefined();
  });

  it('turns a reversed range round and keys equal filters alike', () => {
    expect(tidyFilters({ yearFrom: 2019, yearTo: 2010, genre: '' })).toEqual({ yearFrom: 2010, yearTo: 2019 });
    expect(filtersKey({ genre: 'Hip-hop' })).toBe(filtersKey({ genre: 'hip hop' }));
  });

  it('checks years and spots an exact one', () => {
    expect(yearInRange(2018, { yearFrom: 2010, yearTo: 2019 })).toBe(true);
    expect(yearInRange(2009, { yearFrom: 2010 })).toBe(false);
    expect(exactYear({ yearFrom: 2018, yearTo: 2018 })).toBe(2018);
    expect(exactYear({ yearFrom: 2018 })).toBeUndefined();
    expect(hasFilters({})).toBe(false);
    expect(hasFilters({ country: 'NG' })).toBe(true);
  });
});
