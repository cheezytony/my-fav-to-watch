import {
  anyCountryMatches,
  anyGenreMatches,
  countryCode,
  exactYear,
  filtersKey,
  genreMatches,
  hasFilters,
  mergeYears,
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

  it('turns a reversed range round, drops repeats and keys equal filters alike', () => {
    expect(tidyFilters({ years: [{ from: 2019, to: 2010 }], genres: [] })).toEqual({
      years: [{ from: 2010, to: 2019 }],
    });
    expect(tidyFilters({ genres: ['Jazz', 'Afrobeats', 'jazz'], countries: ['NG', 'GB', 'NG'] })).toEqual({
      genres: ['Afrobeats', 'Jazz'],
      countries: ['GB', 'NG'],
    });
    expect(filtersKey(tidyFilters({ genres: ['Hip-hop'] }))).toBe(filtersKey(tidyFilters({ genres: ['hip hop'] })));
    expect(filtersKey(tidyFilters({ genres: ['Jazz', 'Pop'], countries: ['NG', 'GB'] }))).toBe(
      filtersKey(tidyFilters({ genres: ['Pop', 'Jazz'], countries: ['GB', 'NG'] })),
    );
    expect(filtersKey(tidyFilters({ genres: ['Jazz'] }))).not.toBe(
      filtersKey(tidyFilters({ genres: ['Jazz', 'Pop'] })),
    );
  });

  it('keeps the anime filter only when it is on, and keys it apart', () => {
    expect(tidyFilters({ anime: true, genres: [] })).toEqual({ anime: true });
    expect(tidyFilters({ anime: false })).toEqual({});
    expect(hasFilters({ anime: true })).toBe(true);
    expect(filtersKey(tidyFilters({ anime: false }))).toBe(filtersKey({}));
    expect(filtersKey(tidyFilters({ anime: true }))).not.toBe(filtersKey({}));
  });

  it('joins year spans that overlap or touch, and keeps the others apart', () => {
    expect(
      mergeYears([
        { from: 2010, to: 2019 },
        { from: 2000, to: 2009 },
        { from: 2015, to: 2015 },
        { to: 1979 },
        { from: 1980, to: 1989 },
        { from: 1995, to: 1995 },
      ]),
    ).toEqual([{ to: 1989 }, { from: 1995, to: 1995 }, { from: 2000, to: 2019 }]);
    expect(mergeYears([{ from: 2020 }, { from: 2010, to: 2019 }])).toEqual([{ from: 2010 }]);
    expect(mergeYears([{ to: 1979 }, { from: 1950, to: 1959 }])).toEqual([{ to: 1979 }]);
  });

  it('checks years against any span and spots an exact one', () => {
    const decades = { years: [{ to: 1979 }, { from: 2010, to: 2019 }] };

    expect(yearInRange(2018, decades)).toBe(true);
    expect(yearInRange(1975, decades)).toBe(true);
    expect(yearInRange(1995, decades)).toBe(false);
    expect(yearInRange(1995, {})).toBe(true);
    expect(exactYear({ years: [{ from: 2018, to: 2018 }] })).toBe(2018);
    expect(exactYear({ years: [{ from: 2018 }] })).toBeUndefined();
    expect(
      exactYear({
        years: [
          { from: 2018, to: 2018 },
          { from: 1994, to: 1994 },
        ],
      }),
    ).toBeUndefined();
    expect(hasFilters({})).toBe(false);
    expect(hasFilters({ countries: [] })).toBe(false);
    expect(hasFilters({ countries: ['NG'] })).toBe(true);
  });

  it('passes a title that has any wanted genre and is from any wanted country', () => {
    const filters = { genres: ['Comedy', 'Crime'], countries: ['NG', 'GB'] };

    expect(anyGenreMatches(['Drama', 'Crime'], filters)).toBe(true);
    expect(anyGenreMatches(['Drama'], filters)).toBe(false);
    expect(anyCountryMatches(['US', 'GB'], filters)).toBe(true);
    expect(anyCountryMatches(['US'], filters)).toBe(false);
    expect(anyGenreMatches(['Drama'], {})).toBe(true);
  });
});
