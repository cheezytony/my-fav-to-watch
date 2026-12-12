import { type ComponentRef, forwardRef, type ReactElement, useCallback, useState } from 'react';
import { type GestureResponderEvent, Pressable, type PressableProps, type PressableStateCallbackType } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { MOTION } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = PressableProps & {
  /** How far the element shrinks while held down, as a fraction of its size. */
  pressScale?: number;
};

/**
 * A Pressable that squeezes down while held and springs back with a little bounce.
 * Accepts the same style and children callbacks as Pressable, so it drops in anywhere.
 */
export const PressableScale = forwardRef<ComponentRef<typeof Pressable>, PressableScaleProps>(function PressableScale(
  { pressScale = MOTION.press.scale.button, style, children, onPressIn, onPressOut, disabled, ...rest },
  ref,
): ReactElement {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);

  const handlePressIn = useCallback(
    (event: GestureResponderEvent): void => {
      setPressed(true);

      if (!reduceMotion) {
        scale.set(withSpring(pressScale, MOTION.press.in));
      }

      onPressIn?.(event);
    },
    [onPressIn, pressScale, reduceMotion, scale],
  );

  const handlePressOut = useCallback(
    (event: GestureResponderEvent): void => {
      setPressed(false);
      scale.set(withSpring(1, MOTION.press.out));
      onPressOut?.(event);
    },
    [onPressOut, scale],
  );

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const state: PressableStateCallbackType = { pressed };
  const resolvedStyle = typeof style === 'function' ? style(state) : style;
  const resolvedChildren = typeof children === 'function' ? children(state) : children;

  return (
    <AnimatedPressable
      ref={ref}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[resolvedStyle, animatedStyle]}
      {...rest}
    >
      {resolvedChildren}
    </AnimatedPressable>
  );
});

