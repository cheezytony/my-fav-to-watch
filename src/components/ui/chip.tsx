import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { COLOR_FADE } from '@/components/motion/transitions';
import { useColors } from '@/context/tone-context';
import { SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  /** The fill when selected. Leave out for the cream (dark app) or black (onboarding) pill. */
  color?: string;
};

export const Chip = ({ label, selected = false, onPress, icon, color }: ChipProps): ReactElement => {
  const colors = useColors();
  const fill = color ?? colors.action.negative;
  const selectedText = color ? colors.text.inverse : colors.action.onNegative;

  return (
    <PressableScale
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.base,
        COLOR_FADE,
        { backgroundColor: colors.bg.control, borderColor: colors.border.subtle },
        selected && { backgroundColor: fill, borderColor: fill },
        pressed && styles.pressed,
      ]}
    >
      {icon}
      <AppText variant="buttonSmall" color={selected ? selectedText : colors.text.primary}>
        {label}
      </AppText>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.8,
  },
});
