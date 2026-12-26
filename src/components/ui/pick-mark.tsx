import { Check } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS, PALETTE, SIZES } from '@/theme';

/** The round tick beside a row while a list is picking rows. Faded when no more can be picked. */
export const PickMark = ({ picked, blocked = false }: { picked: boolean; blocked?: boolean }): ReactElement => (
  <View style={[styles.mark, picked && styles.picked, blocked && !picked && styles.blocked]}>
    {picked ? <Check size={14} color={PALETTE.white} strokeWidth={3} /> : null}
  </View>
);

const styles = StyleSheet.create({
  mark: {
    width: 24,
    height: 24,
    borderRadius: SIZES.radius.pill,
    borderWidth: 2,
    borderColor: COLORS.text.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  picked: { backgroundColor: COLORS.action.positive, borderColor: COLORS.action.positive },
  blocked: { opacity: 0.35 },
});
