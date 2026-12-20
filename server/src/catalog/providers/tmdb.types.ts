/** The parts of TMDB's v3 responses that the catalog reads. Everything is optional: upstream data is untrusted. */
export type TmdbSearchResponse = {
  total_pages?: number;
  results?: {
    id?: number;
    title?: string;
    name?: string;
    release_date?: string;
    first_air_date?: string;
    /** TMDB's flag for X-rated titles. */
    adult?: boolean;
  }[];
};

type TmdbCredits = {
  cast?: { name?: string; order?: number }[];
  crew?: { name?: string; job?: string }[];
};

export type TmdbMovieDetails = {
  id?: number;
  /** TMDB's flag for X-rated titles. */
  adult?: boolean;
  title?: string;
  release_date?: string;
  runtime?: number | null;
  genres?: { name?: string }[];
  poster_path?: string | null;
  origin_country?: string[];
  production_countries?: { iso_3166_1?: string }[];
  credits?: TmdbCredits;
};

export type TmdbShowDetails = {
  id?: number;
  /** TMDB's flag for X-rated titles. */
  adult?: boolean;
  name?: string;
  first_air_date?: string;
  number_of_seasons?: number;
  networks?: { name?: string }[];
  created_by?: { name?: string }[];
  genres?: { name?: string }[];
  poster_path?: string | null;
  origin_country?: string[];
  production_countries?: { iso_3166_1?: string }[];
  credits?: TmdbCredits;
};
