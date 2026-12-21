import type { ApiError, MediaItem, Playlist } from '@/types';

/** What happened when titles went to several playlists: each playlist is its own request. */
export type PlaylistsAddOutcome = {
  added: Playlist[];
  failed: { playlistId: string; error: ApiError }[];
};

/**
 * The ids of the playlists that already hold the title, or every one of the titles when given
 * several. A playlist that holds only some of them can still take the rest.
 */
export const playlistsHolding = (playlists: readonly Playlist[], itemIds: string | readonly string[]): ReadonlySet<string> => {
  const wanted = typeof itemIds === 'string' ? [itemIds] : itemIds;

  return new Set(
    playlists
      .filter((playlist) => wanted.length > 0 && wanted.every((id) => playlist.items.some((item) => item.id === id)))
      .map((playlist) => playlist.id),
  );
};

/** The playlists with the titles put at the end of each picked one, leaving out any it already holds. */
export const withItemsInPlaylists = (playlists: readonly Playlist[], playlistIds: readonly string[], items: readonly MediaItem[]): Playlist[] => {
  const picked = new Set(playlistIds);

  return playlists.map((playlist) => {
    if (!picked.has(playlist.id)) {
      return playlist;
    }

    const held = new Set(playlist.items.map((item) => item.id));
    const fresh: MediaItem[] = [];

    items.forEach((item) => {
      if (!held.has(item.id)) {
        held.add(item.id);
        fresh.push(item);
      }
    });

    return fresh.length > 0 ? { ...playlist, items: [...playlist.items, ...fresh] } : playlist;
  });
};

/** The playlists as the server sent them back, and the ones it refused as they were before the optimistic add. */
export const settledPlaylists = (current: readonly Playlist[], previous: readonly Playlist[], outcome: PlaylistsAddOutcome): Playlist[] => {
  const saved = new Map(outcome.added.map((playlist) => [playlist.id, playlist]));
  const before = new Map(previous.map((playlist) => [playlist.id, playlist]));
  const refused = new Set(outcome.failed.map((failure) => failure.playlistId));

  return current.map((playlist) => saved.get(playlist.id) ?? (refused.has(playlist.id) ? (before.get(playlist.id) ?? playlist) : playlist));
};

/** Pairs each picked playlist id with its request's result, in the order they were picked. */
export const sortPlaylistResults = (playlistIds: readonly string[], results: readonly PromiseSettledResult<Playlist>[]): PlaylistsAddOutcome =>
  playlistIds.reduce<PlaylistsAddOutcome>(
    (outcome, playlistId, index) => {
      const result = results[index];

      if (result?.status === 'fulfilled') {
        return { ...outcome, added: [...outcome.added, result.value] };
      }

      const error: ApiError = (result?.reason as ApiError | undefined) ?? { code: 'UNKNOWN', message: 'Something went wrong.' };

      return { ...outcome, failed: [...outcome.failed, { playlistId, error }] };
    },
    { added: [], failed: [] },
  );

const playlistCount = (count: number): string => `${count} ${count === 1 ? 'playlist' : 'playlists'}`;

/** The button under the playlist picker: how many playlists it will add the title to. */
export const addToPlaylistsLabel = (count: number): string => (count > 0 ? `Add to ${playlistCount(count)}` : 'Add to playlists');

/** The lines shown after a save: which playlists took the title, or titles, and which didn't. */
export const playlistsAddMessages = (
  outcome: PlaylistsAddOutcome,
  titleOf: (playlistId: string) => string | undefined,
  itemCount = 1,
): { success?: string; error?: string } => {
  const names = (ids: string[]): string =>
    ids
      .map((id) => titleOf(id))
      .filter((name): name is string => Boolean(name))
      .map((name) => `“${name}”`)
      .join(', ');
  const success = outcome.added.length > 0 ? `Added to ${names(outcome.added.map((playlist) => playlist.id)) || playlistCount(outcome.added.length)}.` : undefined;
  const failedNames = names(outcome.failed.map((failure) => failure.playlistId));
  const error =
    outcome.failed.length > 0
      ? `Couldn’t add ${itemCount > 1 ? 'them' : 'it'} to ${failedNames || playlistCount(outcome.failed.length)}. ${outcome.failed[0]?.error.message ?? ''}`.trim()
      : undefined;

  return { ...(success ? { success } : {}), ...(error ? { error } : {}) };
};
