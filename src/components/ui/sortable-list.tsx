import * as Haptics from 'expo-haptics';
import { GripVertical } from 'lucide-react-native';
import { type ReactElement, type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { type AccessibilityActionEvent, type LayoutChangeEvent, Platform, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { type SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useScreenScroll } from '@/components/layout/screen-scroll';
import { COLORS, SIZES } from '@/theme';
import { clampTravel, landingIndex, landingTravel, type Slot } from './sortable-math';

/** Everything a drag shares between the rows, on the UI thread. */
type DragState = {
  /** The row being dragged, or -1. */
  active: SharedValue<number>;
  /** Where the dragged row would land if let go now. */
  target: SharedValue<number>;
  /** How far the finger has moved since the drag began. */
  travel: SharedValue<number>;
  /** The screen's scroll when the drag began, so rows follow the screen as it scrolls. */
  scrollStart: SharedValue<number>;
  scroll: SharedValue<number>;
  /** True while the let-go row glides into its new place. */
  settling: SharedValue<boolean>;
  slots: SharedValue<Slot[]>;
};

const SETTLE_MS = 160;

/** How close to the top or bottom of the screen a drag starts scrolling it, and how fast. */
const EDGE = 96;
const SLOW = 6;
const FAST = 16;

/** The dragged row's travel, with the screen's own scroll since the drag began, kept within the list. */
const boundedTravel = (state: DragState, index: number): number => {
  'worklet';

  return clampTravel(state.slots.get(), index, state.travel.get() + state.scroll.get() - state.scrollStart.get());
};

type RowProps = {
  index: number;
  count: number;
  state: DragState;
  enabled: boolean;
  handleLabel: string;
  edges: { top: number; bottom: number };
  rowStyle?: StyleProp<ViewStyle>;
  onLayoutSlot: (index: number, slot: Slot) => void;
  onBegin: () => void;
  onSpeed: (speed: number) => void;
  onRelease: (from: number, to: number) => void;
  onStep: (from: number, to: number) => void;
  children: ReactNode;
};

const SortableRow = ({ index, count, state, enabled, handleLabel, edges, rowStyle, onLayoutSlot, onBegin, onSpeed, onRelease, onStep, children }: RowProps): ReactElement => {
  const position = useSharedValue(index);
  const speed = useSharedValue(0);
  /** Where the press began. Travel counts from here, since the pan's own translation can skip what moved before it took over. */
  const pressY = useSharedValue(0);

  useEffect(() => {
    position.set(index);
  }, [index, position]);

  const stop = (): void => {
    'worklet';
    const from = position.get();

    if (state.active.get() !== from || state.settling.get()) {
      return;
    }

    // Worked out again here: a quick let-go can come before the landing place catches up with the last move.
    const slots = state.slots.get();
    const to = landingIndex(slots, from, state.travel.get() + state.scroll.get() - state.scrollStart.get());

    state.target.set(to);
    const glide = landingTravel(slots, from, to) - (state.scroll.get() - state.scrollStart.get());

    speed.set(0);
    scheduleOnRN(onSpeed, 0);
    state.settling.set(true);
    state.travel.set(
      withTiming(glide, { duration: SETTLE_MS }, () => {
        scheduleOnRN(onRelease, from, to);
      }),
    );
  };

  const pan = usePanGesture({
    enabled,
    minDistance: 1,
    activeCursor: 'grabbing',
    onBegin: (event) => {
      'worklet';
      pressY.set(event.absoluteY);
    },
    onActivate: () => {
      'worklet';
      if (state.active.get() >= 0) {
        return;
      }

      state.scrollStart.set(state.scroll.get());
      state.travel.set(0);
      state.target.set(position.get());
      state.active.set(position.get());
      scheduleOnRN(onBegin);
    },
    onUpdate: (event) => {
      'worklet';
      if (state.active.get() !== position.get() || state.settling.get()) {
        return;
      }

      const travel = event.absoluteY - pressY.get();

      state.travel.set(travel);

      // Scroll only toward the way the row is going, so a drag that starts near an edge doesn't scroll by itself.
      const depthTop = travel < 0 ? edges.top - event.absoluteY : 0;
      const depthBottom = travel > 0 ? event.absoluteY - edges.bottom : 0;
      const next = depthTop > 0 ? -(depthTop > EDGE / 2 ? FAST : SLOW) : depthBottom > 0 ? (depthBottom > EDGE / 2 ? FAST : SLOW) : 0;

      if (next !== speed.get()) {
        speed.set(next);
        scheduleOnRN(onSpeed, next);
      }
    },
    onDeactivate: (event) => {
      'worklet';
      // The let-go can carry movement that no update reported yet.
      if (state.active.get() === position.get() && !state.settling.get()) {
        state.travel.set(event.absoluteY - pressY.get());
      }

      stop();
    },
    onFinalize: () => {
      'worklet';
      stop();
    },
  });

  const animatedStyle = useAnimatedStyle(() => {
    const active = state.active.get();

    if (active < 0) {
      return { transform: [{ translateY: 0 }, { scale: 1 }], zIndex: 0, borderColor: 'transparent', backgroundColor: 'transparent' };
    }

    if (active === index) {
      return {
        transform: [{ translateY: boundedTravel(state, index) }, { scale: 1.02 }],
        zIndex: 10,
        // A lifted row gets an outline rather than a shadow: the app has no shadows.
        borderColor: COLORS.border.glass,
        backgroundColor: COLORS.bg.glassStrong,
      };
    }

    const target = state.target.get();
    const height = state.slots.get()[active]?.height ?? 0;
    const shift = active < index && index <= target ? -height : target <= index && index < active ? height : 0;

    return {
      transform: [{ translateY: withTiming(shift, { duration: SETTLE_MS }) }, { scale: 1 }],
      zIndex: 0,
      borderColor: 'transparent',
      backgroundColor: 'transparent',
    };
  });

  const onAction = ({ nativeEvent }: AccessibilityActionEvent): void => {
    if (nativeEvent.actionName === 'moveUp' && index > 0) {
      onStep(index, index - 1);
    } else if (nativeEvent.actionName === 'moveDown' && index < count - 1) {
      onStep(index, index + 1);
    }
  };

  return (
    <Animated.View
      style={[styles.row, rowStyle, animatedStyle]}
      onLayout={(event: LayoutChangeEvent) => onLayoutSlot(index, { y: event.nativeEvent.layout.y, height: event.nativeEvent.layout.height })}
    >
      <View style={styles.content}>{children}</View>
      {enabled ? (
        <GestureDetector gesture={pan} touchAction="none" userSelect="none">
          <View
            accessible
            accessibilityLabel={handleLabel}
            accessibilityHint="Drag up or down to move it."
            accessibilityActions={[
              { name: 'moveUp', label: 'Move up' },
              { name: 'moveDown', label: 'Move down' },
            ]}
            onAccessibilityAction={onAction}
            style={styles.handle}
            hitSlop={8}
          >
            <GripVertical size={18} color={COLORS.text.muted} />
          </View>
        </GestureDetector>
      ) : null}
    </Animated.View>
  );
};

type SortableListProps<T> = {
  data: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Moves the row at `from` to `to`. The list holds the new order on screen until `data` arrives in it. */
  onMove: (from: number, to: number) => void;
  /** Turns dragging off, and hides the handles. */
  enabled?: boolean;
  /** Names a row's drag handle for screen readers, such as "Reorder Heat, number 2". */
  handleLabel: (item: T, index: number) => string;
  rowStyle?: (index: number) => StyleProp<ViewStyle>;
};

/**
 * Rows that can be dragged into a new order by the handle at their right, by touch or mouse. Near the
 * top or bottom of the screen the drag scrolls the screen along. Screen readers move a row one place at
 * a time with the handle's Move up and Move down actions.
 */
export const SortableList = <T,>({ data, keyOf, renderItem, onMove, enabled = true, handleLabel, rowStyle }: SortableListProps<T>): ReactElement => {
  const screenScroll = useScreenScroll();
  const fallbackScroll = useSharedValue(0);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const edges = { top: insets.top + EDGE, bottom: windowHeight - insets.bottom - EDGE };
  const state: DragState = {
    active: useSharedValue(-1),
    target: useSharedValue(-1),
    travel: useSharedValue(0),
    scrollStart: useSharedValue(0),
    scroll: screenScroll?.offset ?? fallbackScroll,
    settling: useSharedValue(false),
    slots: useSharedValue<Slot[]>([]),
  };
  const slots = useRef<Slot[]>([]);
  const onMoveRef = useRef(onMove);
  const speed = useRef(0);
  const frame = useRef<number | null>(null);
  const fallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const order = data.map(keyOf).join('\n');

  onMoveRef.current = onMove;

  const reset = (): void => {
    if (fallbackTimer.current) {
      clearTimeout(fallbackTimer.current);
      fallbackTimer.current = null;
    }

    state.settling.set(false);
    state.travel.set(0);
    state.target.set(-1);
    state.active.set(-1);
  };

  // The new order has arrived: the rows now sit in their places, so they drop the drag's offsets.
  useLayoutEffect(() => {
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  useAnimatedReaction(
    () => {
      const active = state.active.get();

      return active < 0 || state.settling.get() ? null : landingIndex(state.slots.get(), active, state.travel.get() + state.scroll.get() - state.scrollStart.get());
    },
    (landing) => {
      if (landing !== null && landing !== state.target.get()) {
        state.target.set(landing);
      }
    },
  );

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

  useEffect(
    () => () => {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
      }

      if (fallbackTimer.current) {
        clearTimeout(fallbackTimer.current);
      }
    },
    [],
  );

  const onBegin = (): void => {
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
  };

  const onRelease = (from: number, to: number): void => {
    if (from === to) {
      reset();

      return;
    }

    onMoveRef.current(from, to);
    // If the order never arrives, as when saving fails and nothing changes, let the rows go anyway.
    fallbackTimer.current = setTimeout(reset, 2000);
  };

  const onLayoutSlot = (index: number, slot: Slot): void => {
    slots.current[index] = slot;
    slots.current.length = data.length;
    state.slots.set([...slots.current]);
  };

  return (
    <View>
      {data.map((item, index) => (
        <SortableRow
          key={keyOf(item)}
          index={index}
          count={data.length}
          state={state}
          enabled={enabled && data.length > 1}
          handleLabel={handleLabel(item, index)}
          edges={edges}
          rowStyle={rowStyle?.(index)}
          onLayoutSlot={onLayoutSlot}
          onBegin={onBegin}
          onSpeed={onSpeed}
          onRelease={onRelease}
          onStep={(from, to) => onMoveRef.current(from, to)}
        >
          {renderItem(item, index)}
        </SortableRow>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: SIZES.radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  content: { flex: 1 },
  handle: {
    width: 32,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: SIZES.radius.md,
  },
});
