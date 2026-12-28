import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type MiniSwitchProps = {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  /** What the switch does, for screen readers, when the short label isn't enough on its own. */
  accessibilityLabel?: string;
};

const TRACK_WIDTH = 34;
const TRACK_HEIGHT = 20;
const KNOB = 14;

/** A small switch with a small label beside it, for settings inside a list row such as "Can edit". */
export const MiniSwitch = ({ label, value, onChange, accessibilityLabel }: MiniSwitchProps): ReactElement => (
  <PressableScale
    pressScale={MOTION.press.scale.icon}
    accessibilityRole="switch"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ checked: value }}
    hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
    onPress={() => onChange(!value)}
    style={styles.row}
  >
    <AppText variant="caption" color={COLORS.text.secondary}>
      {label}
    </AppText>
    <View style={[styles.track, value ? styles.trackOn : styles.trackOff]}>
      <View style={[styles.knob, value ? styles.knobOn : styles.knobOff]} />
    </View>
  </PressableScale>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: SIZES.radius.pill,
    padding: (TRACK_HEIGHT - KNOB) / 2 - 1,
    borderWidth: 1,
    justifyContent: 'center',
  },
  trackOn: { backgroundColor: COLORS.action.active, borderColor: COLORS.action.active },
  trackOff: { backgroundColor: 'transparent', borderColor: COLORS.text.muted },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2 },
  knobOn: { alignSelf: 'flex-end', backgroundColor: PALETTE.plum },
  knobOff: { alignSelf: 'flex-start', backgroundColor: COLORS.text.muted },
});
