/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// The library's own Reanimated mock fails to load under Jest here, so components get a plain stand-in.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const sharedValue = <T,>(value: T): { value: T; get: () => T; set: (next: T) => void } => {
    const box = { value, get: (): T => box.value, set: (next: T): void => { box.value = next; } };

    return box;
  };

  return {
    __esModule: true,
    default: { View, createAnimatedComponent: <T,>(component: T): T => component },
    useSharedValue: sharedValue,
    useAnimatedStyle: (factory: () => object): object => factory(),
    useReducedMotion: (): boolean => false,
    withSpring: <T,>(target: T): T => target,
    withTiming: <T,>(target: T): T => target,
  };
});
