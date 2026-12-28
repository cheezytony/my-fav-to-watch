import { createContext, useContext } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { type ScreenLayout, useScreenLayout } from '@/hooks/use-screen-layout';
import { CONTAINERS, SIZES, SPACING } from '@/theme';

/** Detail pages (a playlist, a title, a person) open over the tabs, with no side nav, so they stay a readable column. */
const DETAIL_MAX_WIDTH = 960;

export type ContentFrame = {
  /** Width, centring and side padding for a screen's header, body and footer. */
  style: StyleProp<ViewStyle>;
  layout: ScreenLayout;
  /** The width inside that padding, for laying out grids. */
  width: number;
};

/**
 * The frame a screen's content sits in: the phone column, the full area beside the side nav for tab screens,
 * or a centred column for detail pages on bigger screens.
 */
export const contentFrameFor = (layout: ScreenLayout, withNav: boolean): ContentFrame => {
  if (!layout.wide) {
    return { style: CONTAINERS.content, layout, width: Math.min(layout.windowWidth, SIZES.maxContentWidth) - SPACING.xl * 2 };
  }

  const maxWidth = withNav ? SIZES.maxWideContentWidth : DETAIL_MAX_WIDTH;

  return {
    style: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: layout.padding },
    layout,
    width: withNav ? layout.contentWidth : Math.min(layout.windowWidth, maxWidth) - layout.padding * 2,
  };
};

export const ContentFrameContext = createContext<ContentFrame | null>(null);

/** The frame of the screen this sits in, or the plain phone column outside a Screen. */
export const useContentFrame = (): ContentFrame => {
  const layout = useScreenLayout();
  const frame = useContext(ContentFrameContext);

  return frame ?? contentFrameFor(layout, false);
};
