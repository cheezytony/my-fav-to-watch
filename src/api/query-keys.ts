import type { CatalogFilters } from '@/api/catalog-filters';
import type { MediaCategory } from '@/types';

type KindFilter = MediaCategory | 'all';

/** Every query key in the app lives here, so invalidation always targets the same shapes. */
export const QUERY_KEYS = {
  me: ['me'] as const,
  /** The signed-in person's own friend invite code. */
  friendInvite: ['me', 'friend-invite'] as const,
  passkeys: ['me', 'passkeys'] as const,
  suggestions: (genres: string[]) => ['catalog', 'suggestions', [...genres].sort()] as const,
  handleAvailable: (handle: string) => ['handle-available', handle] as const,
  mediaLinks: (id: string, region: string | undefined) => ['catalog', 'links', id, region ?? 'auto'] as const,
  /** A title's links in every region, to reload them all at once. */
  mediaLinksOf: (id: string) => ['catalog', 'links', id] as const,
  watchRegion: ['watch-region'] as const,
  /** Every catalog answer: searches, suggestions, links and browse pages. */
  catalogAll: ['catalog'] as const,
  catalog: (params: { q: string; kind: KindFilter; filters: CatalogFilters }) => ['catalog', params] as const,
  /** Title, person and artist pages. Under catalog, so they stay off the device like searches. */
  browse: {
    title: (id: string) => ['catalog', 'title', id] as const,
    person: (id: string) => ['catalog', 'person', id] as const,
    artist: (id: string) => ['catalog', 'artist', id] as const,
  },
  library: {
    all: ['library'] as const,
    list: (params: Record<string, string>) => ['library', 'list', params] as const,
    entry: (id: string) => ['library', 'entry', id] as const,
    stats: ['library', 'stats'] as const,
  },
  /**
   * Reviews live on library entries, so their keys sit under library: every library write that
   * refreshes the library refreshes the reviews too.
   */
  reviews: {
    all: ['library', 'reviews'] as const,
    item: (itemId: string) => ['library', 'reviews', itemId] as const,
  },
  playlists: {
    all: ['playlists'] as const,
    list: ['playlists', 'list'] as const,
    detail: (id: string) => ['playlists', 'detail', id] as const,
  },
  groups: {
    all: ['groups'] as const,
    list: ['groups', 'list'] as const,
    detail: (id: string) => ['groups', 'detail', id] as const,
  },
  profile: {
    all: ['profile'] as const,
    detail: (handle: string) => ['profile', handle] as const,
  },
  people: ['people'] as const,
  /** People the viewer shares a playlist or group with, or who joined by a friend invite either way. */
  friends: ['people', 'friends'] as const,
  notifications: ['notifications'] as const,
  /** The watch calendar. Every schedule write refreshes all of it: a change in one place moves series episodes. */
  schedule: {
    all: ['schedule'] as const,
    settings: ['schedule', 'settings'] as const,
    events: (from: string, to: string) => ['schedule', 'events', { from, to }] as const,
    event: (id: string) => ['schedule', 'event', id] as const,
    prompts: ['schedule', 'prompts'] as const,
    series: ['schedule', 'series'] as const,
    seasons: (itemId: string) => ['schedule', 'seasons', itemId] as const,
    episodes: (itemId: string, season: number) => ['schedule', 'seasons', itemId, season] as const,
  },
  pushKey: ['push', 'key'] as const,
  /** Subscriptions and the updates feed. Subscribing or unsubscribing refreshes all of it. */
  updates: {
    all: ['updates'] as const,
    feed: ['updates', 'feed'] as const,
    unread: ['updates', 'unread'] as const,
    subscriptions: ['updates', 'subscriptions'] as const,
    status: (type: string, id: string) => ['updates', 'status', type, id] as const,
  },
} as const;
