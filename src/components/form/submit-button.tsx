import { useFormikContext } from 'formik';
import { type ComponentRef, type ReactElement, useCallback } from 'react';
import type { Pressable } from 'react-native';
import { Button, type ButtonTone } from '@/components/ui/button';
import { useFormFocus } from './form-focus-context';

type SubmitButtonProps = {
  label: string;
  tone?: ButtonTone;
  /** Stretches to fill its row, as beside other buttons in a panel's footer. */
  fullWidth?: boolean;
};

export const SubmitButton = ({ label, tone = 'positive', fullWidth = false }: SubmitButtonProps): ReactElement => {
  const { submitForm, isSubmitting } = useFormikContext();
  const { registerSubmit } = useFormFocus();

  const ref = useCallback(
    (target: ComponentRef<typeof Pressable> | null) => {
      const focusable = target as unknown as { focus?: () => void } | null;

      registerSubmit(focusable?.focus ? { focus: () => focusable.focus?.() } : null);
    },
    [registerSubmit],
  );

  return <Button ref={ref} label={label} tone={tone} loading={isSubmitting} fullWidth={fullWidth} onPress={() => void submitForm()} />;
};
