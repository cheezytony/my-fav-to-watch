/** TMDB's watch providers answer (data from JustWatch). Everything is optional: upstream data is untrusted. */
export type TmdbWatchProvider = {
  provider_id?: number;
  provider_name?: string;
  logo_path?: string | null;
  display_priority?: number;
};

export type TmdbWatchRegion = {
  link?: string;
  flatrate?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
  ads?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
};

export type TmdbWatchProviders = { id?: number; results?: Record<string, TmdbWatchRegion | undefined> };
