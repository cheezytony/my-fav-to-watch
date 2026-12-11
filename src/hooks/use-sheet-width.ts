import { useWindowDimensions } from 'react-native';
import { SIZES, SPACING } from '@/theme';

/** Inner width of a bottom sheet, for laying out poster grids. */
export const useSheetWidth = (): number => {
  const { width } = useWindowDimensions();

  return Math.min(width, SIZES.maxContentWidth) - SPACING.xl * 2;
};
