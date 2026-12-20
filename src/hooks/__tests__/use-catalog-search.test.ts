import { keepGenresFor } from '@/hooks/use-catalog-search';

describe('keepGenresFor', () => {
  it('keeps genres the new kind offers', () => {
    const filters = { genres: ['Crime', 'Drama'], countries: ['NG'] };

    expect(keepGenresFor(filters, 'movie')).toBe(filters);
    expect(keepGenresFor({ genres: ['Jazz', 'Drama'] }, 'all')).toEqual({ genres: ['Jazz', 'Drama'] });
  });

  it('drops only the genres the new kind does not offer and keeps the other filters', () => {
    expect(keepGenresFor({ genres: ['Drama', 'Jazz'], years: [{ from: 1950, to: 1959 }] }, 'movie')).toEqual({
      genres: ['Drama'],
      years: [{ from: 1950, to: 1959 }],
    });
    expect(keepGenresFor({ genres: ['Jazz'], years: [{ from: 1950, to: 1959 }] }, 'movie')).toEqual({ years: [{ from: 1950, to: 1959 }] });
  });
});
