import { useEffect, useRef, useState } from 'react';
import { isAtTop, isPastThreshold, resistPull, scrollableNodeOf, WHEEL_RELEASE_MS, WHEEL_SETTLE_MS } from '@/features/refresh/web-pull';

type WebPullGestureOptions = {
  /** The ScrollView's ref; the gesture listens on the element it scrolls. */
  scrollRef: { current: unknown };
  enabled: boolean;
  refreshing: boolean;
  onRefresh: () => void;
};

type TouchPoint = { clientY: number };
type TouchLikeEvent = Event & { touches?: ArrayLike<TouchPoint> };
type WheelLikeEvent = Event & { deltaY?: number };

const firstTouchY = (event: TouchLikeEvent): number | null => event.touches?.[0]?.clientY ?? null;

/**
 * Pull to refresh for the web, where ScrollView has no RefreshControl: dragging down with a finger at the top of the
 * page, or scrolling up on a trackpad once the page has settled at the top, pulls an indicator down. Letting go past
 * the threshold refreshes. Returns how far the indicator is pulled, in points.
 */
export const useWebPullGesture = ({ scrollRef, enabled, refreshing, onRefresh }: WebPullGestureOptions): number => {
  const [distance, setDistance] = useState(0);
  const latest = useRef({ refreshing, onRefresh });

  useEffect(() => {
    latest.current = { refreshing, onRefresh };
  });

  useEffect(() => {
    const node = scrollableNodeOf(scrollRef.current);

    if (!enabled || !node) {
      return undefined;
    }

    let startY: number | null = null;
    let pulled = 0;
    let wheelPulled = 0;
    let atTopSince: number | null = isAtTop(node.scrollTop) ? Date.now() : null;
    let wheelTimer: ReturnType<typeof setTimeout> | null = null;

    const show = (next: number): void => {
      pulled = next;
      setDistance(next);
    };

    const release = (): void => {
      if (isPastThreshold(pulled) && !latest.current.refreshing) {
        latest.current.onRefresh();
      }

      startY = null;
      wheelPulled = 0;
      show(0);
    };

    const onTouchStart = (event: Event): void => {
      const y = firstTouchY(event as TouchLikeEvent);

      startY = y !== null && isAtTop(node.scrollTop) && !latest.current.refreshing ? y : null;
    };

    const onTouchMove = (event: Event): void => {
      const y = firstTouchY(event as TouchLikeEvent);

      if (startY === null || y === null) {
        return;
      }

      // Something under the finger took this touch for itself, such as a watch being dragged.
      if (event.defaultPrevented) {
        startY = null;
        show(0);

        return;
      }

      const dragged = y - startY;

      if (dragged <= 0 || !isAtTop(node.scrollTop)) {
        // Scrolling up into the content: let the page scroll and stop tracking this touch.
        startY = null;
        show(0);

        return;
      }

      // Hold the page still while it's being pulled, so iOS doesn't bounce it at the same time.
      if (event.cancelable) {
        event.preventDefault();
      }

      show(resistPull(dragged));
    };

    const onScroll = (): void => {
      if (isAtTop(node.scrollTop)) {
        atTopSince = atTopSince ?? Date.now();
      } else {
        atTopSince = null;
      }
    };

    const onWheel = (event: Event): void => {
      const deltaY = (event as WheelLikeEvent).deltaY ?? 0;
      const settled = atTopSince !== null && Date.now() - atTopSince >= WHEEL_SETTLE_MS;

      if (deltaY >= 0 || !settled || !isAtTop(node.scrollTop) || latest.current.refreshing) {
        if (wheelPulled > 0 && deltaY > 0) {
          wheelPulled = 0;
          show(0);
        }

        return;
      }

      wheelPulled -= deltaY;
      show(resistPull(wheelPulled));

      if (wheelTimer) {
        clearTimeout(wheelTimer);
      }

      wheelTimer = setTimeout(release, WHEEL_RELEASE_MS);
    };

    node.addEventListener('touchstart', onTouchStart, { passive: true });
    node.addEventListener('touchmove', onTouchMove, { passive: false });
    node.addEventListener('touchend', release);
    node.addEventListener('touchcancel', release);
    node.addEventListener('scroll', onScroll, { passive: true });
    node.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      if (wheelTimer) {
        clearTimeout(wheelTimer);
      }

      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', release);
      node.removeEventListener('touchcancel', release);
      node.removeEventListener('scroll', onScroll);
      node.removeEventListener('wheel', onWheel);
    };
  }, [enabled, scrollRef]);

  return distance;
};
