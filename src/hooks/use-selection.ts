import { useCallback, useMemo, useState } from 'react';
import { MAX_PICKS } from '@/features/catalog/picks';
import { everySelected, selectEvery, toggleSelected, unselectEvery } from '@/features/lists/selection';

export type Selection<T> = {
  /** Whether rows pick instead of opening. */
  selecting: boolean;
  setSelecting: (on: boolean) => void;
  picked: readonly T[];
  isPicked: (key: string) => boolean;
  /** The most one change takes are picked, so only picked rows can still be pressed. */
  full: boolean;
  toggle: (row: T) => void;
  /** Picks every row given, or lets them all go when every one is already picked. */
  toggleAll: (rows: readonly T[]) => void;
  allPicked: (rows: readonly T[]) => boolean;
  /** Lets these rows go, by key, such as after they were removed. */
  drop: (keys: readonly string[]) => void;
  clear: () => void;
};

/**
 * Rows picked in a list (the library, a playlist) for one change to all of them. Picks stay while
 * the search or filters change, so titles found by different searches can go together.
 */
export const useSelection = <T,>(keyOf: (row: T) => string, max: number = MAX_PICKS): Selection<T> => {
  const [selecting, setSelectingState] = useState(false);
  const [picked, setPicked] = useState<readonly T[]>([]);
  const keys = useMemo(() => new Set(picked.map(keyOf)), [picked, keyOf]);

  const toggle = useCallback((row: T) => setPicked((current) => toggleSelected(current, row, keyOf, max)), [keyOf, max]);
  const toggleAll = useCallback(
    (rows: readonly T[]) =>
      setPicked((current) => (everySelected(current, rows, keyOf) ? unselectEvery(current, rows, keyOf) : selectEvery(current, rows, keyOf, max))),
    [keyOf, max],
  );
  const drop = useCallback(
    (gone: readonly string[]) => {
      const set = new Set(gone);

      setPicked((current) => current.filter((row) => !set.has(keyOf(row))));
    },
    [keyOf],
  );
  const clear = useCallback(() => setPicked([]), []);
  // Ending selection lets the picks go: the bulk actions only show while selecting.
  const setSelecting = useCallback((on: boolean) => {
    setSelectingState(on);

    if (!on) {
      setPicked([]);
    }
  }, []);
  const isPicked = useCallback((key: string) => keys.has(key), [keys]);
  const allPicked = useCallback((rows: readonly T[]) => everySelected(picked, rows, keyOf), [picked, keyOf]);

  return { selecting, setSelecting, picked, isPicked, full: picked.length >= max, toggle, toggleAll, allPicked, drop, clear };
};
