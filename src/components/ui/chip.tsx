import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { COLORS, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  color?: string;
};

export const Chip = ({ label, selected = false, onPress, icon, color = COLORS.action.active }: ChipProps): ReactElement => (
  <PressableScale
    accessibilityRole={onPress ? 'button' : 'text'}
    accessibilityState={{ selected }}
    onPress={onPress}
    disabled={!onPress}
    style={({ pressed }) => [styles.base, selected && { backgroundColor: color, borderColor: color }, pressed && styles.pressed]}
  >
    {icon}
    <AppText variant="label" color={selected ? COLORS.text.inverse : COLORS.text.primary}>
      {label}
    </AppText>
  </PressableScale>
);

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: SIZES.radius.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  pressed: {
    opacity: 0.8,
  },
});
