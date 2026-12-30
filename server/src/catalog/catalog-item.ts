export const CATALOG_KINDS = ['movie', 'show', 'album', 'track'] as const;

export type CatalogKind = (typeof CATALOG_KINDS)[number];

/**
 * The ways titles are grouped: the four kinds, and anime. Anime is not a kind of its own but a
 * category across films and shows, so an anime film is still a movie and counts in both.
 */
export const CATALOG_CATEGORIES = ['movie', 'show', 'anime', 'album', 'track'] as const;

export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number];

export type CatalogSource = 'tmdb' | 'musicbrainz' | 'itunes';

/** One searchable title, shaped like the app's MediaItem minus its generated cover colours. */
export type CatalogItem = {
  /** Source-prefixed and at most 40 characters: tmm_ / tmt_ for TMDB, mba_ / mbt_ for MusicBrainz, ita_ / itt_ for iTunes. */
  id: string;
  kind: CatalogKind;
  title: string;
  creator: string;
  cast?: string[];
  album?: string;
  year: number;
  genres: string[];
  /** Country of origin as an ISO code: TMDB's origin country for films and shows, the release country MusicBrainz gives for music. */
  country?: string;
  /** True for anime films and shows: animated and Japanese. Left out for everything else. */
  anime?: boolean;
  /** Runtime, seasons, track count or track length, ready to show. */
  detail: string;
  imageUrl?: string;
  source: CatalogSource;
};

/** The first source each kind asks. Albums and tracks fall back to iTunes when MusicBrainz fails. */
export const SOURCE_BY_KIND: Record<CatalogKind, CatalogSource> = {
  movie: 'tmdb',
  show: 'tmdb',
  album: 'musicbrainz',
  track: 'musicbrainz',
};
