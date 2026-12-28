import { type ReactElement, type ReactNode, useEffect } from 'react';
import { type DimensionValue, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useColors } from '@/context/tone-context';
import { MOTION, SIZES, SPACING } from '@/theme';

type SkeletonProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  /** A circle of `size`, for avatars. */
  circle?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/** One grey block standing in for content that is still loading. It breathes gently unless reduced motion is on. */
export const Skeleton = ({ width = '100%', height = 14, radius = SIZES.radius.sm, circle = false, size = 44, style }: SkeletonProps): ReactElement => {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      opacity.set(1);

      return;
    }

    opacity.set(withRepeat(withTiming(MOTION.skeleton.dimOpacity, { duration: MOTION.skeleton.pulseMs, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [opacity, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const colors = useColors();
  const shape: ViewStyle = circle ? { width: size, height: size, borderRadius: size / 2 } : { width, height, borderRadius: radius };

  return <Animated.View style={[{ backgroundColor: colors.bg.skeleton }, shape, style, animatedStyle]} testID="skeleton-block" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
};

type SkeletonTextProps = {
  lines?: number;
  /** Height of each line; body text sits around 14. */
  lineHeight?: number;
  /** The last line runs short, like the end of a paragraph. */
  lastWidth?: DimensionValue;
  style?: StyleProp<ViewStyle>;
};

/** A few lines of placeholder text. */
export const SkeletonText = ({ lines = 2, lineHeight = 12, lastWidth = '60%', style }: SkeletonTextProps): ReactElement => (
  <View style={[styles.text, style]}>
    {Array.from({ length: lines }, (_, index) => (
      <Skeleton key={index} height={lineHeight} width={index === lines - 1 && lines > 1 ? lastWidth : '100%'} />
    ))}
  </View>
);

type SkeletonGroupProps = {
  /** What is loading, read out by screen readers in place of the blocks. */
  label: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Wraps a screen's placeholders so assistive tech hears one "Loading …" instead of a pile of empty blocks. */
export const SkeletonGroup = ({ label, children, style }: SkeletonGroupProps): ReactElement => (
  <View style={style} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
    {children}
  </View>
);

const styles = StyleSheet.create({
  text: { gap: SPACING.sm },
});
