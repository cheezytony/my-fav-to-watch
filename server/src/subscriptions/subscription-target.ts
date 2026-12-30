/** What someone can subscribe to: a playlist, a group, or another person's library. */
export const TARGET_TYPES = ['playlist', 'group', 'library'] as const;

export type TargetType = (typeof TARGET_TYPES)[number];

/**
 * What changed. Playlists: titles added or taken out, someone joined. Groups: someone joined, a
 * playlist was started in it (and the activity of its playlists, for those who can see them).
 * Libraries: a public title added, started, finished, put on repeat or rated.
 */
export const UPDATE_KINDS = [
  'titles-added',
  'titles-removed',
  'joined',
  'playlist-added',
  'added',
  'started',
  'finished',
  'on-repeat',
  'rated',
] as const;

export type UpdateKind = (typeof UPDATE_KINDS)[number];
