import { useField, useFormikContext } from 'formik';
import { cloneElement, type ReactElement, type Ref, useCallback, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { Presence } from '@/components/motion/presence';
import { AppText } from '@/components/ui/app-text';
import { useColors } from '@/context/tone-context';
import { SPACING } from '@/theme';
import { useFormFocus } from './form-focus-context';

/** What every input passed to <FormField input={...} /> receives. */
export type FieldInputProps<T> = {
  value?: T;
  onChange?: (value: T) => void;
  onBlur?: () => void;
  invalid?: boolean;
  nativeID?: string;
  accessibilityLabel?: string;
  inputRef?: Ref<{ focus: () => void }>;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  disabled?: boolean;
};

type FormFieldProps<T> = {
  name: string;
  label: string;
  hint?: string;
  input: ReactElement<FieldInputProps<T>>;
};

export const FormField = <T,>({ name, label, hint, input }: FormFieldProps<T>): ReactElement => {
  const [field, meta, helpers] = useField<T>(name);
  const { isSubmitting, status, setStatus } = useFormikContext();
  const focus = useFormFocus();
  const id = useId();
  const error = meta.error;
  const showError = Boolean(error) && meta.touched;

  const inputRef = useCallback(
    (target: { focus: () => void } | null) => {
      focus.register(name, target);
    },
    [focus, name],
  );

  const onChange = (value: T): void => {
    void helpers.setValue(value, false);

    if (meta.error) {
      helpers.setError(undefined);
    }

    if (status) {
      setStatus(undefined);
    }
  };

  const colors = useColors();

  return (
    <View style={styles.field}>
      <AppText variant="label" nativeID={`${id}-label`}>
        {label}
      </AppText>
      {cloneElement(input, {
        value: field.value,
        onChange,
        onBlur: () => void helpers.setTouched(true),
        invalid: showError,
        nativeID: id,
        accessibilityLabel: label,
        inputRef,
        returnKeyType: focus.isLast(name) ? 'done' : 'next',
        onSubmitEditing: () => focus.focusNext(name),
        disabled: isSubmitting,
      })}
      {/* An error unfolds under the input and folds away once fixed, instead of shoving the form down. */}
      <Presence show={showError} gap={SPACING.xs}>
        <AppText variant="caption" color={colors.text.accent} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      </Presence>
      {hint ? (
        <Presence show={!showError} gap={SPACING.xs}>
          <AppText variant="caption" color={colors.text.muted}>
            {hint}
          </AppText>
        </Presence>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  field: { gap: SPACING.xs },
});
