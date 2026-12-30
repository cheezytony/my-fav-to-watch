import {
  TMDB_ANIME_MOVIE_DETAILS,
  TMDB_ANIME_TV_DETAILS,
  TMDB_MOVIE_DETAILS,
  TMDB_TV_DETAILS,
} from '../../../test/fixtures.js';
import { isTmdbAnime, mapTmdbMovie, mapTmdbShow, tmdbCountries } from './tmdb.mapper.js';
import type { TmdbMovieDetails, TmdbShowDetails } from './tmdb.types.js';

const IMAGES = 'https://image.tmdb.org/t/p/w342';

describe('mapTmdbMovie', () => {
  it('keeps the director, cast in billing order, runtime and poster', () => {
    expect(mapTmdbMovie(TMDB_MOVIE_DETAILS[353081] as TmdbMovieDetails, IMAGES)).toEqual({
      id: 'tmm_353081',
      kind: 'movie',
      title: 'Mission: Impossible - Fallout',
      creator: 'Christopher McQuarrie',
      cast: ['Tom Cruise', 'Henry Cavill', 'Ving Rhames'],
      year: 2018,
      genres: ['Action', 'Thriller'],
      country: 'US',
      detail: '2h 27m',
      imageUrl: `${IMAGES}/AkJQpZp9WoNdj7pLYSj1L0RcMMN.jpg`,
      source: 'tmdb',
    });
  });

  it('leaves out a missing poster and rejects a film with no year', () => {
    expect(mapTmdbMovie(TMDB_MOVIE_DETAILS[954] as TmdbMovieDetails, IMAGES)).not.toHaveProperty('imageUrl');
    expect(mapTmdbMovie({ id: 1, title: 'Untitled', release_date: '' }, IMAGES)).toBeNull();
  });

  it('ignores a poster path that is not a plain file name', () => {
    expect(
      mapTmdbMovie({ id: 2, title: 'X', release_date: '2020-01-01', poster_path: '//evil.example/x.jpg' }, IMAGES),
    ).not.toHaveProperty('imageUrl');
  });
});

describe('mapTmdbShow', () => {
  it('uses the network as creator and counts seasons', () => {
    expect(mapTmdbShow(TMDB_TV_DETAILS[95396] as TmdbShowDetails, IMAGES)).toEqual(
      expect.objectContaining({
        id: 'tmt_95396',
        creator: 'Apple TV+',
        detail: '2 seasons',
        cast: ['Adam Scott', 'Britt Lower'],
        year: 2022,
      }),
    );
  });

  it('falls back to the show creator when no network is listed', () => {
    expect(
      mapTmdbShow({ id: 3, name: 'Indie', first_air_date: '2019-01-01', created_by: [{ name: 'Someone' }] }, IMAGES)
        ?.creator,
    ).toBe('Someone');
  });
});

describe('X-rated titles', () => {
  it('maps neither a film nor a show that TMDB flags adult', () => {
    expect(mapTmdbMovie({ id: 5, adult: true, title: 'Flagged', release_date: '2020-01-01' }, IMAGES)).toBeNull();
    expect(mapTmdbShow({ id: 6, adult: true, name: 'Flagged', first_air_date: '2020-01-01' }, IMAGES)).toBeNull();
    expect(mapTmdbMovie({ id: 7, adult: false, title: 'Fine', release_date: '2020-01-01' }, IMAGES)).not.toBeNull();
  });
});

describe('tmdbCountries', () => {
  it('prefers origin countries, then production countries, and drops bad codes', () => {
    expect(tmdbCountries({ origin_country: ['KR'], production_countries: [{ iso_3166_1: 'US' }] })).toEqual(['KR']);
    expect(
      tmdbCountries({ origin_country: [], production_countries: [{ iso_3166_1: 'NZ' }, { iso_3166_1: 'US' }] }),
    ).toEqual(['NZ', 'US']);
    expect(tmdbCountries({ origin_country: ['usa', 'Nigeria'], production_countries: [{ iso_3166_1: 'NG' }] })).toEqual(
      ['NG'],
    );
    expect(tmdbCountries({})).toEqual([]);
  });
});

describe('isTmdbAnime', () => {
  it('marks animated Japanese films and shows as anime, by language or by country', () => {
    expect(mapTmdbMovie(TMDB_ANIME_MOVIE_DETAILS[129] as TmdbMovieDetails, IMAGES)).toEqual(
      expect.objectContaining({ id: 'tmm_129', kind: 'movie', anime: true, country: 'JP' }),
    );
    expect(mapTmdbShow(TMDB_ANIME_TV_DETAILS[209867] as TmdbShowDetails, IMAGES)).toEqual(
      expect.objectContaining({ id: 'tmt_209867', kind: 'show', anime: true }),
    );
    expect(isTmdbAnime({ genres: [{ name: 'Animation' }], production_countries: [{ iso_3166_1: 'JP' }] })).toBe(true);
  });

  it('leaves out animation from elsewhere and Japanese titles that are not animated', () => {
    expect(mapTmdbMovie(TMDB_ANIME_MOVIE_DETAILS[9023] as TmdbMovieDetails, IMAGES)).not.toHaveProperty('anime');
    expect(mapTmdbMovie(TMDB_ANIME_MOVIE_DETAILS[670] as TmdbMovieDetails, IMAGES)).not.toHaveProperty('anime');
    expect(mapTmdbShow(TMDB_ANIME_TV_DETAILS[72720] as TmdbShowDetails, IMAGES)).not.toHaveProperty('anime');
    expect(isTmdbAnime({ genres: [{ id: 16 }], original_language: 'zh', origin_country: ['CN'] })).toBe(false);
  });
});
