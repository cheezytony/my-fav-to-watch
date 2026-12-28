export type MediaKind = 'movie' | 'show' | 'album' | 'track';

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

export type JoinTarget = {
  type: 'playlist' | 'group';
  id: string;
  name: string;
  alreadyMember: boolean;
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
export type KindCounts = Record<MediaKind, number>;

export type PublicProfile = {
  user: PublicUser;
  stats: KindCounts;
  library: LibraryEntry[];
  playlists: Playlist[];
  isPrivate: boolean;
};

export type Session = {
  token: string;
  user: User;
};
