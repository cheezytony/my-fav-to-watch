import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { COLORS, SIZES, SPACING } from '@/theme';

type StepperProps = {
  label: string;
  /** Read out with the buttons: "day", "15 minutes". */
  unit: string;
  onStep: (step: 1 | -1) => void;
  canGoBack?: boolean;
  canGoOn?: boolean;
  disabled?: boolean;
};

/** A value with a step back and a step on either side, for days, times and counts. */
export const Stepper = ({ label, unit, onStep, canGoBack = true, canGoOn = true, disabled = false }: StepperProps): ReactElement => (
  <View style={styles.row}>
    <IconButton
      label={`Back one ${unit}`}
      icon={<ChevronLeft size={18} color={canGoBack && !disabled ? COLORS.text.primary : COLORS.text.muted} />}
      onPress={() => canGoBack && !disabled && onStep(-1)}
    />
    <AppText variant="bodyStrong" align="center" style={styles.label} accessibilityLiveRegion="polite">
      {label}
    </AppText>
    <IconButton
      label={`On one ${unit}`}
      icon={<ChevronRight size={18} color={canGoOn && !disabled ? COLORS.text.primary : COLORS.text.muted} />}
      onPress={() => canGoOn && !disabled && onStep(1)}
    />
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    padding: SPACING.xs,
    borderRadius: SIZES.radius.pill,
    backgroundColor: COLORS.bg.control,
  },
  label: { flex: 1 },
});
