import { Minus, Plus, X } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FieldInputProps } from '@/components/form';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { minutesLabel } from '@/features/schedule/calendar';
import { addSlot, nudgeSlot, SLOT_STEP, slotsOn, WEEK_ORDER, WEEKDAY_NAMES } from '@/features/schedule/slots';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { WeeklySlot } from '@/types';

const EdgeStepper = ({ label, onStep, disabled }: { label: string; onStep: (step: number) => void; disabled?: boolean }): ReactElement => (
  <View style={styles.edge}>
    <IconButton label={`${label} half an hour earlier`} icon={<Minus size={14} color={COLORS.text.primary} />} onPress={() => !disabled && onStep(-SLOT_STEP)} />
    <AppText variant="label" align="center" style={styles.edgeLabel}>
      {label}
    </AppText>
    <IconButton label={`${label} half an hour later`} icon={<Plus size={14} color={COLORS.text.primary} />} onPress={() => !disabled && onStep(SLOT_STEP)} />
  </View>
);

/** Every weekday with its watch times, each with a start and end that move in half hours. */
export const SlotsInput = ({ value = [], onChange, disabled }: FieldInputProps<WeeklySlot[]>): ReactElement => {
  const replace = (from: WeeklySlot, to: WeeklySlot | null): void =>
    onChange?.(value.flatMap((slot) => (slot === from ? (to ? [to] : []) : [slot])));

  return (
    <View style={styles.days}>
      {WEEK_ORDER.map((day) => {
        const times = slotsOn(value, day);

        return (
          <View key={day} style={styles.day}>
            <View style={styles.dayHead}>
              <AppText variant="bodyStrong" style={styles.flex}>
                {WEEKDAY_NAMES[day]}
              </AppText>
              <Button label="Add time" tone="ghost" size="md" disabled={disabled} onPress={() => onChange?.(addSlot(value, day))} />
            </View>
            {times.length === 0 ? (
              <AppText variant="caption" color={COLORS.text.muted}>
                No watch time. Series skip this day.
              </AppText>
            ) : null}
            {times.map((slot) => (
              <View key={`${slot.start}-${slot.end}`} style={styles.slot}>
                <EdgeStepper label={minutesLabel(slot.start)} disabled={disabled} onStep={(step) => replace(slot, nudgeSlot(slot, 'start', step))} />
                <AppText variant="caption" color={COLORS.text.muted}>
                  to
                </AppText>
                <EdgeStepper
                  label={slot.end >= 24 * 60 ? 'midnight' : minutesLabel(slot.end)}
                  disabled={disabled}
                  onStep={(step) => replace(slot, nudgeSlot(slot, 'end', step))}
                />
                <IconButton
                  label={`Remove ${WEEKDAY_NAMES[day]} ${minutesLabel(slot.start)}`}
                  icon={<X size={16} color={COLORS.text.secondary} />}
                  onPress={() => !disabled && replace(slot, null)}
                />
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  days: { gap: SPACING.sm },
  day: { gap: SPACING.xs, padding: SPACING.sm, borderRadius: SIZES.radius.md, backgroundColor: COLORS.bg.surfaceSoft },
  dayHead: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  slot: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SPACING.xs },
  edge: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: SIZES.radius.pill, backgroundColor: COLORS.bg.control },
  edgeLabel: { minWidth: 64 },
});
