import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { EXIT_TIMING, SIZE_TIMING } from './transitions';

type PresenceProps = {
  /** Whether the content should be on screen. */
  show: boolean;
  children: ReactNode;
  /**
   * The gap the parent puts between its children. While the content is folded away its gap folds with it,
   * so nothing below jumps when it finally goes.
   */
  gap?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Shows or hides its content by unfolding it from nothing and folding it away again, fading as it goes, so
 * whatever sits below slides down and back up instead of jumping. While shown it also glides to the content's
 * new height when that grows or shrinks. Content that is on screen when the Presence first draws is simply
 * there. With reduced motion turned on it appears, goes and resizes at once.
 */
export const Presence = ({ show, children, gap = 0, style }: PresenceProps): ReactElement | null => {
  const reduceMotion = useReducedMotion();
  const [rendered, setRendered] = useState(show);
  // What to draw while folding away: the content as it was last shown.
  const last = useRef<ReactNode>(children);
  const first = useRef(true);
  const mounted = useRef(show);
  const waitingToOpen = useRef(false);
  const open = useSharedValue(show ? 1 : 0);
  /**
   * The content's height, gliding when it changes. Content shown from the start leaves it below 0 (natural
   * height) until measured; content that starts hidden holds it at 0, so its first opening starts folded.
   */
  const natural = useSharedValue(show ? -1 : 0);
  const moving = useSharedValue(0);

  if (show) {
    last.current = children;
  }

  useEffect(() => {
    mounted.current = rendered;
  }, [rendered]);

  useEffect(() => {
    if (first.current) {
      first.current = false;

      return;
    }

    if (reduceMotion) {
      open.set(show ? 1 : 0);
      setRendered(show);

      return;
    }

    if (show) {
      setRendered(true);

      if (mounted.current && natural.get() >= 0) {
        // Coming back before it had folded away: open again from where it is.
        open.set(withTiming(1, SIZE_TIMING));
      } else {
        open.set(0);
        waitingToOpen.current = true;
      }

      return;
    }

    waitingToOpen.current = false;
    open.set(withTiming(0, EXIT_TIMING, (done) => done && scheduleOnRN(setRendered, false)));
  }, [natural, open, reduceMotion, show]);

  const onLayout = (event: LayoutChangeEvent): void => {
    const height = event.nativeEvent.layout.height;

    if (waitingToOpen.current || natural.get() < 0 || reduceMotion || open.get() < 1) {
      natural.set(height);
    } else if (Math.abs(natural.get() - height) >= 0.5) {
      moving.set(moving.get() + 1);
      natural.set(withTiming(height, SIZE_TIMING, () => moving.set(Math.max(0, moving.get() - 1))));
    }

    if (waitingToOpen.current) {
      waitingToOpen.current = false;
      open.set(withTiming(1, SIZE_TIMING));
    }
  };

  const animatedStyle = useAnimatedStyle(() => {
    const measured = natural.get();

    if (measured < 0) {
      return { height: 'auto', opacity: 1, marginBottom: 0, overflow: 'visible' } as ViewStyle;
    }

    const shown = open.get();

    return {
      height: measured * shown,
      opacity: shown,
      marginBottom: -gap * (1 - shown),
      overflow: shown < 1 || moving.get() > 0 ? 'hidden' : 'visible',
    } as ViewStyle;
  });

  if (!rendered && !show) {
    return null;
  }

  return (
    <Animated.View style={[style, animatedStyle]}>
      <View onLayout={onLayout} style={styles.inner}>
        {show ? children : last.current}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  inner: { flexShrink: 0 },
});
