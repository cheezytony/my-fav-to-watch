import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Segmented } from '@/components/ui/segmented';
import { CALENDAR_VIEWS, type CalendarView, periodLabel } from '@/features/schedule/calendar';
import { COLORS, SPACING } from '@/theme';

type CalendarControlsProps = {
  view: CalendarView;
  anchor: Date;
  onView: (view: CalendarView) => void;
  onStep: (step: 1 | -1) => void;
  onToday: () => void;
};

const UNIT: Record<CalendarView, string> = { month: 'month', week: 'week', day: 'day', hour: 'hour' };

/** Month, week, day or hour, then the period shown with steps either side and a way back to now. */
export const CalendarControls = ({ view, anchor, onView, onStep, onToday }: CalendarControlsProps): ReactElement => (
  <View style={styles.stack}>
    <Segmented options={CALENDAR_VIEWS} value={view} onChange={onView} accessibilityLabel="Calendar view" />
    <View style={styles.row}>
      <IconButton label={`Previous ${UNIT[view]}`} icon={<ChevronLeft size={20} color={COLORS.text.primary} />} onPress={() => onStep(-1)} />
      <AppText variant="subheading" align="center" style={styles.label} accessibilityRole="header" accessibilityLiveRegion="polite">
        {periodLabel(view, anchor)}
      </AppText>
      <IconButton label={`Next ${UNIT[view]}`} icon={<ChevronRight size={20} color={COLORS.text.primary} />} onPress={() => onStep(1)} />
      <Button label="Now" tone="light" size="md" onPress={onToday} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  stack: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  label: { flex: 1 },
});
