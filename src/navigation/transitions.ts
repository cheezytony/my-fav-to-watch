import { Extrapolation, interpolate } from 'react-native-reanimated';
import type { BlankStackNavigationOptions } from 'react-native-screen-transitions/expo-router';
import type { SnapPoint } from 'react-native-screen-transitions';

const OPEN_SPRING = { stiffness: 900, damping: 120, mass: 3, overshootClamping: false };
const CLOSE_SPRING = { stiffness: 1000, damping: 140, mass: 3, overshootClamping: true };
const SHEET_SPRING = { stiffness: 520, damping: 52, mass: 1, overshootClamping: false };

const SCRIM = 'rgba(29, 20, 36, 1)';

/**
 * Pushed screens slide in from the right while the screen underneath drifts left and dims.
 * When the screen on top is a sheet, the screen underneath stays still.
 */
export const pushTransition = (): BlankStackNavigationOptions => ({
  gestureEnabled: true,
  gestureDirection: 'horizontal',
  transitionSpec: { open: OPEN_SPRING, close: CLOSE_SPRING },
  screenStyleInterpolator: ({ progress, current, next, layouts: { screen } }) => {
    'worklet';

    const isUnderSheet = next?.meta?.sheet === true;
    const value = isUnderSheet ? current.progress : progress;
    const translateX = interpolate(value, [0, 1, 2], [screen.width, 0, -screen.width * 0.28], Extrapolation.CLAMP);
    const scale = interpolate(value, [1, 2], [1, 0.97], Extrapolation.CLAMP);

    return {
      content: { style: { transform: [{ translateX }, { scale }] } },
      backdrop: { style: { backgroundColor: SCRIM, opacity: interpolate(current.progress, [0, 1], [0, 0.18], Extrapolation.CLAMP) } },
    };
  },
});

/** Onboarding steps rise and fade in; the step behind shrinks back like a card. */
export const riseTransition = (): BlankStackNavigationOptions => ({
  gestureEnabled: true,
  gestureDirection: 'horizontal',
  transitionSpec: { open: OPEN_SPRING, close: CLOSE_SPRING },
  screenStyleInterpolator: ({ progress, layouts: { screen } }) => {
    'worklet';

    const translateY = interpolate(progress, [0, 1], [screen.height * 0.12, 0], Extrapolation.CLAMP);
    const opacity = interpolate(progress, [0, 0.6, 1, 1.6, 2], [0, 1, 1, 0.4, 0], Extrapolation.CLAMP);
    const scale = interpolate(progress, [1, 2], [1, 0.9], Extrapolation.CLAMP);

    return { content: { style: { opacity, transform: [{ translateY }, { scale }] } } };
  },
});

type SheetOptions = {
  snapPoints?: SnapPoint[];
  /** Blocking sheets ignore swipes and overlay taps: the person has to pick an answer. */
  blocking?: boolean;
};

/** How dark the overlay behind an open sheet gets. */
export const SHEET_OVERLAY_OPACITY = 0.46;

/**
 * Every modal, dialog, alert and notice in the app is one of these bottom sheets.
 * Each one draws an overlay over the screen behind it; tapping the overlay closes the sheet unless it is blocking.
 */
export const sheetTransition = ({ snapPoints = ['auto'], blocking = false }: SheetOptions = {}): BlankStackNavigationOptions => ({
  meta: { sheet: true },
  snapPoints,
  gestureEnabled: !blocking,
  gestureDirection: 'vertical',
  backdropBehavior: blocking ? 'block' : 'dismiss',
  sheetScrollGestureBehavior: 'collapse-only',
  transitionSpec: { open: SHEET_SPRING, close: SHEET_SPRING, expand: SHEET_SPRING, collapse: SHEET_SPRING },
  screenStyleInterpolator: ({ current, layouts: { screen } }) => {
    'worklet';

    const translateY = interpolate(current.progress, [0, 1], [screen.height, 0], Extrapolation.CLAMP);
    const scrim = interpolate(current.progress, [0, 0.35], [0, SHEET_OVERLAY_OPACITY], Extrapolation.CLAMP);

    return {
      content: { style: { transform: [{ translateY }] } },
      backdrop: { style: { backgroundColor: SCRIM, opacity: scrim } },
    };
  },
});
