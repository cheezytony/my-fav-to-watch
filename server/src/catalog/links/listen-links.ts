import type { OdesliLinks } from '../providers/odesli.types.js';
import type { LinkSubject, ListenLink } from './media-links.js';

type Service = {
  key: string;
  label: string;
  /** Hosts an exact link may point to, so a strange answer is never passed on. */
  hosts: RegExp;
  /** A search for the title, used when no exact link is known. Only the main services have one. */
  search?: (query: string, region: string) => string;
};

const q = encodeURIComponent;

/**
 * The music apps shown, in order. Odesli's keys for them. Spotify, Apple Music, YouTube Music and
 * YouTube are always shown, as a search when no exact link is known; the rest only when exact.
 */
export const LISTEN_SERVICES: readonly Service[] = [
  {
    key: 'spotify',
    label: 'Spotify',
    hosts: /^open\.spotify\.com$/,
    search: (query) => `https://open.spotify.com/search/${q(query)}`,
  },
  {
    key: 'appleMusic',
    label: 'Apple Music',
    hosts: /^(geo\.)?music\.apple\.com$/,
    search: (query, region) => `https://music.apple.com/${region.toLowerCase()}/search?term=${q(query)}`,
  },
  {
    key: 'youtubeMusic',
    label: 'YouTube Music',
    hosts: /^music\.youtube\.com$/,
    search: (query) => `https://music.youtube.com/search?q=${q(query)}`,
  },
  {
    key: 'youtube',
    label: 'YouTube',
    hosts: /^(www\.|m\.)?youtube\.com$|^youtu\.be$/,
    search: (query) => `https://www.youtube.com/results?search_query=${q(query)}`,
  },
  { key: 'boomplay', label: 'Boomplay', hosts: /^(www\.)?boomplay\.com$/ },
  { key: 'audiomack', label: 'Audiomack', hosts: /^(www\.)?audiomack\.com$/ },
  { key: 'deezer', label: 'Deezer', hosts: /^(www\.)?deezer\.com$/ },
  { key: 'tidal', label: 'Tidal', hosts: /^(listen\.)?tidal\.com$/ },
  { key: 'amazonMusic', label: 'Amazon Music', hosts: /^music\.amazon\.[a-z.]+$/ },
  { key: 'soundcloud', label: 'SoundCloud', hosts: /^(www\.)?soundcloud\.com$/ },
  { key: 'anghami', label: 'Anghami', hosts: /^play\.anghami\.com$/ },
];

const httpsOn = (raw: unknown, hosts: RegExp): string | undefined => {
  if (typeof raw !== 'string' || raw.length > 500) {
    return undefined;
  }

  try {
    const url = new URL(raw);

    return url.protocol === 'https:' && hosts.test(url.hostname) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

/** "Essence (feat. Tems)" by "Wizkid" → "Essence Wizkid": what a person would type into a search box. */
export const listenQuery = (subject: LinkSubject): string =>
  `${subject.title.replace(/\s*[([](feat|ft|with)\.?\s[^)\]]*[)\]]/gi, '')} ${subject.creator}`
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Exact links from Odesli where it found the title, then a search on each main service it didn't.
 * With no Odesli answer at all, every main service gets a search.
 */
export const buildListenLinks = (subject: LinkSubject, region: string, odesli?: OdesliLinks | null): ListenLink[] => {
  const query = listenQuery(subject);

  return LISTEN_SERVICES.flatMap((service): ListenLink[] => {
    const exact = httpsOn(odesli?.linksByPlatform?.[service.key]?.url, service.hosts);

    if (exact) {
      return [{ service: service.key, label: service.label, url: exact, exact: true }];
    }

    return service.search
      ? [{ service: service.key, label: service.label, url: service.search(query, region), exact: false }]
      : [];
  });
};
