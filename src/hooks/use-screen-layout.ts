import { useWindowDimensions } from 'react-native';
import { SIZES, SPACING } from '@/theme';

export type ScreenSize = 'phone' | 'tablet' | 'laptop' | 'large';

export type ScreenLayout = {
  size: ScreenSize;
  /** Anything bigger than a phone: side navigation instead of the bottom tab bar, dialogs instead of full-width sheets. */
  wide: boolean;
  /** Bottom tab bar on phones, a slim rail of icons on tablets, a full side nav with labels on laptops and up. */
  nav: 'tabs' | 'rail' | 'side';
  navWidth: number;
  /** Space between the page's content and the edges of its area. */
  padding: number;
  /** How many cards sit side by side in a list of library titles, playlists or groups. */
  columns: number;
  /** The width a tab screen's content gets once the nav and padding are taken out. */
  contentWidth: number;
  windowWidth: number;
};

const LAYOUTS: Record<ScreenSize, Omit<ScreenLayout, 'size' | 'wide' | 'contentWidth' | 'windowWidth'>> = {
  phone: { nav: 'tabs', navWidth: 0, padding: SPACING.xl, columns: 1 },
  tablet: { nav: 'rail', navWidth: 92, padding: 28, columns: 2 },
  laptop: { nav: 'side', navWidth: 248, padding: 40, columns: 3 },
  large: { nav: 'side', navWidth: 272, padding: 56, columns: 4 },
};

export const screenSizeFor = (width: number): ScreenSize => {
  if (width >= SIZES.breakpoint.large) {
    return 'large';
  }

  if (width >= SIZES.breakpoint.laptop) {
    return 'laptop';
  }

  return width >= SIZES.breakpoint.tablet ? 'tablet' : 'phone';
};

/** Works out the layout for a window width. Kept apart from the hook so it can be tested on its own. */
export const screenLayoutFor = (width: number): ScreenLayout => {
  const size = screenSizeFor(width);
  const layout = LAYOUTS[size];
  const maxWidth = size === 'phone' ? SIZES.maxContentWidth : SIZES.maxWideContentWidth;
  const contentWidth = Math.min(width - layout.navWidth, maxWidth) - layout.padding * 2;

  return { ...layout, size, wide: size !== 'phone', contentWidth, windowWidth: width };
};

/** The layout for the current window: phone, tablet, laptop or large screen. */
export const useScreenLayout = (): ScreenLayout => {
  const { width } = useWindowDimensions();

  return screenLayoutFor(width);
};
