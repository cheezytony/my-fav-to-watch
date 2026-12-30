import type { ApiEnvelope, MediaCategory, MediaItem, MediaKind } from '@/types';
import { type CatalogFilters, COUNTRY_PATTERN, filterParams, MUSIC_GENRES, SCREEN_GENRES } from './catalog-filters';
import { api } from './client';
import { coverStyle, stringList } from './cover-style';

export const CATALOG_API = {
  /** The service refuses shorter queries, so the app doesn't send them. */
  minQueryLength: 2,
  /** The most results the service returns in one page. */
  maxLimit: 20,
  timeoutMs: 8_000,
} as const;

const KINDS: readonly MediaKind[] = ['movie', 'show', 'album', 'track'];
/** Ids from the service: tmm_ / tmt_ for TMDB, mba_ / mbt_ for MusicBrainz, ita_ / itt_ for iTunes albums and tracks. */
const ID_PATTERN = /^(tmm|tmt|mba|mbt|ita|itt)_[A-Za-z0-9-]{1,36}$/;
/** Only images from the art hosts the service uses; anything else falls back to the generated cover. */
const IMAGE_PATTERN =
  /^https:\/\/(image\.tmdb\.org\/t\/p\/w\d+\/[\w.-]+|coverartarchive\.org\/release-group\/[0-9a-f-]{36}\/front-\d+|is\d-ssl\.mzstatic\.com\/image\/thumb\/[\w./-]+\/\d+x\d+bb\.(jpg|png))$/;

/** A kind, anime (films and shows that are anime) or everything. */
export type CatalogKindQuery = MediaCategory | 'all';

export type CatalogApiResult = { items: MediaItem[]; attribution?: string };

/** One page of a search, with the cursor for the next page when there is one. */
export type CatalogSearchPage = CatalogApiResult & { nextCursor?: string };

/** The cursor shape the service hands out; anything else is ignored, so the app never sends junk back. */
const CURSOR_PATTERN = /^[msat]\d{1,3}(\.[msat]\d{1,3}){0,3}$/;

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

/** Checks one result from the service. The service passes on outside data, so nothing is trusted as is. */
export const toCatalogItem = (raw: unknown): MediaItem | null => {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const data = raw as Record<string, unknown>;
  const id = typeof data.id === 'string' && ID_PATTERN.test(data.id) ? data.id : undefined;
  const title = text(data.title, 200);
  const creator = text(data.creator, 200);
  const album = text(data.album, 200);
  const cast = stringList(data.cast)?.slice(0, 3);
  const country = typeof data.country === 'string' && COUNTRY_PATTERN.test(data.country) ? data.country : undefined;
  const imageUrl = typeof data.imageUrl === 'string' && IMAGE_PATTERN.test(data.imageUrl) ? data.imageUrl : undefined;

  if (!id || !KINDS.includes(data.kind as MediaKind) || !title || typeof data.year !== 'number' || !Number.isInteger(data.year)) {
    return null;
  }

  return {
    id,
    kind: data.kind as MediaKind,
    title,
    creator: creator ?? '',
    ...(cast?.length ? { cast } : {}),
    ...(album ? { album } : {}),
    year: data.year,
    genres: stringList(data.genres)?.slice(0, 3) ?? [],
    ...(country ? { country } : {}),
    ...(data.anime === true && (data.kind === 'movie' || data.kind === 'show') ? { anime: true } : {}),
    ...coverStyle(id),
    detail: text(data.detail, 40) ?? '',
    ...(imageUrl ? { imageUrl } : {}),
  };
};

/** Keeps the first of each id, so a title the sources both return, or two pages both hold, shows once. */
export const uniqueById = (items: MediaItem[]): MediaItem[] => {
  const seen = new Set<string>();

  return items.filter((item) => {
    if (seen.has(item.id)) {
      return false;
    }

    seen.add(item.id);

    return true;
  });
};

/**
 * Searches films, shows, albums and tracks through the API, one page at a time: leave the cursor
 * out for the first page, then pass the nextCursor the last page gave. A query shorter than the
 * service accepts gives no results without a request. Errors reach the caller, so the screen can say so.
 */
export const searchCatalogApi = async (
  query: string,
  kind: CatalogKindQuery,
  filters: CatalogFilters = {},
  signal?: AbortSignal,
  cursor?: string,
): Promise<CatalogSearchPage> => {
  const q = query.trim();

  if (q.length < CATALOG_API.minQueryLength) {
    return { items: [] };
  }

  const response = await api.get<ApiEnvelope<unknown[]> & { meta: { attribution?: unknown; nextCursor?: unknown } | null }>(
    '/catalog/search',
    {
      params: { q, kind, limit: CATALOG_API.maxLimit, ...filterParams(filters), ...(cursor ? { cursor } : {}) },
      timeout: CATALOG_API.timeoutMs,
      signal,
    },
  );
  const rows = Array.isArray(response.data.data) ? response.data.data : [];
  const attribution = text(response.data.meta?.attribution, 200);
  const next = response.data.meta?.nextCursor;
  const nextCursor = typeof next === 'string' && CURSOR_PATTERN.test(next) ? next : undefined;

  return {
    items: uniqueById(rows.map(toCatalogItem).filter((item): item is MediaItem => item !== null)),
    ...(attribution ? { attribution } : {}),
    ...(nextCursor ? { nextCursor } : {}),
  };
};

/** Popular titles to start a library with, weighted to the person's film, show and music genres. */
export const fetchSuggestions = async (genres: string[], signal?: AbortSignal): Promise<CatalogApiResult> => {
  const screen = genres.filter((genre) => SCREEN_GENRES.includes(genre));
  const music = genres.filter((genre) => MUSIC_GENRES.includes(genre));
  const response = await api.get<ApiEnvelope<unknown[]> & { meta: { attribution?: unknown } | null }>('/catalog/suggestions', {
    params: { genres: screen.join(',') || undefined, music: music.join(',') || undefined, limit: 24 },
    timeout: CATALOG_API.timeoutMs,
    signal,
  });
  const rows = Array.isArray(response.data.data) ? response.data.data : [];
  const attribution = text(response.data.meta?.attribution, 200);

  return {
    items: uniqueById(rows.map(toCatalogItem).filter((item): item is MediaItem => item !== null)),
    ...(attribution ? { attribution } : {}),
  };
};
