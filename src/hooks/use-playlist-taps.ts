import { useCallback, useRef, useState } from 'react';
import { rememberItems } from '@/api/item-memory';
import { missingItemIds, type PlaylistTapNote, type PlaylistTapState } from '@/features/playlists/add-to-playlists';
import { canUndo, pressUndoFor } from '@/features/undo/undo-notes';
import { useAddToPlaylists, useTakeBackFromPlaylist } from '@/hooks/api/use-playlists';
import type { ApiError, MediaItem, Playlist } from '@/types';

export type PlaylistTaps = {
  /** Playlists tapped in this picker, by id: going in, in, or coming back out. */
  states: ReadonlyMap<string, PlaylistTapState>;
  /** What the last tap did. */
  note: PlaylistTapNote | null;
  /** Adds the titles to the playlist, or, when this picker just added them, takes them back out. */
  tap: (playlist: Playlist) => void;
};

const FALLBACK_ERROR = 'Something went wrong. Try again.';

/**
 * The playlist picker's taps: a tap puts the titles in that playlist at once, and a second tap on
 * the same playlist takes back out only the titles the first tap added. While the add's Undo
 * pop-up is up, that second tap is the same as pressing Undo there, so there is one undo, not two.
 * After that, the second tap takes them back out itself. A playlist that is busy ignores taps until
 * its answer is in.
 */
export const usePlaylistTaps = (items: readonly MediaItem[]): PlaylistTaps => {
  const add = useAddToPlaylists();
  const takeBack = useTakeBackFromPlaylist();
  const [states, setStates] = useState<ReadonlyMap<string, PlaylistTapState>>(new Map());
  const [note, setNote] = useState<PlaylistTapNote | null>(null);
  // Read inside tap so two quick taps on one playlist see each other.
  const statesRef = useRef(states);
  // Each playlist's latest add, so a second tap can press its Undo while that is on offer.
  const addsRef = useRef(new Map<string, Parameters<typeof add.mutateAsync>[0]>());
  // Playlists whose add is still on its way to the server.
  const sendingRef = useRef(new Set<string>());

  const setState = useCallback((playlistId: string, state: PlaylistTapState | null): void => {
    const next = new Map(statesRef.current);

    if (state) {
      next.set(playlistId, state);
    } else {
      next.delete(playlistId);
    }

    statesRef.current = next;
    setStates(next);
  }, []);

  const tap = useCallback(
    (playlist: Playlist): void => {
      const current = statesRef.current.get(playlist.id);
      const playlistTitle = playlist.title;

      if (current?.kind === 'adding' || current?.kind === 'removing') {
        return;
      }

      const lastAdd = addsRef.current.get(playlist.id);

      // Its Undo is still on offer: press that, so the pop-up and the picker agree.
      if (lastAdd && canUndo(lastAdd)) {
        pressUndoFor(lastAdd);

        return;
      }

      if (sendingRef.current.has(playlist.id)) {
        return;
      }

      if (current?.kind === 'added') {
        const { itemIds } = current;

        setState(playlist.id, { kind: 'removing', itemIds });
        // mutateAsync, not mutate: each tap keeps its own answer when several playlists are busy at once.
        takeBack.mutateAsync({ playlistId: playlist.id, itemIds }).then(
          () => {
            setState(playlist.id, null);
            setNote({ kind: 'removed', playlistTitle, count: itemIds.length });
          },
          (error: ApiError) => {
            setState(playlist.id, { kind: 'added', itemIds });
            setNote({ kind: 'remove-failed', playlistTitle, count: itemIds.length, message: error.message || FALLBACK_ERROR });
          },
        );

        return;
      }

      const fresh = missingItemIds(playlist, items.map((item) => item.id));
      const freshItems = items.filter((item) => fresh.includes(item.id));

      if (freshItems.length === 0) {
        return;
      }

      const input = { items: freshItems, playlistIds: [playlist.id] };

      rememberItems([...freshItems]);
      // Shown as added at once, while the request goes; the pop-up offers Undo.
      addsRef.current.set(playlist.id, input);
      sendingRef.current.add(playlist.id);
      setState(playlist.id, { kind: 'added', itemIds: fresh });
      setNote({ kind: 'added', playlistTitle, count: fresh.length });
      add.mutate(input, {
        onSuccess: (outcome) => {
          sendingRef.current.delete(playlist.id);

          const failure = outcome.failed[0];

          if (failure) {
            setState(playlist.id, null);
            setNote({ kind: 'add-failed', playlistTitle, count: freshItems.length, message: failure.error.message || FALLBACK_ERROR });
          }
        },
        onError: (error: ApiError) => {
          sendingRef.current.delete(playlist.id);
          setState(playlist.id, null);
          setNote({ kind: 'add-failed', playlistTitle, count: freshItems.length, message: error.message || FALLBACK_ERROR });
        },
        onUndone: () => {
          setState(playlist.id, null);
          setNote({ kind: 'removed', playlistTitle, count: fresh.length });
        },
      });
    },
    [add, items, setState, takeBack],
  );

  return { states, note, tap };
};
