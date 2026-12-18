import type { MediaItem } from '@/types';
import { COUNTRY_NAMES, COUNTRY_PATTERN } from './catalog-filters';
import { api } from './client';

export type ListenLink = { service: string; label: string; url: string; exact: boolean };

export type WatchProvider = { id: number; name: string; logoUrl?: string; url: string; direct: boolean };

export type WatchOfferKind = 'stream' | 'free' | 'rent' | 'buy';

export type ListenLinks = { type: 'listen'; region: string; links: ListenLink[] };

export type WatchLinks = {
  type: 'watch';
  region: string;
  regions: string[];
  pageUrl?: string;
  offers: Record<WatchOfferKind, WatchProvider[]>;
};

export type MediaLinks = ListenLinks | WatchLinks;

export const WATCH_OFFER_KINDS: readonly WatchOfferKind[] = ['stream', 'free', 'rent', 'buy'];

const LOGO_PATTERN = /^https:\/\/image\.tmdb\.org\/t\/p\/w\d+\/[\w-]+\.(jpg|png|svg)$/;

/** Only https links are opened; the service passes on outside data, so nothing is trusted as is. */
const httpsUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || value.length > 500) {
    return undefined;
  }

  try {
    return new URL(value).protocol === 'https:' ? value : undefined;
  } catch {
    return undefined;
  }
};

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

const toListenLink = (raw: unknown): ListenLink | null => {
  const data = (raw ?? {}) as Record<string, unknown>;
  const url = httpsUrl(data.url);
  const service = text(data.service, 30);
  const label = text(data.label, 40);

  return url && service && label ? { service, label, url, exact: data.exact === true } : null;
};

const toProvider = (raw: unknown): WatchProvider | null => {
  const data = (raw ?? {}) as Record<string, unknown>;
  const url = httpsUrl(data.url);
  const name = text(data.name, 60);
  const logoUrl = typeof data.logoUrl === 'string' && LOGO_PATTERN.test(data.logoUrl) ? data.logoUrl : undefined;

  if (!url || !name || typeof data.id !== 'number') {
    return null;
  }

  return { id: data.id, name, url, direct: data.direct === true, ...(logoUrl ? { logoUrl } : {}) };
};

const list = <T>(value: unknown, map: (raw: unknown) => T | null): T[] =>
  Array.isArray(value) ? value.map(map).filter((item): item is T => item !== null) : [];

/** Checks the service's answer and keeps only what the screen can safely show. */
export const toMediaLinks = (raw: unknown): MediaLinks | null => {
  const data = (raw ?? {}) as Record<string, unknown>;
  const region = typeof data.region === 'string' && COUNTRY_PATTERN.test(data.region) ? data.region : 'US';

  if (data.type === 'listen') {
    return { type: 'listen', region, links: list(data.links, toListenLink) };
  }

  if (data.type !== 'watch') {
    return null;
  }

  const offers = (data.offers ?? {}) as Record<string, unknown>;
  const pageUrl = httpsUrl(data.pageUrl);

  return {
    type: 'watch',
    region,
    regions: Array.isArray(data.regions) ? data.regions.filter((code): code is string => typeof code === 'string' && COUNTRY_PATTERN.test(code)) : [],
    ...(pageUrl ? { pageUrl } : {}),
    offers: {
      stream: list(offers.stream, toProvider),
      free: list(offers.free, toProvider),
      rent: list(offers.rent, toProvider),
      buy: list(offers.buy, toProvider),
    },
  };
};

/**
 * Where a title can be played. Without a country the service uses the one the request comes
 * from. The title and artist go along for music the service hasn't saved.
 */
export const fetchMediaLinks = async (item: MediaItem, region: string | undefined, signal?: AbortSignal): Promise<{ links: MediaLinks | null; attribution?: string }> => {
  const response = await api.get<{ data: unknown; meta: { attribution?: string } | null }>(`/catalog/items/${encodeURIComponent(item.id)}/links`, {
    params: { region, title: item.title, ...(item.creator ? { creator: item.creator } : {}) },
    signal,
  });

  return { links: toMediaLinks(response.data.data), attribution: text(response.data.meta?.attribution, 200) };
};

const displayNames = ((): { of: (code: string) => string | undefined } | null => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

/** "NG" → "Nigeria". Falls back to the app's own list, then the code. */
export const countryName = (code: string): string => {
  try {
    return displayNames?.of(code) ?? COUNTRY_NAMES[code] ?? code;
  } catch {
    return COUNTRY_NAMES[code] ?? code;
  }
};
