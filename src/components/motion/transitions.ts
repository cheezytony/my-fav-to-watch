import { Platform, type ViewStyle } from 'react-native';
import { Easing, FadeIn as FadeInBuilder, FadeOut as FadeOutBuilder, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { MOTION } from '@/theme';

/**
 * Ease-out as a bezier curve, so the same curve runs on phones and on the web: Reanimated's web
 * layout animations only honour easings that are bezier curves.
 */
export const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);

/** Ease-in-out for anything that grows or shrinks in place. */
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

export const SIZE_TIMING = { duration: MOTION.layout.ms, easing: EASE_IN_OUT } as const;
export const EXIT_TIMING = { duration: MOTION.layout.exitMs, easing: EASE_IN_OUT } as const;

/** A view slides from where it was to where it now sits, instead of jumping, when things around it change. */
export const SLIDE = LinearTransition.duration(MOTION.layout.ms).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/** Fades in when it appears. */
export const APPEAR = FadeInBuilder.duration(MOTION.layout.ms).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/** Fades out when it goes. */
export const DISAPPEAR = FadeOutBuilder.duration(MOTION.layout.exitMs).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/**
 * On the web, a pill or button eases between its colours when it is picked or let go, instead of
 * flipping. Phones keep the instant change. Colour changes don't move anything, so this stays on
 * with reduced motion too.
 */
export const COLOR_FADE: ViewStyle =
  Platform.OS === 'web'
    ? ({ transitionProperty: 'background-color, border-color', transitionDuration: `${MOTION.layout.exitMs}ms`, transitionTimingFunction: 'ease-out' } as ViewStyle)
    : {};
