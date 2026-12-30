import { type ComponentProps, type ReactElement, type ReactNode, useEffect, useRef } from 'react';
import { type LayoutChangeEvent, type StyleProp, StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { staggerDelay } from '@/features/motion/stagger';
import { MOTION } from '@/theme';
import { EASE_OUT, EXIT_TIMING, SIZE_TIMING } from './transitions';

/**
 * How a view may come and go after it first appears.
 * `size`: it unfolds from nothing as it arrives and folds away as it leaves, so the rows around it slide.
 * `fade`: it fades and shrinks a little as it leaves, for a card in a grid, where folding wouldn't move the others.
 */
export type PresenceMode = 'size' | 'fade';

type FadeInProps = Omit<ViewProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Place in a staggered group: each place waits one more step before it starts. */
  index?: number;
  /** Extra wait on top of the stagger, in milliseconds. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
  /** Lets it come and go smoothly after it first appears. Leave out for a view that only ever fades in. */
  presence?: PresenceMode;
  /** With `presence="size"`: unfold from nothing as it arrives, instead of only fading in. Read once, when it appears. */
  grow?: boolean;
  /** Fold or fade away, then call `onLeft`. Turning it back off before then brings the view back. */
  leaving?: boolean;
  onLeft?: () => void;
  /** The gap the parent puts between its children, which folds away with the view. */
  gap?: number;
  /** Slide from where it was to where it now sits when the views around it change. */
  layout?: ComponentProps<typeof Animated.View>['layout'];
};

/**
 * Fades its content up into place when it mounts, and with `presence` set, unfolds it as it arrives and folds it
 * away as it leaves. Everything runs on the UI thread, and with reduced motion turned on content simply appears and goes.
 */
export const FadeIn = ({
  children,
  index = 0,
  delay = 0,
  style,
  presence,
  grow = false,
  leaving = false,
  onLeft,
  gap = 0,
  layout,
  ...rest
}: FadeInProps): ReactElement => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  // Whether it unfolds as it arrives is decided once, when it first appears.
  const unfolding = useRef(presence === 'size' && grow && !reduceMotion);
  const open = useSharedValue(unfolding.current ? 0 : 1);
  const sizing = useSharedValue(unfolding.current);
  const natural = useSharedValue(-1);
  const waitingToOpen = useRef(unfolding.current);
  const wait = delay + staggerDelay(index);

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1);

      return;
    }

    progress.set(withDelay(wait, withTiming(1, { duration: MOTION.reveal.fadeMs, easing: EASE_OUT })));
  }, [progress, reduceMotion, wait]);

  const wasLeaving = useRef(false);

  useEffect(() => {
    if (!presence || leaving === wasLeaving.current) {
      return;
    }

    wasLeaving.current = leaving;

    if (leaving) {
      if (reduceMotion || (presence === 'size' && natural.get() < 0)) {
        onLeft?.();

        return;
      }

      const done = (finished?: boolean): void => {
        'worklet';
        if (finished && onLeft) {
          scheduleOnRN(onLeft);
        }
      };

      waitingToOpen.current = false;
      sizing.set(presence === 'size');
      open.set(withTiming(0, EXIT_TIMING, done));

      return;
    }

    // Back before it had gone: return to full size.
    open.set(withTiming(1, SIZE_TIMING, (finished) => finished && sizing.set(false)));
  }, [leaving, natural, onLeft, open, presence, reduceMotion, sizing]);

  const onLayout = (event: LayoutChangeEvent): void => {
    natural.set(event.nativeEvent.layout.height);

    if (waitingToOpen.current) {
      waitingToOpen.current = false;
      open.set(withDelay(wait, withTiming(1, SIZE_TIMING, (finished) => finished && sizing.set(false))));
    }
  };

  const animatedStyle = useAnimatedStyle(() => {
    const shown = progress.get() * open.get();
    const rise = (1 - progress.get()) * MOTION.reveal.riseBy;

    if (presence === 'fade') {
      const scale = 1 - (1 - MOTION.layout.exitScale) * (1 - open.get());

      return { opacity: shown, transform: [{ translateY: rise }, { scale }] };
    }

    if (presence === 'size') {
      if (!sizing.get()) {
        return { opacity: shown, transform: [{ translateY: rise }], height: 'auto', marginBottom: 0, overflow: 'visible' } as ViewStyle;
      }

      const measured = natural.get();

      return {
        opacity: shown,
        transform: [{ translateY: rise }],
        height: measured < 0 ? 0 : measured * open.get(),
        marginBottom: -gap * (1 - open.get()),
        overflow: 'hidden',
      } as ViewStyle;
    }

    return { opacity: progress.get(), transform: [{ translateY: rise }] };
  });

  if (presence === 'size') {
    return (
      <Animated.View {...rest} layout={layout} style={[style, animatedStyle]}>
        <View onLayout={onLayout} style={styles.inner}>
          {children}
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View {...rest} layout={layout} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  inner: { flexShrink: 0 },
});
