import type { CatalogKind } from '../catalog-item.js';

/** A music app or site where an album or track can be played. */
export type ListenLink = {
  service: string;
  label: string;
  url: string;
  /** True when the link opens this exact album or track; false when it opens a search for it. */
  exact: boolean;
};

/** A streaming service, shop or rental store that has a film or show in one country. */
export type WatchProvider = {
  id: number;
  name: string;
  logoUrl?: string;
  url: string;
  /** True when the link opens the service's own search for the title, false when it opens the JustWatch list. */
  direct: boolean;
};

export type WatchOffers = {
  stream: WatchProvider[];
  free: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
};

export type ListenLinks = { type: 'listen'; region: string; links: ListenLink[] };

export type WatchLinks = {
  type: 'watch';
  region: string;
  /** Every country where JustWatch lists the title, sorted, so the app can offer another. */
  regions: string[];
  /** TMDB's page for the title in this country, which links to each service through JustWatch. */
  pageUrl?: string;
  offers: WatchOffers;
};

export type MediaLinks = ListenLinks | WatchLinks;

/** What the links need to know about a title. Music falls back to a search by title and artist. */
export type LinkSubject = { id: string; kind: CatalogKind; title: string; creator: string };

export const DEFAULT_REGION = 'US';

export const REGION_PATTERN = /^[A-Z]{2}$/;

export const LINKS_ATTRIBUTION =
  'Where to watch from JustWatch, through TMDB. Music links from Apple Music, Deezer and Spotify searches.';
