/** How far the content has to be pulled, in points, before letting go refreshes it. */
export const PULL_THRESHOLD = 72;

/** The furthest the indicator travels, however far the finger goes. */
export const PULL_MAX = 120;

/** How long the page has to rest at the top before a trackpad scroll up counts as a pull, so a fling up to the top never refreshes by itself. */
export const WHEEL_SETTLE_MS = 300;

/** How long after the last wheel event a trackpad pull counts as let go. */
export const WHEEL_RELEASE_MS = 160;

/**
 * Turns how far the finger has moved into how far the indicator moves: one to one at first,
 * then heavier the further it goes, and never past PULL_MAX.
 */
export const resistPull = (dragged: number): number => {
  if (dragged <= 0) {
    return 0;
  }

  return Math.min(PULL_MAX, PULL_MAX * (1 - Math.exp(-dragged / (PULL_MAX * 1.4))) * 1.4);
};

export const isPastThreshold = (distance: number): boolean => distance >= PULL_THRESHOLD;

/** True when the scroll position is at the very top, allowing for the fractions browsers report while zoomed. */
export const isAtTop = (scrollTop: number): boolean => scrollTop <= 0.5;

type ScrollableInstance = { getScrollableNode?: () => unknown };

/** The DOM element a React Native Web ScrollView scrolls, from its ref. */
export const scrollableNodeOf = (instance: unknown): HTMLElement | null => {
  if (!instance || typeof instance !== 'object') {
    return null;
  }

  const scrollable = instance as ScrollableInstance;
  const node = typeof scrollable.getScrollableNode === 'function' ? scrollable.getScrollableNode() : instance;

  return node && typeof node === 'object' && 'addEventListener' in node && 'scrollTop' in node ? (node as HTMLElement) : null;
};
