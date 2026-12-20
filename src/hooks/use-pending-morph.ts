import { useEffect } from 'react';
import { type SharedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION } from '@/theme';

/**
 * Runs from 0 (at rest) to 1 (waiting on a request) and back, so a control can morph into its progress state.
 * With reduced motion it jumps straight to the end.
 */
export const usePendingMorph = (pending: boolean): SharedValue<number> => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(pending ? 1 : 0);

  useEffect(() => {
    const target = pending ? 1 : 0;

    progress.set(reduceMotion ? target : withTiming(target, { duration: MOTION.pending.morphMs }));
  }, [pending, progress, reduceMotion]);

  return progress;
};
