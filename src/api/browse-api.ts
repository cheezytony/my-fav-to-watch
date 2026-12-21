import type { MediaItem } from '@/types';
import { COUNTRY_PATTERN } from './catalog-filters';
import { CATALOG_API, toCatalogItem, uniqueById } from './catalog-api';
import { api } from './client';
import { stringList } from './cover-style';

/** Who someone is to a title. */
export type CreditRole = 'artist' | 'director' | 'creator' | 'cast';

/** A person or artist behind a title. Their id opens their page: tmp_ a person, mbr_ or itr_ an artist. */
export type Credit = { id: string; name: string; role: CreditRole; character?: string };

/** A title with the people behind it, the album a track is on, or an album's tracklist. */
export type TitleDetails = {
  item: MediaItem;
  people: Credit[];
  album?: { id: string; title: string };
  tracks: MediaItem[];
};

/** One film or show a person is credited on. The item is a short version; opening it loads the rest. */
export type PersonCredit = { item: MediaItem; role: string; popularity: number };

export type PersonProfile = {
  id: string;
  name: string;
  department?: string;
  imageUrl?: string;
  born?: number;
  birthplace?: string;
};

export type PersonPage = { person: PersonProfile; acting: PersonCredit[]; crew: PersonCredit[] };

export type ArtistProfile = {
  id: string;
  name: string;
  type?: string;
  country?: string;
  since?: number;
  genres: string[];
  imageUrl?: string;
};

export type ArtistPage = { artist: ArtistProfile; albums: MediaItem[]; eps: MediaItem[]; singles: MediaItem[] };

export const PERSON_ID_PATTERN = /^tmp_\d{1,10}$/;
export const ARTIST_ID_PATTERN = /^(mbr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|itr_\d{1,12})$/;
const CREDIT_ROLES: readonly CreditRole[] = ['artist', 'director', 'creator', 'cast'];
/** Photos only from TMDB (people) and Deezer (artists); anything else falls back to initials. */
const PHOTO_PATTERN =
  /^https:\/\/(image\.tmdb\.org\/t\/p\/w\d+\/[\w.-]+|(e-cdns-images|cdn-images)\.dzcdn\.net\/images\/artist\/[0-9a-f]{32}\/\d+x\d+-[\w-]+\.jpg)$/;

/** Long lists stop here, whatever the service sends. */
const MAX_LIST = 200;

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

const year = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isInteger(value) && value > 1800 && value < 2200 ? value : undefined;

const photo = (value: unknown): string | undefined => (typeof value === 'string' && PHOTO_PATTERN.test(value) ? value : undefined);

const items = (value: unknown): MediaItem[] =>
  Array.isArray(value)
    ? uniqueById(
        value
          .slice(0, MAX_LIST)
          .map(toCatalogItem)
          .filter((item): item is MediaItem => item !== null),
      )
    : [];

/** Checks one credit; one with an id that opens no page is dropped. */
export const toCredit = (raw: unknown): Credit | null => {
  const data = record(raw);
  const id = typeof data?.id === 'string' && (PERSON_ID_PATTERN.test(data.id) || ARTIST_ID_PATTERN.test(data.id)) ? data.id : undefined;
  const name = text(data?.name, 120);
  const role = CREDIT_ROLES.find((each) => each === data?.role);
  const character = text(data?.character, 120);

  return id && name && role ? { id, name, role, ...(character ? { character } : {}) } : null;
};

/** Checks a title page. The service passes on outside data, so nothing is trusted as is. */
export const toTitleDetails = (raw: unknown): TitleDetails | null => {
  const data = record(raw);
  const item = toCatalogItem(data?.item);

  if (!item) {
    return null;
  }

  const album = record(data?.album);
  const albumId = typeof album?.id === 'string' && /^(mba|ita)_[A-Za-z0-9-]{1,36}$/.test(album.id) ? album.id : undefined;
  const albumTitle = text(album?.title, 200);
  const people = Array.isArray(data?.people) ? data.people.slice(0, 40).map(toCredit).filter((credit): credit is Credit => credit !== null) : [];

  return {
    item,
    people,
    ...(albumId && albumTitle ? { album: { id: albumId, title: albumTitle } } : {}),
    tracks: item.kind === 'album' ? items(data?.tracks).filter((track) => track.kind === 'track') : [],
  };
};

