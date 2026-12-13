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
    expect(filterClauses({ yearFrom: 2010, yearTo: 2019, genre: 'Hip-hop', country: 'NG' }, 'date')).toBe(
      ' AND date:[2010 TO 2019] AND tag:"hip-hop" AND country:NG',
    );
  });

  it('leaves an open end of the range open, and adds nothing without filters', () => {
    expect(filterClauses({ yearTo: 1979 }, 'firstreleasedate')).toBe(' AND firstreleasedate:[* TO 1979]');
    expect(filterClauses({}, 'date')).toBe('');
  });

  it('keeps a quote inside the genre from ending the phrase', () => {
    expect(filterClauses({ genre: 'r"b' }, 'date')).toBe(' AND tag:"r\\"b"');
  });
});
