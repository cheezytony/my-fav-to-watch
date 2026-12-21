import { useCallback, useMemo, useState } from 'react';
import { allPicked, pickEvery, togglePick, unpickEvery } from '@/features/catalog/page-picks';
import { MAX_PICKS } from '@/features/catalog/picks';
import type { MediaItem } from '@/types';

export type PagePicks = {
  /** Whether rows pick titles instead of opening them. */
  selecting: boolean;
  setSelecting: (on: boolean) => void;
  picked: readonly MediaItem[];
  isPicked: (id: string) => boolean;
  /** The most one add takes are picked, so only picked rows can still be pressed. */
  full: boolean;
  toggle: (item: MediaItem) => void;
  /** Picks every title in a list, or lets them all go when every one is already picked. */
  toggleAll: (items: readonly MediaItem[]) => void;
  allPicked: (items: readonly MediaItem[]) => boolean;
  remove: (id: string) => void;
  clear: () => void;
};

/**
 * Titles picked on a browse page (a discography, a filmography, a tracklist) to add to the library
 * or a playlist in one go. Picks stay when selecting ends, so the same titles can go to a playlist
 * after the library.
 */
export const usePagePicks = (max = MAX_PICKS): PagePicks => {
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<readonly MediaItem[]>([]);
  const ids = useMemo(() => new Set(picked.map((item) => item.id)), [picked]);

  const toggle = useCallback((item: MediaItem) => setPicked((current) => togglePick(current, item, max)), [max]);
  const toggleAll = useCallback(
    (items: readonly MediaItem[]) => setPicked((current) => (allPicked(current, items) ? unpickEvery(current, items) : pickEvery(current, items, max))),
    [max],
  );
  const remove = useCallback((id: string) => setPicked((current) => current.filter((item) => item.id !== id)), []);
  const clear = useCallback(() => setPicked([]), []);
  const isPicked = useCallback((id: string) => ids.has(id), [ids]);
  const everyPicked = useCallback((items: readonly MediaItem[]) => allPicked(picked, items), [picked]);

  return { selecting, setSelecting, picked, isPicked, full: picked.length >= max, toggle, toggleAll, allPicked: everyPicked, remove, clear };
};
