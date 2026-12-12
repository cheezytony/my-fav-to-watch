import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type SegmentedProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
};

export const Segmented = <T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedProps<T>): ReactElement => (
  <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={styles.track}>
    {options.map((option) => {
      const selected = option.value === value;

      return (
        <PressableScale
          key={option.value}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          onPress={() => onChange(option.value)}
          style={[styles.segment, selected && styles.selected]}
        >
          <AppText variant="label" color={selected ? COLORS.text.inverse : COLORS.text.secondary}>
            {option.label}
          </AppText>
        </PressableScale>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: SPACING.xs,
    borderRadius: SIZES.radius.pill,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  segment: {
    flex: 1,
    height: SIZES.control.sm,
    borderRadius: SIZES.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: COLORS.action.negative,
  },
});
