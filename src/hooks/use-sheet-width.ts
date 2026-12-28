import { SIZES, SPACING } from '@/theme';
import { useScreenLayout } from './use-screen-layout';

/** Inner width of a bottom sheet (or of the dialog it becomes on bigger screens), for laying out poster grids. */
export const useSheetWidth = (): number => {
  const { wide, windowWidth } = useScreenLayout();

  return Math.min(windowWidth, wide ? SIZES.dialogWidth : SIZES.maxContentWidth) - SPACING.xl * 2;
};
