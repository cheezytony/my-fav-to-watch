/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// The library's own Reanimated mock fails to load under Jest here, so components get a plain stand-in.
// It reports reduced motion as on, so content that fades in is shown at once and stays findable by role;
// a test that checks an animation's starting point turns it off for itself.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const sharedValue = <T,>(value: T): { value: T; get: () => T; set: (next: T) => void } => {
    const box = { value, get: (): T => box.value, set: (next: T): void => { box.value = next; } };

    return box;
  };

  // Layout animation builders chain (FadeIn.duration(200).easing(...)) and do nothing here.
  const builder = (): unknown => {
    const chain: Record<string, unknown> = {};
    const step = (): unknown => chain;

    ['duration', 'delay', 'easing', 'reduceMotion', 'springify', 'damping', 'withCallback'].forEach((name) => {
      chain[name] = step;
    });

    return chain;
  };

  return {
    __esModule: true,
    default: { View, createAnimatedComponent: <T,>(component: T): T => component },
    FadeIn: builder(),
    FadeOut: builder(),
    LinearTransition: builder(),
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    // Kept for the life of the component, as on a device, so a value set in one render is there in the next.
    useSharedValue: <T,>(value: T): ReturnType<typeof sharedValue<T>> => {
      const { useRef } = require('react');
      const box = useRef(null);

      if (box.current === null) {
        box.current = sharedValue(value);
      }

      return box.current;
    },
    useAnimatedStyle: (factory: () => object): object => factory(),
    useReducedMotion: (): boolean => true,
    withSpring: <T,>(target: T): T => target,
    withTiming: <T,>(target: T): T => target,
    withDelay: <T,>(_delay: number, animation: T): T => animation,
    withRepeat: <T,>(animation: T): T => animation,
    Easing: {
      out: (easing: (value: number) => number): ((value: number) => number) => easing,
      inOut: (easing: (value: number) => number): ((value: number) => number) => easing,
      cubic: (value: number): number => value,
      quad: (value: number): number => value,
      bezier: (): ((value: number) => number) => (value: number): number => value,
    },
  };
});

// Worklets run as plain functions under Jest.
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]): unknown => fn(...args),
  scheduleOnUI: (fn: (...args: unknown[]) => unknown, ...args: unknown[]): unknown => fn(...args),
}));
