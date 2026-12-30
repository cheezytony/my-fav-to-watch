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
  cast?: { id?: number; name?: string; order?: number; character?: string }[];
  crew?: { id?: number; name?: string; job?: string }[];
};

export type TmdbMovieDetails = {
  id?: number;
  /** TMDB's flag for X-rated titles. */
  adult?: boolean;
  title?: string;
  release_date?: string;
  runtime?: number | null;
  genres?: { id?: number; name?: string }[];
  /** ISO 639-1 code of the language it was made in, such as ja. */
  original_language?: string;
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
  /** Usual episode lengths in minutes; often empty. */
  episode_run_time?: number[];
  /** Every season, with season 0 holding specials. */
  seasons?: { season_number?: number; episode_count?: number; name?: string; air_date?: string | null }[];
  networks?: { name?: string }[];
  created_by?: { id?: number; name?: string }[];
  genres?: { id?: number; name?: string }[];
  /** ISO 639-1 code of the language it was made in, such as ja. */
  original_language?: string;
  poster_path?: string | null;
  origin_country?: string[];
  production_countries?: { iso_3166_1?: string }[];
  credits?: TmdbCredits;
};

/** One film or show a person worked on, from TMDB's combined credits. */
export type TmdbPersonCredit = {
  id?: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  popularity?: number;
  adult?: boolean;
  genre_ids?: number[];
  origin_country?: string[];
  original_language?: string;
  character?: string;
  episode_count?: number;
  job?: string;
  department?: string;
};

export type TmdbPerson = {
  id?: number;
  name?: string;
  adult?: boolean;
  known_for_department?: string;
  profile_path?: string | null;
  birthday?: string | null;
  place_of_birth?: string | null;
  combined_credits?: { cast?: TmdbPersonCredit[]; crew?: TmdbPersonCredit[] };
};

/** One season of a show with its episodes, from /tv/{id}/season/{n}. */
export type TmdbSeason = {
  season_number?: number;
  name?: string;
  episodes?: {
    episode_number?: number;
    season_number?: number;
    name?: string;
    runtime?: number | null;
    air_date?: string | null;
  }[];
};
