import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { addDays, eventsIn, monthGrid, sameDay, startOfDay } from '@/features/schedule/calendar';
import { COLORS, MOTION, SIZES } from '@/theme';
import type { WatchEvent } from '@/types';
import { eventLook } from './event-colors';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Titles shown in a day before the rest collapse into "+2". */
const SHOWN_PER_DAY = 2;

type MonthViewProps = {
  anchor: Date;
  events: WatchEvent[];
  onPickDay: (day: Date) => void;
};

/** Six weeks of days with each day's first watches; a tap on a day opens it. */
export const MonthView = ({ anchor, events, onPickDay }: MonthViewProps): ReactElement => {
  const today = new Date();

  return (
    <View style={styles.month} accessibilityLabel="Month">
      <View style={styles.week}>
        {WEEKDAYS.map((name) => (
          <AppText key={name} variant="overline" color={COLORS.text.muted} align="center" style={styles.cell}>
            {name}
          </AppText>
        ))}
      </View>
      {monthGrid(anchor).map((week) => (
        <View key={week[0].toISOString()} style={styles.week}>
          {week.map((day) => {
            const start = startOfDay(day);
            const mine = eventsIn(events, start, addDays(start, 1));
            const outside = day.getMonth() !== anchor.getMonth();
            const isToday = sameDay(day, today);
            const asks = mine.filter((event) => event.needsAnswer).length;

            return (
              <PressableScale
                key={day.toISOString()}
                pressScale={MOTION.press.scale.card}
                accessibilityRole="button"
                accessibilityLabel={`${day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}, ${mine.length === 1 ? '1 watch' : `${mine.length} watches`}${asks ? `, ${asks} waiting for your answer` : ''}`}
                onPress={() => onPickDay(day)}
                style={[styles.cell, styles.day, outside && styles.outside]}
              >
                <View style={[styles.number, isToday && styles.today]}>
                  <AppText variant="caption" color={isToday ? COLORS.action.onNegative : COLORS.text.secondary} style={styles.numberText}>
                    {String(day.getDate())}
                  </AppText>
                </View>
                {mine.slice(0, SHOWN_PER_DAY).map((event) => {
                  const look = eventLook(event);

                  return (
                    <View
                      key={event.id}
                      style={[
                        styles.pill,
                        {
                          backgroundColor: look.fill,
                          borderColor: look.border,
                          borderStyle: look.dashed ? 'dashed' : 'solid',
                          opacity: look.faded ? 0.5 : 1,
                        },
                      ]}
                    >
                      <AppText variant="caption" color={look.text} numberOfLines={1} style={styles.pillText}>
                        {event.item.title}
                      </AppText>
                    </View>
                  );
                })}
                {mine.length > SHOWN_PER_DAY ? (
                  <AppText variant="caption" color={COLORS.text.muted} style={styles.pillText}>
                    {`+${mine.length - SHOWN_PER_DAY}`}
                  </AppText>
                ) : null}
              </PressableScale>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  month: { gap: 2 },
  week: { flexDirection: 'row', gap: 2 },
  cell: { flex: 1, minWidth: 0 },
  day: {
    minHeight: 76,
    padding: 3,
    gap: 2,
    borderRadius: SIZES.radius.sm - 4,
    backgroundColor: COLORS.bg.surfaceSoft,
  },
  outside: { opacity: 0.45 },
  number: { alignSelf: 'flex-start', minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  today: { backgroundColor: COLORS.action.negative },
  numberText: { fontWeight: '700' },
  pill: { borderRadius: 4, borderWidth: 1, paddingHorizontal: 3 },
  pillText: { fontSize: 10, lineHeight: 13 },
});

