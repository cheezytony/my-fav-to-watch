import { keepGenreFor } from '@/hooks/use-catalog-search';

describe('keepGenreFor', () => {
  it('keeps a genre the new kind offers', () => {
    expect(keepGenreFor({ genre: 'Drama', country: 'NG' }, 'movie')).toEqual({ genre: 'Drama', country: 'NG' });
    expect(keepGenreFor({ genre: 'Jazz' }, 'all')).toEqual({ genre: 'Jazz' });
  });

  it('drops a genre the new kind does not offer and keeps the other filters', () => {
    expect(keepGenreFor({ genre: 'Jazz', yearFrom: 1950, yearTo: 1959 }, 'movie')).toEqual({ yearFrom: 1950, yearTo: 1959 });
  });
});
