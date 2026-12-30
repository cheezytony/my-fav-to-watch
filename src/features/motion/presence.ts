import { MOTION } from '@/theme';

/** One child of a list, and whether it is on its way out. */
export type PresenceEntry<T> = { key: string; value: T; leaving: boolean };

/** How many keys arrived and how many left between two passes. */
export const presenceChanges = (before: readonly string[], after: readonly string[]): { arrived: number; left: number } => {
  const was = new Set(before);
  const now = new Set(after);

  return {
    arrived: after.filter((key) => !was.has(key)).length,
    left: before.filter((key) => !now.has(key)).length,
  };
};

/**
 * Whether a change is small enough to animate: a row or two coming or going slides, while a new filter that
 * swaps a long list swaps it at once, so a big change never keeps anyone waiting.
 */
export const isCalmChange = ({ arrived, left }: { arrived: number; left: number }, maxBatch: number = MOTION.layout.maxBatch): boolean =>
  arrived <= maxBatch && left <= maxBatch;

/**
 * The children to draw this pass: every current child in order, with the ones that just left (and those still
 * leaving) kept in the place they had, so they can fade and fold away there. With `keepLeavers` off, leavers
 * are dropped at once.
 */
export const mergeWithLeavers = <T>(
  previous: readonly PresenceEntry<T>[],
  current: readonly { key: string; value: T }[],
  { keepLeavers }: { keepLeavers: boolean },
): PresenceEntry<T>[] => {
  const result: PresenceEntry<T>[] = current.map(({ key, value }) => ({ key, value, leaving: false }));

  if (!keepLeavers) {
    return result;
  }

  const here = new Map(result.map((entry, position) => [entry.key, position]));
  let cursor = -1;

  previous.forEach((entry) => {
    const placed = here.get(entry.key);

    if (placed !== undefined) {
      cursor = result.findIndex((candidate) => candidate.key === entry.key);

      return;
    }

    cursor += 1;
    result.splice(cursor, 0, { key: entry.key, value: entry.value, leaving: true });
  });

  return result;
};

/** Takes a child that has finished leaving out of the list. */
export const dropLeaver = <T>(entries: readonly PresenceEntry<T>[], key: string): PresenceEntry<T>[] =>
  entries.filter((entry) => !(entry.leaving && entry.key === key));
