import type { TmdbWatchProvider, TmdbWatchProviders } from '../providers/tmdb-watch.types.js';
import type { WatchLinks, WatchOffers, WatchProvider } from './media-links.js';

const q = encodeURIComponent;

/**
 * Services whose own search can be opened with the title, matched on TMDB's provider name. A phone
 * with the service's app installed usually opens these in the app. Anything else opens the
 * title's TMDB watch page, which links to every service through JustWatch.
 */
const SERVICE_SEARCH: readonly { match: RegExp; search: (title: string) => string }[] = [
  { match: /^netflix\b/i, search: (title) => `https://www.netflix.com/search?q=${q(title)}` },
  { match: /^amazon (prime )?video\b/i, search: (title) => `https://www.primevideo.com/search?phrase=${q(title)}` },
  { match: /^disney plus\b|^disney\+/i, search: (title) => `https://www.disneyplus.com/search?q=${q(title)}` },
  { match: /^apple tv\b/i, search: (title) => `https://tv.apple.com/search?term=${q(title)}` },
  { match: /^google play movies\b/i, search: (title) => `https://play.google.com/store/search?q=${q(title)}&c=movies` },
  { match: /^youtube\b/i, search: (title) => `https://www.youtube.com/results?search_query=${q(title)}` },
  { match: /^hulu\b/i, search: (title) => `https://www.hulu.com/search?q=${q(title)}` },
  { match: /^crunchyroll\b/i, search: (title) => `https://www.crunchyroll.com/search?q=${q(title)}` },
];

const PAGE_HOST = /^(www\.)?themoviedb\.org$/;
const LOGO_PATH = /^\/[\w-]+\.(jpg|png|svg)$/;

/** TMDB's watch page for the title, only if it really is one. */
const pageUrlOf = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || raw.length > 300) {
    return undefined;
  }

  try {
    const url = new URL(raw);

    return url.protocol === 'https:' && PAGE_HOST.test(url.hostname) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

const toProvider = (
  raw: TmdbWatchProvider,
  title: string,
  logoBase: string,
  pageUrl: string | undefined,
): WatchProvider | null => {
  const name = typeof raw.provider_name === 'string' ? raw.provider_name.trim().slice(0, 60) : '';

  if (!name || typeof raw.provider_id !== 'number') {
    return null;
  }

  const own = SERVICE_SEARCH.find((service) => service.match.test(name));
  const url = own?.search(title) ?? pageUrl;

  if (!url) {
    return null;
  }

  return {
    id: raw.provider_id,
    name,
    ...(raw.logo_path && LOGO_PATH.test(raw.logo_path) ? { logoUrl: `${logoBase}${raw.logo_path}` } : {}),
    url,
    direct: Boolean(own),
  };
};

/** Best known first, each service once. */
const providers = (
  list: TmdbWatchProvider[][],
  title: string,
  logoBase: string,
  pageUrl: string | undefined,
  skip = new Set<number>(),
): WatchProvider[] => {
  const seen = new Set(skip);

  return list
    .flat()
    .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
    .map((raw) => toProvider(raw, title, logoBase, pageUrl))
    .filter((provider): provider is WatchProvider => {
      if (!provider || seen.has(provider.id)) {
        return false;
      }

      seen.add(provider.id);

      return true;
    });
};

/** Where one title can be watched in one country, grouped as the app shows it. */
export const buildWhereToWatch = (
  answer: TmdbWatchProviders,
  title: string,
  region: string,
  logoBase: string,
): WatchLinks => {
  const results = answer.results ?? {};
  const regions = Object.keys(results)
    .filter((code) => /^[A-Z]{2}$/.test(code))
    .sort();
  const here = results[region] ?? {};
  const pageUrl = pageUrlOf(here.link);
  const stream = providers([here.flatrate ?? []], title, logoBase, pageUrl);
  // A service that streams it with a subscription isn't listed again as free with ads.
  const free = providers([here.free ?? [], here.ads ?? []], title, logoBase, pageUrl, new Set(stream.map((p) => p.id)));
  const offers: WatchOffers = {
    stream,
    free,
    rent: providers([here.rent ?? []], title, logoBase, pageUrl),
    buy: providers([here.buy ?? []], title, logoBase, pageUrl),
  };

  return { type: 'watch', region, regions, ...(pageUrl ? { pageUrl } : {}), offers };
};
