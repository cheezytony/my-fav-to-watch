import type { CatalogItem } from '../catalog-item.js';

/** Who someone is to a title. */
export type CreditRole = 'artist' | 'director' | 'creator' | 'cast';

/**
 * A person or artist behind a title, with the id that opens their page: tmp_ for a TMDB person,
 * mbr_ for a MusicBrainz artist, itr_ for an iTunes artist.
 */
export type CatalogCredit = { id: string; name: string; role: CreditRole; character?: string };

/** The album a track is on, by its catalog id. */
export type AlbumRef = { id: string; title: string };

/** A title with the people behind it, plus the album it is on (tracks) or its tracklist (albums). */
export type TitleDetails = {
  item: CatalogItem;
  people: CatalogCredit[];
  album?: AlbumRef;
  tracks?: CatalogItem[];
};

/**
 * One film or show in a person's credits. The item is a short version (no director or runtime, and
 * genres from TMDB's ids); opening it as a title gives the full one.
 */
export type PersonCredit = { item: CatalogItem; role: string; popularity: number };

export type PersonProfile = {
  id: string;
  name: string;
  /** What they are known for: Acting, Directing, Writing. */
  department?: string;
  imageUrl?: string;
  born?: number;
  birthplace?: string;
};

/** A person's page: what they acted in, and what they worked on behind the camera. */
export type PersonPage = { person: PersonProfile; acting: PersonCredit[]; crew: PersonCredit[] };

export type ArtistProfile = {
  id: string;
  name: string;
  /** Person, Group, Orchestra… as MusicBrainz says. */
  type?: string;
  country?: string;
  /** The year they started. */
  since?: number;
  genres: string[];
  imageUrl?: string;
};

/** An artist's page: their releases by type, newest first. */
export type ArtistPage = { artist: ArtistProfile; albums: CatalogItem[]; eps: CatalogItem[]; singles: CatalogItem[] };

/** Which source answered a browse page. MusicBrainz pages fall back to iTunes when MusicBrainz is down. */
export type BrowseSource = 'tmdb' | 'musicbrainz' | 'itunes';

export type Browsed<T> = { value: T; source: BrowseSource; cached: boolean };

/** Catalog ids for the people and artists a page can open. */
export const PERSON_ID = /^tmp_\d{1,10}$/;
export const ARTIST_ID = /^(mbr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|itr_\d{1,12})$/;
