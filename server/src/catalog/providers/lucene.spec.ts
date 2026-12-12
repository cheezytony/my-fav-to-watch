import { fuzzyQuery } from './lucene.js';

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
