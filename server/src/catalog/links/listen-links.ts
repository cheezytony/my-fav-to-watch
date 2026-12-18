import { withoutFeatures } from '../text.js';
import type { LinkSubject, ListenLink } from './media-links.js';

export type ListenService = 'spotify' | 'appleMusic' | 'youtubeMusic' | 'youtube' | 'deezer' | 'audiomack';

/** Exact pages found for a title, by service. */
export type ExactLinks = Partial<Record<ListenService, string>>;

type Service = {
  key: ListenService;
  label: string;
  /** Hosts an exact link may point to, so a strange answer is never passed on. */
  hosts: RegExp;
  /** A search for the title, used when no exact page is known. */
  search: (query: string, region: string) => string;
};

const q = encodeURIComponent;

/** The music apps shown, in order. Each one is a search when no exact page is known. */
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
    hosts: /^music\.apple\.com$/,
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
    hosts: /^www\.youtube\.com$/,
    search: (query) => `https://www.youtube.com/results?search_query=${q(query)}`,
  },
  {
    key: 'deezer',
    label: 'Deezer',
    hosts: /^(www\.)?deezer\.com$/,
    search: (query) => `https://www.deezer.com/search/${q(query)}`,
  },
  {
    key: 'audiomack',
    label: 'Audiomack',
    hosts: /^audiomack\.com$/,
    search: (query) => `https://audiomack.com/search?q=${q(query)}`,
  },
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

/** The Apple Music page for an iTunes album or song id, in the listener's country store. */
export const appleMusicUrl = (kind: 'album' | 'track', itunesId: string, region: string): string =>
  `https://music.apple.com/${region.toLowerCase()}/${kind === 'album' ? 'album' : 'song'}/${q(itunesId)}`;

/** "Essence (feat. Tems)" by "Wizkid" → "Essence Wizkid": what a person would type into a search box. */
export const listenQuery = (subject: LinkSubject): string =>
  `${withoutFeatures(subject.title)} ${subject.creator}`.replace(/\s+/g, ' ').trim();

/** Every music app, opening the exact page where one was found and a search for the title everywhere else. */
export const buildListenLinks = (subject: LinkSubject, region: string, exact: ExactLinks = {}): ListenLink[] => {
  const query = listenQuery(subject);

  return LISTEN_SERVICES.map((service): ListenLink => {
    const url = httpsOn(exact[service.key], service.hosts);

    return url
      ? { service: service.key, label: service.label, url, exact: true }
      : { service: service.key, label: service.label, url: service.search(query, region), exact: false };
  });
};
