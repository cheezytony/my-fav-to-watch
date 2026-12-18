import axios, { type AxiosInstance } from 'axios';
import type { ApiEnvelope, MediaItem, MediaKind } from '@/types';
import { type CatalogFilters, COUNTRY_PATTERN, filterParams } from './catalog-filters';
import { coverStyle, stringList } from './live-catalog';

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

export type CatalogKindQuery = MediaKind | 'all';

export type CatalogApiResult = { items: MediaItem[]; attribution?: string };

/** The catalog service's address, or undefined when the app should use its own catalog. */
export const catalogApiUrl = (): string | undefined => process.env.EXPO_PUBLIC_CATALOG_API_URL || undefined;

let client: AxiosInstance | null = null;
let clientUrl: string | undefined;

const getClient = (baseURL: string): AxiosInstance => {
  if (!client || clientUrl !== baseURL) {
    client = axios.create({ baseURL, timeout: CATALOG_API.timeoutMs });
    clientUrl = baseURL;
  }

  return client;
};

export const resetCatalogApiForTests = (): void => {
  client = null;
  clientUrl = undefined;
};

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
    ...coverStyle(id),
    detail: text(data.detail, 40) ?? '',
    ...(imageUrl ? { imageUrl } : {}),
  };
};

/**
 * Searches the catalog service. Returns null when the service isn't set up, the query is too
 * short or the call fails, so the caller can fall back to another catalog.
 */
export const searchCatalogApi = async (
  query: string,
  kind: CatalogKindQuery,
  filters: CatalogFilters = {},
): Promise<CatalogApiResult | null> => {
  const baseURL = catalogApiUrl();
  const q = query.trim();

  if (!baseURL || q.length < CATALOG_API.minQueryLength) {
    return null;
  }

  try {
    const response = await getClient(baseURL).get<ApiEnvelope<unknown[]> & { meta: { attribution?: unknown } | null }>(
      '/catalog/search',
      { params: { q, kind, limit: CATALOG_API.maxLimit, ...filterParams(filters) } },
    );
    const rows = Array.isArray(response.data.data) ? response.data.data : [];
    const attribution = text(response.data.meta?.attribution, 200);

    return {
      items: rows.map(toCatalogItem).filter((item): item is MediaItem => item !== null),
      ...(attribution ? { attribution } : {}),
    };
  } catch {
    return null;
  }
};
