import { useFormikContext } from 'formik';
import { CircleAlert, CircleCheck } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { FormStatusValue } from './form';

export const FormStatus = (): ReactElement | null => {
  const { status } = useFormikContext();
  const value = status as FormStatusValue;

  if (!value?.error && !value?.success) {
    return null;
  }

  const isError = Boolean(value.error);
  const Icon = isError ? CircleAlert : CircleCheck;

  return (
    <View accessibilityRole="alert" style={[styles.box, isError ? styles.error : styles.success]}>
      <Icon size={18} color={isError ? COLORS.action.danger : COLORS.action.positive} />
      <AppText variant="label" style={styles.text}>
        {value.error ?? value.success}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: SIZES.radius.md,
  },
  error: { backgroundColor: 'rgba(229, 55, 43, 0.1)' },
  success: { backgroundColor: 'rgba(24, 169, 87, 0.12)' },
  text: { flex: 1 },
});
