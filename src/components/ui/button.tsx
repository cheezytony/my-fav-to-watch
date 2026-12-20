import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, forwardRef, type ReactElement, type ReactNode, useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, Pressable, type PressableProps, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { usePendingMorph } from '@/hooks/use-pending-morph';
import { COLORS, GRADIENTS, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

export type ButtonTone = 'positive' | 'negative' | 'active' | 'ghost' | 'light';

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  tone?: ButtonTone;
  size?: 'md' | 'lg';
  /** The button's request is pending: it morphs into a round spinner and ignores presses until the answer is in. */
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
};

const TEXT_COLOR: Record<ButtonTone, string> = {
  positive: COLORS.text.inverse,
  negative: COLORS.text.inverse,
  active: COLORS.text.inverse,
  ghost: COLORS.text.primary,
  light: COLORS.text.primary,
};

/**
 * Green is for the step forward, black is for backing out or saying no,
 * orange is the bright call to action used in onboarding.
 * While `loading`, a full-width button shrinks into a circle holding a spinner, and grows back when it's done;
 * a button sized to its label swaps the label for the spinner in place.
 */
export const Button = forwardRef<ComponentRef<typeof Pressable>, ButtonProps>(function Button(
  { label, tone = 'positive', size = 'lg', loading = false, icon, fullWidth = true, disabled, style, ...rest },
  ref,
): ReactElement {
  const isDisabled = Boolean(disabled) || loading;
  const height = size === 'lg' ? SIZES.control.lg : SIZES.control.md;
  const [restWidth, setRestWidth] = useState<number | null>(null);
  const progress = usePendingMorph(loading);

  const onSlotLayout = (event: LayoutChangeEvent): void => {
    setRestWidth(event.nativeEvent.layout.width);
  };

  const shellStyle = useAnimatedStyle(() => {
    if (!fullWidth || restWidth === null) {
      return {};
    }

    return { width: restWidth - (restWidth - height) * progress.get() };
  }, [fullWidth, restWidth, height]);
  const labelStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  const spinnerStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <View style={[styles.slot, { height, alignSelf: fullWidth ? 'stretch' : 'flex-start' }]} onLayout={fullWidth ? onSlotLayout : undefined}>
      <Animated.View style={[styles.shell, fullWidth && restWidth === null && styles.shellStretch, shellStyle]}>
        <PressableScale
          ref={ref}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: isDisabled, busy: loading }}
          disabled={isDisabled}
          style={(state) => [
            styles.base,
            { height },
            loading && fullWidth && styles.basePending,
            tone === 'positive' && { backgroundColor: state.pressed ? COLORS.action.positivePressed : COLORS.action.positive },
            tone === 'negative' && { backgroundColor: COLORS.action.negative },
            tone === 'ghost' && styles.ghost,
            tone === 'light' && styles.light,
            Boolean(disabled) && styles.disabled,
            typeof style === 'function' ? style(state) : style,
          ]}
          {...rest}
        >
          {tone === 'active' ? (
            <LinearGradient colors={GRADIENTS.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          ) : null}
          <Animated.View style={[styles.inner, labelStyle]}>
            {icon}
            <AppText variant="button" color={TEXT_COLOR[tone]} numberOfLines={1}>
              {label}
            </AppText>
          </Animated.View>
          {loading ? (
            <Animated.View style={[styles.spinner, spinnerStyle]} pointerEvents="none">
              <ActivityIndicator color={TEXT_COLOR[tone]} />
            </Animated.View>
          ) : null}
        </PressableScale>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    maxWidth: '100%',
  },
  shellStretch: {
    alignSelf: 'stretch',
  },
  base: {
    borderRadius: SIZES.radius.pill,
    paddingHorizontal: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  basePending: {
    paddingHorizontal: 0,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  spinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'rgba(29, 20, 36, 0.16)',
  },
  light: {
    backgroundColor: COLORS.bg.surface,
  },
  disabled: {
    opacity: 0.5,
  },
});
