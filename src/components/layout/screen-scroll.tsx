import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/** What a scrolling Screen shares with its content, so a drag can scroll the screen along with it. */
export type ScreenScroll = {
  /** How far the screen has scrolled, in points. */
  offset: SharedValue<number>;
  /** Scrolls by `delta` points, kept inside the content. */
  scrollBy: (delta: number) => void;
};

export const ScreenScrollContext = createContext<ScreenScroll | null>(null);

/** The screen's scroll, or null outside a scrolling Screen. */
export const useScreenScroll = (): ScreenScroll | null => useContext(ScreenScrollContext);
