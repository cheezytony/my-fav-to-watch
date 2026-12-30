import { type ComponentRef, type ReactElement, useRef } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { addDays, eventsIn, monthGrid, sameDay, startOfDay } from '@/features/schedule/calendar';
import { columnAt, dayDropStart, type DropTarget, rowAt } from '@/features/schedule/drag';
import { useCalendarDrag } from '@/hooks/use-calendar-drag';
import { COLORS, MOTION, SIZES } from '@/theme';
import type { WatchEvent } from '@/types';
import { DraggableEvent } from './draggable-event';
import { DropGhost } from './drop-ghost';
import { eventLook } from './event-colors';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Titles shown in a day before the rest collapse into "+2". */
const SHOWN_PER_DAY = 2;

/** The space between days, in points. */
const GAP = 2;

type MonthViewProps = {
  anchor: Date;
  events: WatchEvent[];
  onPickDay: (day: Date) => void;
  /** Saves a watch dragged to another day. Without it, watches don't drag. */
  onMoveEvent?: (event: WatchEvent, target: DropTarget) => void;
};

/**
 * Six weeks of days with each day's first watches; a tap on a day opens it. A watch still to come
 * can be dragged to another day, keeping its time of day.
 */
export const MonthView = ({ anchor, events, onPickDay, onMoveEvent }: MonthViewProps): ReactElement => {
  const today = new Date();
  const weeks = monthGrid(anchor);
  const container = useRef<ComponentRef<typeof View>>(null);
  /** Where the month sat on screen when the drag began, and how wide it is. */
  const frame = useRef({ x: 0, y: 0, width: 0 });
  const rows = useRef<{ y: number; height: number }[]>([]);
  const { drag, handlersFor, guard } = useCalendarDrag((event, move) => {
    const x = move.x - frame.current.x;
    const y = move.y - frame.current.y + move.scrolled;
    const column = columnAt(x, (frame.current.width - GAP * 6) / 7, 7, GAP);
    const row = rowAt(y, rows.current);

    return column === null || row === null ? null : dayDropStart(new Date(event.startsAt), weeks[row][column]);
  }, onMoveEvent);

  const measure = (): void => {
    container.current?.measureInWindow((x, y, width) => {
      frame.current = { x, y, width };
    });
  };

  return (
    <View ref={container} style={styles.month} accessibilityLabel="Month">
      <View style={styles.week}>
        {WEEKDAYS.map((name) => (
          <AppText key={name} variant="overline" color={COLORS.text.muted} align="center" style={styles.cell}>
            {name}
          </AppText>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View
          key={week[0].toISOString()}
          style={styles.week}
          onLayout={(event: LayoutChangeEvent) => {
            rows.current[row] = { y: event.nativeEvent.layout.y, height: event.nativeEvent.layout.height };
          }}
        >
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
                onPress={guard(() => onPickDay(day))}
                style={[styles.cell, styles.day, outside && styles.outside]}
              >
                <View style={[styles.number, isToday && styles.today]}>
                  <AppText variant="caption" color={isToday ? COLORS.action.onNegative : COLORS.text.secondary} style={styles.numberText}>
                    {String(day.getDate())}
                  </AppText>
                </View>
                {mine.slice(0, SHOWN_PER_DAY).map((event) => {
                  const look = eventLook(event);
                  const handlers = handlersFor(event);

                  return (
                    <DraggableEvent
                      key={event.id}
                      {...handlers}
                      onStart={() => {
                        measure();
                        handlers.onStart();
                      }}
                    >
                      <View
                        style={[
                          styles.pill,
                          {
                            backgroundColor: look.fill,
                            borderColor: look.border,
                            borderStyle: look.dashed ? 'dashed' : 'solid',
                            opacity: drag?.event.id === event.id ? 0.35 : look.faded ? 0.5 : 1,
                          },
                        ]}
                      >
                        <AppText variant="caption" color={look.text} numberOfLines={1} style={styles.pillText}>
                          {event.item.title}
                        </AppText>
                      </View>
                    </DraggableEvent>
                  );
                })}
                {drag && drag.target.changed && sameDay(drag.target.startsAt, day) ? (
                  <DropGhost compact title={drag.event.item.title} target={drag.target} style={styles.ghost} />
                ) : null}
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
  month: { gap: GAP },
  week: { flexDirection: 'row', gap: GAP },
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
  ghost: { paddingHorizontal: 3, paddingVertical: 0 },
});

