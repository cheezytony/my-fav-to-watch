import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';

type SheetContainerProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Blocking sheets can't be closed by the X; the person has to choose. */
  dismissible?: boolean;
  onClose?: () => void;
  illustration?: ReactNode;
};

/**
 * The surface every bottom sheet sits on: liquid glass where available, a grab handle, and a title row.
 * The sheet route itself (snap points, gestures, backdrop) is set up in the root stack.
 */
export const SheetContainer = ({ title, subtitle, children, dismissible = true, onClose, illustration }: SheetContainerProps): ReactElement => {
  const insets = useSafeAreaInsets();
  const close = onClose ?? ((): void => router.back());

  return (
    <View style={styles.outer}>
      <GlassSurface strong intensity={60} style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.xl }]}>
        <View style={styles.handle} accessibilityElementsHidden importantForAccessibility="no" />
        {illustration ? <View style={styles.illustration}>{illustration}</View> : null}
        {title ? (
          <View style={styles.titleRow}>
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
        ) : null}
        {children}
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
    ...Platform.select({ web: { boxShadow: '0 -12px 40px rgba(29,20,36,0.18)' }, default: {} }),
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(29, 20, 36, 0.2)',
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
    backgroundColor: COLORS.bg.chip,
  },
});
