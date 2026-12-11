import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactElement, ReactNode } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { COLORS } from '@/theme';

type GlassSurfaceProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  /** A stronger white wash keeps text readable over busy backgrounds. */
  strong?: boolean;
};

const canUseLiquidGlass = (): boolean => {
  try {
    return Platform.OS === 'ios' && isLiquidGlassAvailable();
  } catch {
    return false;
  }
};

/**
 * Liquid glass on iOS 26 and later, a frosted blur everywhere else (backdrop-filter on web).
 */
export const GlassSurface = ({ children, style, intensity = 40, strong = false }: GlassSurfaceProps): ReactElement => {
  if (canUseLiquidGlass()) {
    return (
      <GlassView style={style} glassEffectStyle="regular" tintColor={strong ? 'rgba(255,255,255,0.5)' : undefined}>
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[styles.frame, style]}>
      <BlurView intensity={intensity} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? COLORS.bg.glassStrong : COLORS.bg.glass }]} />
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
});
