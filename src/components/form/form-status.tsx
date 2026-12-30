import { useFormikContext } from 'formik';
import { CircleAlert, CircleCheck } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Presence } from '@/components/motion/presence';
import { AppText } from '@/components/ui/app-text';
import { useColors } from '@/context/tone-context';
import { SIZES, SPACING } from '@/theme';
import type { FormStatusValue } from './form';

/** The form's success or error lines, each unfolding into place and folding away when it clears. */
export const FormStatus = (): ReactElement => {
  const { status } = useFormikContext();
  const value = status as FormStatusValue | undefined;

  return (
    <>
      <Presence show={Boolean(value?.success)}>{value?.success ? <StatusBox tone="success" text={value.success} /> : null}</Presence>
      <Presence show={Boolean(value?.error)}>{value?.error ? <StatusBox tone="error" text={value.error} /> : null}</Presence>
    </>
  );
};

/** One line of form feedback. A partial save shows a success line and an error line together. */
const StatusBox = ({ tone, text }: { tone: 'success' | 'error'; text: string }): ReactElement => {
  const isError = tone === 'error';
  const Icon = isError ? CircleAlert : CircleCheck;
  const colors = useColors();

  return (
    <View accessibilityRole="alert" style={[styles.box, isError ? styles.error : styles.success]}>
      <Icon size={18} color={isError ? colors.action.danger : colors.action.positive} />
      <AppText variant="label" style={styles.text}>
        {text}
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
  error: { backgroundColor: 'rgba(229, 55, 43, 0.14)' },
  success: { backgroundColor: 'rgba(24, 169, 87, 0.16)' },
  text: { flex: 1 },
});
