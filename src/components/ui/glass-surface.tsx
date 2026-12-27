import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactElement, ReactNode } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useColors, useTone } from '@/context/tone-context';

type GlassSurfaceProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  /** A stronger wash keeps text readable over busy backgrounds. */
  strong?: boolean;
  /** Overrides the wash colour, for surfaces that must stay readable even where the blur doesn't draw. */
  wash?: string;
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
 * In the dark app it is smoked plum glass with a faint cream edge; in onboarding it stays white.
 */
export const GlassSurface = ({ children, style, intensity = 40, strong = false, wash }: GlassSurfaceProps): ReactElement => {
  const tone = useTone();
  const colors = useColors();
  const fill = wash ?? (strong ? colors.bg.glassStrong : colors.bg.glass);

  if (canUseLiquidGlass()) {
    return (
      <GlassView style={style} glassEffectStyle="regular" colorScheme={tone} tintColor={wash ?? (strong ? fill : undefined)}>
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[styles.frame, { borderColor: colors.border.glass }, style]}>
      <BlurView intensity={intensity} tint={tone} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: 1,
  },
});
