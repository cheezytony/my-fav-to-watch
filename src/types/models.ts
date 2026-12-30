export type MediaKind = 'movie' | 'show' | 'album' | 'track';

/**
 * The ways titles are grouped: the four kinds, and anime. Anime is a category across films and
 * shows, not a kind of its own, so an anime film is still a movie and shows under both.
 */
export type MediaCategory = MediaKind | 'anime';

/** How far someone got with a title. `unwatched` keeps the entry but takes back the watched or heard mark. */
export type EntryStatus = 'finished' | 'in-progress' | 'on-repeat' | 'unwatched';

export type Visibility = 'public' | 'private';

export type MediaItem = {
  id: string;
  kind: MediaKind;
  title: string;
  creator: string;
  /** Leading actors, billed first. Movies only. */
  cast?: string[];
  /** The album a track is on. Tracks only. */
  album?: string;
  year: number;
  genres: string[];
  /**
   * Where it comes from, as an ISO 3166-1 alpha-2 code: the production country for films and
   * shows, the artist's country for music. Missing when the source doesn't say.
   */
  country?: string;
  /** True for anime films and shows: animated and Japanese. Left out for everything else. */
  anime?: boolean;
  /** Two colours used to draw the poster or cover art. */
  palette: [string, string];
  /** Picks one of the generated cover patterns. */
  motif: number;
  detail: string;
  /** Real poster or cover art, when the catalog source has one. The generated cover shows until it loads. */
  imageUrl?: string;
};

export type User = {
  id: string;
  handle: string;
  name: string;
  bio: string;
  email?: string;
  /** False while the profile lives only on this device, with neither a password nor a passkey yet. */
  hasAccount: boolean;
  /** Older stored sessions lack these until the profile is fetched again. */
  hasPassword?: boolean;
  passkeyCount?: number;
  favoriteGenres: string[];
  avatarPalette: [string, string];
  isProfilePublic: boolean;
  createdAt: string;
};

/** One of the person's passkeys. The key itself never leaves their device. */
export type Passkey = {
  id: string;
  name: string;
  /** Synced across their devices by a password manager, such as iCloud Keychain. */
  synced: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

export type PublicUser = Pick<User, 'id' | 'handle' | 'name' | 'bio' | 'avatarPalette' | 'favoriteGenres'>;

export type LibraryEntry = {
  id: string;
  userId: string;
  item: MediaItem;
  status: EntryStatus;
  rating: number;
  note: string;
  isPublic: boolean;
  addedAt: string;
  /** When the entry last changed. Missing from copies saved before the API sent it. */
  updatedAt?: string;
};

/** Someone's review of a title: the rating and note on their library entry for it. */
export type Review = {
  entryId: string;
  user: PublicUser;
  /** 0 to 5; 0 means not rated. */
  rating: number;
  note: string;
  status: EntryStatus;
  /** False when only its writer can see it. */
  isPublic: boolean;
  reviewedAt: string;
  /** True when the viewer asked this person for it. */
  requested: boolean;
};

/** An ask for a review, from the side of whoever is looking: the other person and when. */
export type ReviewRequest = {
  id: string;
  user: PublicUser;
  requestedAt: string;
};

/** Everything about one title's reviews that the viewer may see. */
export type ItemReviews = {
  itemId: string;
  /** The viewer's own library entry for the title, reviewed or not. */
  myEntryId: string | null;
  mine: Review | null;
  /** Friends' reviews, newest first. */
  friends: Review[];
  /** Friends the viewer asked whose review isn't in yet. */
  pending: ReviewRequest[];
  /** Friends who asked for the viewer's review and can't see one yet. */
  askedOfMe: ReviewRequest[];
};

export type PlaylistItemDetails = {
  addedAt: string;
  myRating: number;
};

export type Playlist = {
  id: string;
  title: string;
  description: string;
  visibility: Visibility;
  owner: PublicUser;
  members: PublicUser[];
  /** Members who may rename it and change its titles, the owner first. Missing from copies saved before editors existed. */
  editorIds?: string[];
  /** Whether the viewer is one of the editors. Missing from copies saved before editors existed. */
  canEdit?: boolean;
  items: MediaItem[];
  /**
   * When each title went in and the viewer's own library rating (0 when not rated), keyed by item
   * id. Missing from playlists saved on the device before the API sent it.
   */
  itemDetails?: Record<string, PlaylistItemDetails>;
  inviteCode: string;
  palette: [string, string];
  groupId: string | null;
  updatedAt: string;
};

export type Group = {
  id: string;
  name: string;
  description: string;
  visibility: Visibility;
  owner: PublicUser;
  members: PublicUser[];
  /** Members who may rename it and start playlists in it, the owner first. Missing from copies saved before editors existed. */
  editorIds?: string[];
  /** Whether the viewer is one of the editors. Missing from copies saved before editors existed. */
  canEdit?: boolean;
  playlists: Pick<Playlist, 'id' | 'title' | 'palette' | 'visibility'>[];
  inviteCode: string;
  palette: [string, string];
  createdAt: string;
};

/** What an invite code opens. A friend invite carries the inviter's handle; alreadyMember means you're friends already. */
export type JoinTarget = {
  type: 'playlist' | 'group' | 'friend';
  id: string;
  name: string;
  alreadyMember: boolean;
  handle?: string;
};

/** Your own friend invite: one code, not tied to a playlist or group. */
export type FriendInvite = { code: string };

/** What someone can subscribe to: a playlist, a group, or another person's library. */
export type SubscriptionTargetType = 'playlist' | 'group' | 'library';

export type UpdateKind =
  | 'titles-added'
  | 'titles-removed'
  | 'joined'
  | 'playlist-added'
  | 'added'
  | 'started'
  | 'finished'
  | 'on-repeat'
  | 'rated';

export type SubscriptionTarget = {
  type: SubscriptionTargetType;
  id: string;
  /** The playlist's or group's name, or for a library its owner's name. */
  name: string;
  handle?: string;
  /** The app route it opens. */
  link: string;
  palette: [string, string];
};

export type Subscription = { target: SubscriptionTarget; subscribedAt: string };

/** Changes by one person, of one kind, to one playlist, group or library, close together. */
export type UpdateStory = {
  id: string;
  kind: UpdateKind;
  text: string;
  target: SubscriptionTarget;
  actor: PublicUser;
  items: { item: MediaItem; rating: number | null }[];
  count: number;
  subject?: { id: string; title: string; link: string };
  at: string;
  unread: boolean;
};

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  link: string | null;
};

