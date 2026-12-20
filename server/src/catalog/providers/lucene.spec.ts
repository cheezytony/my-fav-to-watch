import { filterClauses, fuzzyQuery } from './lucene.js';

describe('fuzzyQuery', () => {
  it('searches title and artist, with one typo allowed on longer words', () => {
    expect(fuzzyQuery('Made in Lagos', 'release')).toBe('(release:(made in lagos~1) OR artist:(made in lagos~1))');
    expect(fuzzyQuery('mission imposible', 'recording')).toBe(
      '(recording:(mission~1 imposible~1) OR artist:(mission~1 imposible~1))',
    );
  });

  it('drops Lucene syntax so input cannot change the query', () => {
    expect(fuzzyQuery('a") OR artist:(*', 'release')).toBe('(release:(a or artist~1) OR artist:(a or artist~1))');
  });
});

describe('filterClauses', () => {
  it('adds a date range, a genre tag and a country', () => {
    expect(filterClauses({ years: [{ from: 2010, to: 2019 }], genres: ['Hip-hop'], countries: ['NG'] }, 'date')).toBe(
      ' AND date:[2010 TO 2019] AND tag:"hip-hop" AND country:NG',
    );
  });

  it('joins several values of one filter with OR, and the filters with AND', () => {
    expect(
      filterClauses(
        { years: [{ to: 1979 }, { from: 2010, to: 2019 }], genres: ['Afrobeats', 'Jazz'], countries: ['NG', 'GB'] },
        'date',
      ),
    ).toBe(
      ' AND (date:[* TO 1979] OR date:[2010 TO 2019]) AND (tag:"afrobeats" OR tag:"jazz") AND (country:NG OR country:GB)',
    );
  });

  it('leaves an open end of the range open, and adds nothing without filters', () => {
    expect(filterClauses({ years: [{ to: 1979 }] }, 'firstreleasedate')).toBe(' AND firstreleasedate:[* TO 1979]');
    expect(filterClauses({}, 'date')).toBe('');
  });

  it('keeps a quote inside the genre from ending the phrase', () => {
    expect(filterClauses({ genres: ['r"b'] }, 'date')).toBe(' AND tag:"r\\"b"');
  });
});
