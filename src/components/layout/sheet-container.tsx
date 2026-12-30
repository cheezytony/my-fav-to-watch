import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStaggered } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useScreenLayout } from '@/hooks/use-screen-layout';
import { sheetHeightLimit } from '@/navigation/sheet-snaps';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';

type SheetContainerProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Blocking sheets can't be closed by the X; the person has to choose. */
  dismissible?: boolean;
  onClose?: () => void;
  illustration?: ReactNode;
  /** The snap points the sheet opens at (from SHEET_SNAPS). Leave out for a sheet that sizes itself to its content. */
  snapPoints?: readonly number[];
};

/** How far the sheet's surface carries on below the bottom of the screen, so a keyboard or a bouncy open never shows a gap. */
const SHEET_BLEED = 480;

/**
 * The surface every bottom sheet sits on: a near-solid surface (with liquid glass where available), a grab handle, and a title row.
 * The sheet route itself (snap points, gestures, backdrop) is set up in the root stack.
 * A fixed sheet fills its tallest snap point and a content-sized one stops short of the top of the screen;
 * either way a scrolling child gets the room that is left, so long content scrolls instead of running off screen.
 */
export const SheetContainer = ({ title, subtitle, children, dismissible = true, onClose, illustration, snapPoints }: SheetContainerProps): ReactElement => {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { wide } = useScreenLayout();
  const limit = sheetHeightLimit(screenHeight, insets.top, snapPoints);
  const isFixed = snapPoints !== undefined && snapPoints.length > 0;
  const close = onClose ?? ((): void => router.back());
  // The title, then each part of the sheet, fades up in turn as the sheet opens.
  const parts = useStaggered([
    illustration ? (
      <View key="illustration" style={styles.illustration}>
        {illustration}
      </View>
    ) : null,
    title ? (
      <View key="title" style={styles.titleRow}>
        <View style={styles.titles}>
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="body" color={COLORS.text.secondary}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {dismissible ? (
          <PressableScale pressScale={MOTION.press.scale.icon} accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8} style={styles.close}>
            <X size={18} color={COLORS.text.primary} />
          </PressableScale>
        ) : null}
      </View>
    ) : null,
    children,
  ], { gap: SPACING.lg });

  return (
    <View style={[styles.outer, wide && styles.outerWide, isFixed ? { height: limit } : { maxHeight: limit }]}>
      {/* On bigger screens the sheet floats as a dialog with all four corners rounded, so nothing bleeds below it. */}
      {wide ? null : <View style={styles.bleed} accessibilityElementsHidden importantForAccessibility="no" />}
      <GlassSurface
        strong
        wash={COLORS.bg.sheet}
        intensity={60}
        style={[styles.sheet, wide && styles.sheetWide, isFixed && styles.sheetFixed, { paddingBottom: (wide ? 0 : insets.bottom) + SPACING.xl }]}
      >
        <View style={styles.handle} accessibilityElementsHidden importantForAccessibility="no" />
        {parts}
      </GlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    maxWidth: SIZES.maxContentWidth,
    alignSelf: 'center',
  },
  sheet: {
    borderTopLeftRadius: SIZES.radius.xl,
    borderTopRightRadius: SIZES.radius.xl,
    borderBottomWidth: 0,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    gap: SPACING.lg,
    flexShrink: 1,
    minHeight: 0,
  },
  sheetFixed: { flexGrow: 1 },
  outerWide: { maxWidth: SIZES.dialogWidth, paddingBottom: SPACING.xxl },
  sheetWide: { borderRadius: SIZES.radius.xl, borderBottomWidth: 1 },
  bleed: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -SHEET_BLEED,
    height: SHEET_BLEED + SIZES.radius.xl,
    backgroundColor: COLORS.bg.sheet,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 236, 222, 0.3)',
    marginBottom: SPACING.xs,
  },
  illustration: { alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  titles: { flex: 1, gap: SPACING.xs },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
});