/** How many titles of each kind a library holds. */
/** How many titles of each kind, and how many of the films and shows are anime. */
export type KindCounts = Record<MediaCategory, number>;

export type PublicProfile = {
  user: PublicUser;
  stats: KindCounts;
  library: LibraryEntry[];
  /** Titles they rated or wrote a note on, most recently changed first. Missing from copies saved before reviews existed. */
  reviews?: LibraryEntry[];
  playlists: Playlist[];
  isPrivate: boolean;
};

export type Session = {
  token: string;
  user: User;
};

/** A weekly watch time: weekday 0 (Sunday) to 6, start and end in minutes after midnight. */
export type WeeklySlot = { day: number; start: number; end: number };

export type ScheduleSettings = {
  timeZone: string;
  slots: WeeklySlot[];
  /** How many episodes of one series a new series fills in a day. */
  episodesPerDay: number;
  /** False while the starting watch times are shown and nothing is saved yet. */
  saved: boolean;
};

export type WatchEventStatus = 'planned' | 'watched' | 'missed';

/** A film or one episode on the watch calendar. */
export type WatchEvent = {
  id: string;
  item: MediaItem;
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  startsAt: string;
  endsAt: string;
  status: WatchEventStatus;
  /** Placed by hand, so it stays put. Episodes a series filled in move when times change. */
  pinned: boolean;
  planId: string | null;
  /** It has ended and nobody has said yet whether it was watched. */
  needsAnswer: boolean;
};

export type SeriesPlanStatus = 'active' | 'paused' | 'done';

/** A show filling someone's watch times, episode by episode. */
export type SeriesPlan = {
  id: string;
  item: MediaItem;
  startSeason: number;
  startEpisode: number;
  episodesPerDay: number;
  status: SeriesPlanStatus;
  next: { eventId: string; season: number; episode: number; title: string | null; startsAt: string } | null;
  upcomingCount: number;
};

export type ShowSeason = { season: number; name: string; episodeCount: number };

export type ShowEpisode = { season: number; episode: number; title: string; minutes: number; airDate: string | null };
