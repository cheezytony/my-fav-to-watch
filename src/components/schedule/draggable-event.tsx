import * as Haptics from 'expo-haptics';
import { type ReactElement, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useScreenScroll } from '@/components/layout/screen-scroll';

/** Where a drag has got to: how far from where it began, counting the screen's scroll, and the pointer on screen. */
export type DragMove = { dx: number; dy: number; x: number; y: number; scrolled: number };

/** A finger holds this long before a watch lifts, so a plain swipe still scrolls the screen. */
const HOLD_MS = 300;

/** A mouse lifts a watch once it has moved this far. */
const MOUSE_DISTANCE = 4;

/** How close to the top or bottom of the screen a drag scrolls it along, and how fast. */
const EDGE = 96;
const SLOW = 6;
const FAST = 16;

/** True for a mouse or trackpad on the web, which drags at once instead of after a hold. */
const finePointer = (): boolean =>
  Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;

/** Marks a draggable watch in the web page, for the touch rule below. */
const DRAG_TEST_ID = 'calendar-drag';

/**
 * The gesture library sets touch-action: none on what it watches, which stops a finger that lands on
 * a watch from scrolling the page. A held watch blocks scrolling itself, so the page keeps panning
 * up and down until then.
 */
const allowTouchScroll = (): void => {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById(DRAG_TEST_ID)) {
    return;
  }

  const style = document.createElement('style');

  style.id = DRAG_TEST_ID;
  style.textContent = `[data-testid="${DRAG_TEST_ID}"], [data-testid="${DRAG_TEST_ID}"] * { touch-action: pan-y !important; }`;
  document.head.appendChild(style);
};

/** While a finger drags on the web, the page must not scroll, or be pulled to refresh, under it. */
const stopTouchScroll = (event: TouchEvent): void => {
  if (event.cancelable) {
    event.preventDefault();
  }
};

type DraggableEventProps = {
  enabled: boolean;
  onStart: () => void;
  onMove: (move: DragMove) => void;
  /** Called with the last move when let go, or null when the drag was called off. */
  onEnd: (move: DragMove | null) => void;
  children: ReactNode;
};

/**
 * Lets a watch on the calendar be picked up and dragged: by a held finger, or straight away with a
 * mouse. It reports where the drag has got to; the calendar shows where it would land. Near the top
 * or bottom of the screen the drag scrolls the screen along.
 */
export const DraggableEvent = ({ enabled, onStart, onMove, onEnd, children }: DraggableEventProps): ReactElement => {
  const screenScroll = useScreenScroll();
  const fallbackScroll = useSharedValue(0);
  const scroll = screenScroll?.offset ?? fallbackScroll;
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const edges = { top: insets.top + EDGE, bottom: windowHeight - insets.bottom - EDGE };
  const active = useSharedValue(false);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const lastX = useSharedValue(0);
  const lastY = useSharedValue(0);
  const scrollStart = useSharedValue(0);
  const speed = useRef(0);
  const frame = useRef<number | null>(null);
  const mouse = finePointer();

  if (!mouse) {
    allowTouchScroll();
  }
  // The latest callbacks, so the gesture's worklets can keep stable ones that never go stale.
  const callbacks = useRef({ onStart, onMove, onEnd });

  callbacks.current = { onStart, onMove, onEnd };

  const move = useCallback((next: DragMove): void => callbacks.current.onMove(next), []);

  const scrollLoop = (): void => {
    if (speed.current === 0 || !screenScroll) {
      frame.current = null;

      return;
    }

    screenScroll.scrollBy(speed.current);
    frame.current = requestAnimationFrame(scrollLoop);
  };

  const onSpeed = (next: number): void => {
    speed.current = next;

    if (next !== 0 && frame.current === null) {
      frame.current = requestAnimationFrame(scrollLoop);
    }
  };

  const begin = (): void => {
    if (Platform.OS === 'web') {
      window.addEventListener('touchmove', stopTouchScroll, { capture: true, passive: false });
    } else {
      void Haptics.selectionAsync();
    }

    callbacks.current.onStart();
  };

  const finish = (last: DragMove | null): void => {
    onSpeed(0);

    if (Platform.OS === 'web') {
      window.removeEventListener('touchmove', stopTouchScroll, { capture: true });
    }

    callbacks.current.onEnd(last);
  };

  useEffect(
    () => () => {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
      }

      if (Platform.OS === 'web') {
        window.removeEventListener('touchmove', stopTouchScroll, { capture: true });
      }
    },
    [],
  );

  // The screen scrolling along moves the drag too, even when the pointer stays still.
  useAnimatedReaction(
    () => scroll.get(),
    (offset) => {
      if (active.get()) {
        const scrolled = offset - scrollStart.get();

        scheduleOnRN(move, { dx: lastX.get() - startX.get(), dy: lastY.get() - startY.get() + scrolled, x: lastX.get(), y: lastY.get(), scrolled });
      }
    },
  );

  const pan = usePanGesture({
    enabled,
    minDistance: mouse ? MOUSE_DISTANCE : undefined,
    activateAfterLongPress: mouse ? undefined : HOLD_MS,
    activeCursor: 'grabbing',
    onBegin: (event) => {
      'worklet';
      startX.set(event.absoluteX);
      startY.set(event.absoluteY);
      lastX.set(event.absoluteX);
      lastY.set(event.absoluteY);
    },
    onActivate: () => {
      'worklet';
      scrollStart.set(scroll.get());
      active.set(true);
      scheduleOnRN(begin);
    },
    onUpdate: (event) => {
      'worklet';
      if (!active.get()) {
        return;
      }

      lastX.set(event.absoluteX);
      lastY.set(event.absoluteY);

      const scrolled = scroll.get() - scrollStart.get();
      const dy = event.absoluteY - startY.get();

      scheduleOnRN(move, { dx: event.absoluteX - startX.get(), dy: dy + scrolled, x: event.absoluteX, y: event.absoluteY, scrolled });

      // Scroll only the way the watch is going, so a drag that starts near an edge doesn't scroll by itself.
      const depthTop = dy < 0 ? edges.top - event.absoluteY : 0;
      const depthBottom = dy > 0 ? event.absoluteY - edges.bottom : 0;
      const next = depthTop > 0 ? -(depthTop > EDGE / 2 ? FAST : SLOW) : depthBottom > 0 ? (depthBottom > EDGE / 2 ? FAST : SLOW) : 0;

      scheduleOnRN(onSpeed, next);
    },
    onDeactivate: (event) => {
      'worklet';
      if (!active.get()) {
        return;
      }

      active.set(false);

      const scrolled = scroll.get() - scrollStart.get();

      scheduleOnRN(
        finish,
        event.canceled
          ? null
          : { dx: event.absoluteX - startX.get(), dy: event.absoluteY - startY.get() + scrolled, x: event.absoluteX, y: event.absoluteY, scrolled },
      );
    },
    onFinalize: () => {
      'worklet';
      if (active.get()) {
        active.set(false);
        scheduleOnRN(finish, null);
      }
    },
  });

  return (
    <GestureDetector gesture={pan} touchAction={mouse ? 'none' : 'pan-y'} userSelect="none">
      <View testID={mouse ? undefined : DRAG_TEST_ID}>{children}</View>
    </GestureDetector>
  );
};
