/** Where a row sits in a list, from its own layout. */
export type Slot = { y: number; height: number };

/** A row's travel kept within the list, so the dragged row never leaves it. */
export const clampTravel = (slots: readonly Slot[], index: number, travel: number): number => {
  'worklet';
  const own = slots[index];
  const first = slots[0];
  const last = slots[slots.length - 1];

  if (!own || !first || !last) {
    return 0;
  }

  return Math.min(Math.max(travel, first.y - own.y), last.y + last.height - own.y - own.height);
};

/** Where a row moved by `travel` would land: the place its middle is now over, so half a row's drag swaps neighbours. */
export const landingIndex = (slots: readonly Slot[], index: number, travel: number): number => {
  'worklet';
  const own = slots[index];

  if (!own) {
    return index;
  }

  const middle = own.y + own.height / 2 + clampTravel(slots, index, travel);
  let landing = 0;

  for (const slot of slots) {
    if (slot && middle >= slot.y + slot.height) {
      landing += 1;
    }
  }

  return Math.min(landing, slots.length - 1);
};

/** How far the row at `from` moves to sit exactly in the place of the row at `to`. */
export const landingTravel = (slots: readonly Slot[], from: number, to: number): number => {
  'worklet';
  const own = slots[from];
  const there = slots[to];

  if (!own || !there) {
    return 0;
  }

  return (to > from ? there.y + there.height - own.height : there.y) - own.y;
};
