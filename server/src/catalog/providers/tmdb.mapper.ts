import { countryCode } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { formatRuntime, plural, yearOf } from '../text.js';
import type { TmdbMovieDetails, TmdbShowDetails } from './tmdb.types.js';

const MAX_CAST = 3;
const MAX_GENRES = 3;

const names = (list: { name?: string }[] | undefined, max: number): string[] =>
  (list ?? [])
    .map((entry) => entry.name?.trim() ?? '')
    .filter(Boolean)
    .slice(0, max);

const leadCast = (cast: { name?: string; order?: number }[] | undefined): string[] =>
  names(
    [...(cast ?? [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    MAX_CAST,
  );

type WithCountries = Pick<TmdbMovieDetails, 'origin_country' | 'production_countries'>;

/** Every country a title is from: its origin countries, else where it was produced. */
export const tmdbCountries = (details: WithCountries): string[] => {
  const origin = (details.origin_country ?? []).map(countryCode);
  const produced = (details.production_countries ?? []).map((entry) => countryCode(entry.iso_3166_1));
  const codes = (origin.some(Boolean) ? origin : produced).filter((code): code is string => code !== undefined);

  return Array.from(new Set(codes));
};

const country = (details: WithCountries): { country?: string } => {
  const [first] = tmdbCountries(details);

  return first ? { country: first } : {};
};

export const poster = (imageBase: string, path: string | null | undefined): { imageUrl?: string } =>
  path && /^\/[\w.-]+$/.test(path) ? { imageUrl: `${imageBase}${path}` } : {};

/** TMDB's genre id for animation, the same for films and shows. */
export const ANIMATION_GENRE_ID = 16;

/**
 * TMDB has no anime genre or type, so anime is told apart the way its own anime lists are: animated,
 * and Japanese, by the language it was made in or by its country of origin.
 */
export const looksLikeAnime = (animated: boolean, language: string | undefined, countries: string[]): boolean =>
  animated && (language?.toLowerCase() === 'ja' || countries.includes('JP'));

type WithAnimeSigns = WithCountries & Pick<TmdbMovieDetails, 'genres' | 'original_language'>;

/** Whether a film or show, read from its details, is anime. */
export const isTmdbAnime = (details: WithAnimeSigns): boolean =>
  looksLikeAnime(
    (details.genres ?? []).some((genre) => genre.id === ANIMATION_GENRE_ID || genre.name?.trim() === 'Animation'),
    details.original_language,
    tmdbCountries(details),
  );

const anime = (details: WithAnimeSigns): { anime?: true } => (isTmdbAnime(details) ? { anime: true } : {});

/** X-rated titles never reach the catalog. */
export const isAdultTitle = (entry: { adult?: boolean }): boolean => entry.adult === true;

/** A film with its director, lead cast and runtime, or null when TMDB has no title or year for it or flags it X-rated. */
export const mapTmdbMovie = (movie: TmdbMovieDetails, imageBase: string): CatalogItem | null => {
  const year = yearOf(movie.release_date);
  const title = movie.title?.trim();

  if (!movie.id || !title || !year || isAdultTitle(movie)) {
    return null;
  }

  const directors = names(
    movie.credits?.crew?.filter((member) => member.job === 'Director'),
    2,
  );
  const cast = leadCast(movie.credits?.cast);

  return {
    id: `tmm_${movie.id}`,
    kind: 'movie',
    title,
    creator: directors.join(' & '),
    ...(cast.length ? { cast } : {}),
    year,
    genres: names(movie.genres, MAX_GENRES),
    ...country(movie),
    ...anime(movie),
    detail: formatRuntime(movie.runtime),
    ...poster(imageBase, movie.poster_path),
    source: 'tmdb',
  };
};

/** A show with its network (or creator), lead cast and season count, or null when it has no title or year or is flagged X-rated. */
export const mapTmdbShow = (show: TmdbShowDetails, imageBase: string): CatalogItem | null => {
  const year = yearOf(show.first_air_date);
  const title = show.name?.trim();

  if (!show.id || !title || !year || isAdultTitle(show)) {
    return null;
  }

  const cast = leadCast(show.credits?.cast);

  return {
    id: `tmt_${show.id}`,
    kind: 'show',
    title,
    creator: names(show.networks, 1)[0] ?? names(show.created_by, 1)[0] ?? '',
    ...(cast.length ? { cast } : {}),
    year,
    genres: names(show.genres, MAX_GENRES),
    ...country(show),
    ...anime(show),
    detail: show.number_of_seasons ? plural(show.number_of_seasons, 'season') : '',
    ...poster(imageBase, show.poster_path),
    source: 'tmdb',
  };
};
