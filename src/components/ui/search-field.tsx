import { Search, X } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { APPEAR, DISAPPEAR } from '@/components/motion/transitions';
import { COLORS, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import { PressableScale } from './pressable-scale';

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** What the field searches, for screen readers. */
  accessibilityLabel: string;
};

/** A rounded search box with a clear button that fades in once something is typed. */
export const SearchField = ({ value, onChange, placeholder, accessibilityLabel }: SearchFieldProps): ReactElement => (
  <View style={styles.box}>
    <Search size={18} color={COLORS.text.muted} />
    <TextInput
      accessibilityLabel={accessibilityLabel}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={COLORS.text.muted}
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="search"
      style={styles.input}
    />
    {value ? (
      <Animated.View entering={APPEAR} exiting={DISAPPEAR}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => onChange('')}>
          <X size={18} color={COLORS.text.muted} />
        </PressableScale>
      </Animated.View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: SIZES.control.md,
    paddingHorizontal: SPACING.md,
    borderRadius: SIZES.radius.pill,
    backgroundColor: COLORS.bg.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  // The rounded box already shows where typing goes, so the web focus outline stays off, as in form inputs.
  input: { flex: 1, ...TYPOGRAPHY.body, color: COLORS.text.primary, height: '100%', outlineStyle: 'none' } as object,
});
