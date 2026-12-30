import { type ReactElement, useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useColors } from '@/context/tone-context';
import { usePendingMorph } from '@/hooks/use-pending-morph';
import { SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type SegmentedProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /**
   * The tab whose request is still on its way, for tabs that save as soon as they're picked.
   * It shows as chosen and morphs into a spinner, and the other tabs wait until the answer is in.
   */
  pendingValue?: T | null;
};

type SegmentTabProps = {
  label: string;
  selected: boolean;
  pending: boolean;
  locked: boolean;
  onPress: () => void;
};

const TAB_HEIGHT = SIZES.control.sm;

const SegmentTab = ({ label, selected, pending, locked, onPress }: SegmentTabProps): ReactElement => {
  const [width, setWidth] = useState<number | null>(null);
  const progress = usePendingMorph(pending);
  const colors = useColors();

  const onLayout = (event: LayoutChangeEvent): void => {
    setWidth(event.nativeEvent.layout.width);
  };

  const pillStyle = useAnimatedStyle(() => {
    if (width === null) {
      return {};
    }

    const pillWidth = width - (width - TAB_HEIGHT) * progress.get();

    return { width: pillWidth, left: (width - pillWidth) / 2 };
  }, [width]);
  const labelStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  const spinnerStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected, busy: pending, disabled: locked }}
      disabled={locked}
      onPress={onPress}
      onLayout={onLayout}
      style={styles.segment}
    >
      {selected ? (
        <Animated.View style={[styles.pill, { backgroundColor: colors.action.negative }, width === null && styles.pillStretch, pillStyle]} pointerEvents="none" />
      ) : null}
      <Animated.View style={labelStyle}>
        <AppText variant="buttonSmall" numberOfLines={1} color={selected ? colors.action.onNegative : colors.text.secondary}>
          {label}
        </AppText>
      </Animated.View>
      {pending ? (
        <Animated.View style={[styles.spinner, spinnerStyle]} pointerEvents="none">
          <ActivityIndicator size="small" color={colors.action.onNegative} />
        </Animated.View>
      ) : null}
    </PressableScale>
  );
};

export const Segmented = <T extends string>({ options, value, onChange, accessibilityLabel, pendingValue = null }: SegmentedProps<T>): ReactElement => {
  const isPending = pendingValue !== null;
  const shown = pendingValue ?? value;
  const colors = useColors();

  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={[styles.track, { backgroundColor: colors.bg.control, borderColor: colors.border.subtle }]}>
      {options.map((option) => (
        <SegmentTab
          key={option.value}
          label={option.label}
          selected={option.value === shown}
          pending={option.value === pendingValue}
          locked={isPending}
          onPress={() => {
            if (option.value !== shown) {
              onChange(option.value);
            }
          }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    padding: SPACING.xs,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1,
  },
  segment: {
    flexShrink: 1,
    minWidth: TAB_HEIGHT,
    height: TAB_HEIGHT,
    paddingHorizontal: SPACING.lg,
    borderRadius: SIZES.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: SIZES.radius.pill,
  },
  pillStretch: {
    left: 0,
    right: 0,
  },
  spinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
