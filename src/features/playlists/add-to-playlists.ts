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

/** The titles a playlist doesn't hold yet: the ones a tap on it would add, and its undo would take back out. */
export const missingItemIds = (playlist: Playlist | undefined, itemIds: readonly string[]): string[] => {
  const held = new Set((playlist?.items ?? []).map((item) => item.id));

  return itemIds.filter((id) => !held.has(id));
};

/** The playlists with some titles taken out of one of them, the rest keeping their order. */
export const withoutItemsInPlaylist = (playlists: readonly Playlist[], playlistId: string, itemIds: readonly string[]): Playlist[] => {
  const gone = new Set(itemIds);

  return playlists.map((playlist) =>
    playlist.id === playlistId && playlist.items.some((item) => gone.has(item.id))
      ? { ...playlist, items: playlist.items.filter((item) => !gone.has(item.id)) }
      : playlist,
  );
};

/** Where one playlist stands in the picker after the person tapped it. */
export type PlaylistTapState =
  | { kind: 'adding' }
  | { kind: 'added'; itemIds: string[] }
  | { kind: 'removing'; itemIds: string[] };

/** What the last tap in the picker did, for the line under it. */
export type PlaylistTapNote =
  | { kind: 'added' | 'removed'; playlistTitle: string; count: number }
  | { kind: 'add-failed' | 'remove-failed'; playlistTitle: string; count: number; message: string };

/** The line under the picker after the last tap: what just went in or came out, or what went wrong. */
export const playlistTapMessage = (note: PlaylistTapNote): { success?: string; error?: string } => {
  const them = note.count > 1 ? 'them' : 'it';
  const name = `“${note.playlistTitle}”`;

  switch (note.kind) {
    case 'added':
      return { success: `Added to ${name}. Tap it again to take ${them} back out.` };
    case 'removed':
      return { success: `Took ${them} back out of ${name}.` };
    case 'add-failed':
      return { error: `Couldn’t add ${them} to ${name}. ${note.message}`.trim() };
    case 'remove-failed':
      return { error: `Couldn’t take ${them} out of ${name}. ${note.message}`.trim() };
  }
};
