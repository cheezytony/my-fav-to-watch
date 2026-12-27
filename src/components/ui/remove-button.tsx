import { X } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { COLORS, MOTION, SIZES } from '@/theme';
import { PressableScale } from './pressable-scale';

type RemoveButtonProps = {
  /** Says what goes and where from, such as "Remove Owambe from your library". */
  accessibilityLabel: string;
  onPress: () => void;
  /** The removal is on its way: the x turns into a spinner and ignores presses. */
  busy?: boolean;
  disabled?: boolean;
};

const SIZE = SIZES.removeButton;
/** The button draws at 24 px, but the touch area reaches 44 px so it is still easy to hit. */
const TOUCH_PAD = (44 - SIZE) / 2;

/** The small round (x) at the end of a library, playlist or passkey row. */
export const RemoveButton = ({ accessibilityLabel, onPress, busy = false, disabled = false }: RemoveButtonProps): ReactElement => (
  <PressableScale
    pressScale={MOTION.press.scale.card}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ busy, disabled: busy || disabled }}
    disabled={busy || disabled}
    hitSlop={TOUCH_PAD}
    onPress={onPress}
    style={styles.button}
  >
    {busy ? <ActivityIndicator size="small" color={COLORS.text.muted} /> : <X size={14} color={COLORS.text.secondary} strokeWidth={2.4} />}
  </PressableScale>
);

const styles = StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
});
