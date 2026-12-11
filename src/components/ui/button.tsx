import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, forwardRef, type ReactElement, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View } from 'react-native';
import { COLORS, GRADIENTS, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';

export type ButtonTone = 'positive' | 'negative' | 'active' | 'ghost' | 'light';

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  tone?: ButtonTone;
  size?: 'md' | 'lg';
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
 */
export const Button = forwardRef<ComponentRef<typeof Pressable>, ButtonProps>(function Button(
  { label, tone = 'positive', size = 'lg', loading = false, icon, fullWidth = true, disabled, style, ...rest },
  ref,
): ReactElement {
  const isDisabled = Boolean(disabled) || loading;
  const height = size === 'lg' ? SIZES.control.lg : SIZES.control.md;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={(state) => [
        styles.base,
        { height, alignSelf: fullWidth ? 'stretch' : 'flex-start' },
        tone === 'positive' && { backgroundColor: state.pressed ? COLORS.action.positivePressed : COLORS.action.positive },
        tone === 'negative' && { backgroundColor: COLORS.action.negative },
        tone === 'ghost' && styles.ghost,
        tone === 'light' && styles.light,
        isDisabled && styles.disabled,
        state.pressed && styles.pressed,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      {tone === 'active' ? (
        <LinearGradient colors={GRADIENTS.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      {loading ? (
        <ActivityIndicator color={TEXT_COLOR[tone]} />
      ) : (
        <View style={styles.inner}>
          {icon}
          <AppText variant="button" color={TEXT_COLOR[tone]}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  base: {
    borderRadius: SIZES.radius.pill,
    paddingHorizontal: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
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
  pressed: {
    transform: [{ scale: 0.98 }],
  },
});
