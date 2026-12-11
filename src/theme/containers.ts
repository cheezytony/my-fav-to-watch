import { StyleSheet } from 'react-native';
import { COLORS } from './colors';
import { SIZES } from './sizes';
import { SPACING } from './spacing';

export const CONTAINERS = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg.base,
  },
  content: {
    width: '100%',
    maxWidth: SIZES.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.xl,
  },
  card: {
    backgroundColor: COLORS.bg.surface,
    borderRadius: SIZES.radius.lg,
    padding: SPACING.lg,
  },
  cardSoft: {
    backgroundColor: COLORS.bg.surfaceSoft,
    borderRadius: SIZES.radius.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  sheet: {
    borderTopLeftRadius: SIZES.radius.xl,
    borderTopRightRadius: SIZES.radius.xl,
    overflow: 'hidden',
  },
});
