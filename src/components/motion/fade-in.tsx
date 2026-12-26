import { type ReactElement, type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewProps, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { staggerDelay } from '@/features/motion/stagger';
import { MOTION } from '@/theme';

type FadeInProps = Omit<ViewProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Place in a staggered group: each place waits one more step before it starts. */
  index?: number;
  /** Extra wait on top of the stagger, in milliseconds. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
};

const EASE_OUT = Easing.out(Easing.cubic);

/**
 * Fades its content up into place once, when it mounts. The animation runs on the UI thread,
 * and with reduced motion turned on the content simply appears.
 */
export const FadeIn = ({ children, index = 0, delay = 0, style, ...rest }: FadeInProps): ReactElement => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1);

      return;
    }

    progress.set(withDelay(delay + staggerDelay(index), withTiming(1, { duration: MOTION.reveal.fadeMs, easing: EASE_OUT })));
  }, [delay, index, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * MOTION.reveal.riseBy }],
  }));

  return (
    <Animated.View {...rest} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
};
