import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, forwardRef, type ReactElement, type ReactNode, useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, Pressable, type PressableProps, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useColors, useTone } from '@/context/tone-context';
import { usePendingMorph } from '@/hooks/use-pending-morph';
import { type ColorScheme, GRADIENTS, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

export type ButtonTone = 'positive' | 'negative' | 'active' | 'ghost' | 'light' | 'danger';

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  tone?: ButtonTone;
  size?: 'md' | 'lg';
  /** The button's request is pending: it morphs into a round spinner and ignores presses until the answer is in. */
  loading?: boolean;
  icon?: ReactNode;
  /** Stretch to fill the row. Buttons size to their label by default. */
  fullWidth?: boolean;
};

const textColor = (tone: ButtonTone, colors: ColorScheme): string =>
  ({
    positive: colors.text.onColor,
    negative: colors.action.onNegative,
    active: colors.text.inverse,
    ghost: colors.text.primary,
    light: colors.text.primary,
    danger: colors.action.danger,
  })[tone];

/**
 * Green (with white text) is for the step forward. Negative is for backing out or saying no:
 * a cream pill in the dark app, black in onboarding. Active is the bright call to action: solid ember
 * in the dark app, the sunrise gradient in onboarding,
 * and danger is the outlined red for signing out, deleting and removing.
 * While `loading`, a full-width button shrinks into a circle holding a spinner, and grows back when it's done;
 * a button sized to its label swaps the label for the spinner in place.
 */
export const Button = forwardRef<ComponentRef<typeof Pressable>, ButtonProps>(function Button(
  { label, tone = 'positive', size = 'lg', loading = false, icon, fullWidth = false, disabled, style, ...rest },
  ref,
): ReactElement {
  const isDisabled = Boolean(disabled) || loading;
  const height = size === 'lg' ? SIZES.control.lg : SIZES.control.md;
  const [restWidth, setRestWidth] = useState<number | null>(null);
  const progress = usePendingMorph(loading);
  const colors = useColors();
  const isLight = useTone() === 'light';
  const labelColor = textColor(tone, colors);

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
    <View style={[styles.slot, { height }, fullWidth ? styles.slotFull : styles.slotFit]} onLayout={fullWidth ? onSlotLayout : undefined}>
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
            tone === 'positive' && { backgroundColor: state.pressed ? colors.action.positivePressed : colors.action.positive },
            tone === 'negative' && { backgroundColor: colors.action.negative },
            tone === 'active' && { backgroundColor: colors.action.active },
            tone === 'ghost' && [styles.outlined, { borderColor: colors.border.glass }],
            tone === 'light' && [styles.outlined, { backgroundColor: colors.bg.control, borderColor: colors.border.subtle }],
            tone === 'danger' && [styles.outlined, { borderColor: colors.action.danger }],
            Boolean(disabled) && styles.disabled,
            typeof style === 'function' ? style(state) : style,
          ]}
          {...rest}
        >
          {tone === 'active' && isLight ? (
            <LinearGradient colors={GRADIENTS.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          ) : null}
          <Animated.View style={[styles.inner, labelStyle]}>
            {icon}
            <AppText variant={size === 'lg' ? 'button' : 'buttonSmall'} color={labelColor} numberOfLines={1}>
              {label}
            </AppText>
          </Animated.View>
          {loading ? (
            <Animated.View style={[styles.spinner, spinnerStyle]} pointerEvents="none">
              <ActivityIndicator color={labelColor} />
            </Animated.View>
          ) : null}
        </PressableScale>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  slot: {
    justifyContent: 'center',
  },
  // A full-width button shrinks toward its centre while it loads.
  slotFull: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  // A button sized to its label sits at the start of a column, or in the middle of one that centres its children.
  slotFit: {
    alignItems: 'flex-start',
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
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  disabled: {
    opacity: 0.5,
  },
});
