import { type ComponentRef, type ReactElement, type Ref, useState } from 'react';
import { StyleSheet, Switch, TextInput, type TextInputProps, View } from 'react-native';
import { RatingStars } from '@/components/media/rating-stars';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { Segmented } from '@/components/ui/segmented';
import { useColors } from '@/context/tone-context';
import { PALETTE, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import type { FieldInputProps } from './form-field';

type TextInputFieldProps = FieldInputProps<string> &
  Pick<TextInputProps, 'placeholder' | 'autoCapitalize' | 'keyboardType' | 'autoComplete' | 'multiline' | 'maxLength' | 'autoCorrect' | 'secureTextEntry' | 'textContentType'> & {
    prefix?: string;
  };

export const TextInputField = ({
  value = '',
  onChange,
  onBlur,
  invalid,
  inputRef,
  returnKeyType,
  onSubmitEditing,
  disabled,
  prefix,
  multiline,
  nativeID,
  accessibilityLabel,
  ...rest
}: TextInputFieldProps): ReactElement => {
  const [focused, setFocused] = useState(false);
  const colors = useColors();

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.bg.control, borderColor: colors.border.subtle },
        multiline && styles.multiline,
        focused && { borderColor: colors.border.focus },
        invalid && { borderColor: colors.border.error },
      ]}
    >
      {prefix ? (
        <AppText variant="bodyStrong" color={colors.text.muted}>
          {prefix}
        </AppText>
      ) : null}
      <TextInput
        ref={inputRef as unknown as Ref<ComponentRef<typeof TextInput>>}
        nativeID={nativeID}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        editable={!disabled}
        returnKeyType={multiline ? 'default' : returnKeyType}
        blurOnSubmit={!multiline}
        submitBehavior={multiline ? 'newline' : 'submit'}
        onSubmitEditing={multiline ? undefined : onSubmitEditing}
        multiline={multiline}
        placeholderTextColor={colors.text.muted}
        style={[styles.input, { color: colors.text.primary }, multiline && styles.inputMultiline]}
        {...rest}
      />
    </View>
  );
};

type Option<T extends string> = { value: T; label: string };

type ChipSelectInputProps<T extends string> = FieldInputProps<T | T[]> & {
  options: Option<T>[];
  multiple?: boolean;
  max?: number;
};

export const ChipSelectInput = <T extends string>({ value, onChange, options, multiple = false, max, disabled }: ChipSelectInputProps<T>): ReactElement => {
  const selected: T[] = Array.isArray(value) ? value : value ? [value] : [];

  const toggle = (option: T): void => {
    if (!multiple) {
      onChange?.(option);

      return;
    }

    const next = selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option];

    if (max && next.length > max) {
      return;
    }

    onChange?.(next);
  };

  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Chip key={option.value} label={option.label} selected={selected.includes(option.value)} onPress={disabled ? undefined : () => toggle(option.value)} />
      ))}
    </View>
  );
};

type SegmentedInputProps<T extends string> = FieldInputProps<T> & { options: Option<T>[] };

export const SegmentedInput = <T extends string>({ value, onChange, options, accessibilityLabel }: SegmentedInputProps<T>): ReactElement => (
  <Segmented options={options} value={value ?? options[0].value} onChange={(next) => onChange?.(next)} accessibilityLabel={accessibilityLabel ?? 'Choose one'} />
);

export const RatingInput = ({ value = 0, onChange }: FieldInputProps<number>): ReactElement => (
  <RatingStars value={value} size={28} onChange={(next) => onChange?.(next)} />
);

type SwitchInputProps = FieldInputProps<boolean> & { description: string };

export const SwitchInput = ({ value = false, onChange, description, accessibilityLabel, disabled }: SwitchInputProps): ReactElement => {
  const colors = useColors();

  return (
    <View style={styles.switchRow}>
      <AppText variant="body" color={colors.text.secondary} style={styles.switchText}>
        {description}
      </AppText>
      <Switch
        accessibilityLabel={accessibilityLabel}
        value={value}
        disabled={disabled}
        onValueChange={(next) => onChange?.(next)}
        trackColor={{ true: colors.action.positive, false: colors.bg.skeleton }}
        thumbColor={PALETTE.white}
        {...({ activeThumbColor: PALETTE.white } as object)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: SIZES.control.lg,
    paddingHorizontal: SPACING.lg,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1,
  },
  multiline: { alignItems: 'flex-start', paddingVertical: SPACING.md, borderRadius: SIZES.radius.lg },
  input: {
    flex: 1,
    ...TYPOGRAPHY.body,
    paddingVertical: SPACING.md,
    outlineStyle: 'none',
  } as object,
  inputMultiline: { minHeight: 88, textAlignVertical: 'top', paddingVertical: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  switchText: { flex: 1 },
});