const toPersonCredits = (value: unknown): PersonCredit[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();

  return value.slice(0, MAX_LIST).flatMap((raw) => {
    const data = record(raw);
    const item = toCatalogItem(data?.item);

    if (!item || (item.kind !== 'movie' && item.kind !== 'show') || seen.has(item.id)) {
      return [];
    }

    seen.add(item.id);

    return [{ item, role: text(data?.role, 160) ?? '', popularity: typeof data?.popularity === 'number' && Number.isFinite(data.popularity) ? data.popularity : 0 }];
  });
};

export const toPersonPage = (raw: unknown): PersonPage | null => {
  const data = record(raw);
  const person = record(data?.person);
  const id = typeof person?.id === 'string' && PERSON_ID_PATTERN.test(person.id) ? person.id : undefined;
  const name = text(person?.name, 120);

  if (!id || !name) {
    return null;
  }

  const department = text(person?.department, 40);
  const imageUrl = photo(person?.imageUrl);
  const born = year(person?.born);
  const birthplace = text(person?.birthplace, 120);

  return {
    person: { id, name, ...(department ? { department } : {}), ...(imageUrl ? { imageUrl } : {}), ...(born ? { born } : {}), ...(birthplace ? { birthplace } : {}) },
    acting: toPersonCredits(data?.acting),
    crew: toPersonCredits(data?.crew),
  };
};

export const toArtistPage = (raw: unknown): ArtistPage | null => {
  const data = record(raw);
  const artist = record(data?.artist);
  const id = typeof artist?.id === 'string' && ARTIST_ID_PATTERN.test(artist.id) ? artist.id : undefined;
  const name = text(artist?.name, 120);

  if (!id || !name) {
    return null;
  }

  const type = text(artist?.type, 40);
  const country = typeof artist?.country === 'string' && COUNTRY_PATTERN.test(artist.country) ? artist.country : undefined;
  const since = year(artist?.since);
  const imageUrl = photo(artist?.imageUrl);
  const albumsOnly = (value: unknown): MediaItem[] => items(value).filter((item) => item.kind === 'album');

  return {
    artist: {
      id,
      name,
      ...(type ? { type } : {}),
      ...(country ? { country } : {}),
      ...(since ? { since } : {}),
      genres: stringList(artist?.genres)?.slice(0, 3) ?? [],
      ...(imageUrl ? { imageUrl } : {}),
    },
    albums: albumsOnly(data?.albums),
    eps: albumsOnly(data?.eps),
    singles: albumsOnly(data?.singles),
  };
};

type BrowseEnvelope = { data: unknown; meta: { attribution?: unknown } | null };

/** Thrown when the service answers with something the app can't read. */
const unreadable = (): Error => new Error('That page came back in a shape the app can’t read.');

/**
 * A title with its people and tracklist. The title and artist go along, so the service can find
 * music on iTunes when MusicBrainz is down and it hasn't saved the title.
 */
export const fetchTitleDetails = async (item: Pick<MediaItem, 'id'> & Partial<Pick<MediaItem, 'title' | 'creator'>>, signal?: AbortSignal): Promise<TitleDetails> => {
  const response = await api.get<BrowseEnvelope>(`/catalog/items/${encodeURIComponent(item.id)}`, {
    params: { ...(item.title ? { title: item.title } : {}), ...(item.creator ? { creator: item.creator } : {}) },
    timeout: CATALOG_API.timeoutMs,
    signal,
  });
  const details = toTitleDetails(response.data.data);

  if (!details) {
    throw unreadable();
  }

  return details;
};

export const fetchPersonPage = async (id: string, signal?: AbortSignal): Promise<PersonPage> => {
  const response = await api.get<BrowseEnvelope>(`/catalog/people/${encodeURIComponent(id)}`, { timeout: CATALOG_API.timeoutMs, signal });
  const page = toPersonPage(response.data.data);

  if (!page) {
    throw unreadable();
  }

  return page;
};

/** An artist's discography. The name goes along so the service can find them on iTunes when MusicBrainz is down. */
export const fetchArtistPage = async (id: string, name: string | undefined, signal?: AbortSignal): Promise<ArtistPage> => {
  const response = await api.get<BrowseEnvelope>(`/catalog/artists/${encodeURIComponent(id)}`, {
    params: name ? { name } : {},
    // An artist page waits for MusicBrainz's one-a-second limit across a few calls.
    timeout: CATALOG_API.timeoutMs * 2,
    signal,
  });
  const page = toArtistPage(response.data.data);

  if (!page) {
    throw unreadable();
  }

  return page;
};
