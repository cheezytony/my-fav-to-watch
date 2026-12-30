import { type ReactElement, useEffect, useState } from 'react';
import { type GestureResponderEvent, type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { addDays, DAY_MINUTES, layoutWindow, minutesLabel, sameDay, startOfDay } from '@/features/schedule/calendar';
import { type DropTarget, GRID_STEP, gridDropStart } from '@/features/schedule/drag';
import { slotsOn } from '@/features/schedule/slots';
import { useCalendarDrag } from '@/hooks/use-calendar-drag';
import { COLORS, SPACING } from '@/theme';
import type { WatchEvent, WeeklySlot } from '@/types';
import { DraggableEvent } from './draggable-event';
import { DropGhost } from './drop-ghost';
import { EventBlock } from './event-block';

const GUTTER = 44;

/** A tap on an empty part of a column picks a time on the quarter hour. */
const PICK_STEP = 15;

type TimeGridProps = {
  days: Date[];
  events: WatchEvent[];
  slots: WeeklySlot[];
  /** The first hour shown; the grid runs to midnight. */
  startHour: number;
  hourHeight: number;
  onPressEvent: (event: WatchEvent) => void;
  onPickTime: (time: Date) => void;
  /** Saves a watch dragged to a new time. Without it, watches don't drag. */
  onMoveEvent?: (event: WatchEvent, target: DropTarget) => void;
};

/** Ticks every minute so the line for now moves down the column. */
const useNow = (): Date => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);

    return () => clearInterval(timer);
  }, []);

  return now;
};

/**
 * Days side by side with an hour scale, watch times shaded, and each watch sized to its length.
 * Watches that overlap share the width. A watch still to come can be dragged to another time, or
 * another day of the week, in quarter hours: held first by touch, straight away with a mouse.
 */
export const TimeGrid = ({ days, events, slots, startHour, hourHeight, onPressEvent, onPickTime, onMoveEvent }: TimeGridProps): ReactElement => {
  const now = useNow();
  const [columnWidth, setColumnWidth] = useState(0);
  const hours = Array.from({ length: 24 - startHour }, (_, index) => startHour + index);
  const perMinute = hourHeight / 60;
  const height = hours.length * hourHeight;
  const offset = startHour * 60;
  const { drag, handlersFor, guard } = useCalendarDrag((event, move) => {
    const startsAt = new Date(event.startsAt);
    const from = days.findIndex((day) => sameDay(day, startsAt));

    if (from < 0) {
      return null;
    }

    const across = columnWidth > 0 ? Math.round(move.dx / columnWidth) : 0;
    const shift = Math.min(days.length - 1 - from, Math.max(-from, across));

    return gridDropStart(startsAt, { days: shift, minutes: move.dy / perMinute, step: GRID_STEP, min: offset });
  }, onMoveEvent);

  const pick = (day: Date, event: GestureResponderEvent): void => {
    const minute = offset + event.nativeEvent.locationY / perMinute;
    const rounded = Math.min(DAY_MINUTES - PICK_STEP, Math.floor(minute / PICK_STEP) * PICK_STEP);

    onPickTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(rounded / 60), rounded % 60));
  };

  return (
    <View style={styles.grid}>
      {days.length > 1 ? (
        <View style={styles.headRow}>
          <View style={{ width: GUTTER }} />
          {days.map((day) => {
            const isToday = sameDay(day, now);

            return (
              <View key={day.toISOString()} style={styles.head}>
                <AppText variant="overline" color={COLORS.text.muted} align="center">
                  {day.toLocaleDateString([], { weekday: 'short' })}
                </AppText>
                <View style={[styles.dayNumber, isToday && styles.today]}>
                  <AppText variant="caption" color={isToday ? COLORS.action.onNegative : COLORS.text.secondary} style={styles.bold}>
                    {String(day.getDate())}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
      <View style={styles.body}>
        <View style={{ width: GUTTER, height }}>
          {hours.map((hour) => (
            <AppText key={hour} variant="caption" color={COLORS.text.muted} style={[styles.hourLabel, { top: (hour - startHour) * hourHeight - 7 }]}>
              {hour === startHour ? '' : minutesLabel(hour * 60)}
            </AppText>
          ))}
        </View>
        {days.map((day) => {
          const from = startOfDay(day);
          const to = addDays(from, 1);
          const shown = new Date(from.getTime() + offset * 60_000);
          const placed = layoutWindow(events, shown, to, 15);
          const isToday = sameDay(day, now);
          const nowMinute = now.getHours() * 60 + now.getMinutes();

          return (
            <View
              key={day.toISOString()}
              style={[styles.column, { height }]}
              onLayout={(event: LayoutChangeEvent) => setColumnWidth(event.nativeEvent.layout.width)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Schedule something on ${day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`}
                onPress={guard((event: GestureResponderEvent) => pick(day, event))}
                style={StyleSheet.absoluteFill}
              >
                {slotsOn(slots, day.getDay())
                  .filter((slot) => slot.end > offset)
                  .map((slot) => (
                    <View
                      key={`${slot.start}-${slot.end}`}
                      style={[styles.watchTime, { top: Math.max(0, slot.start - offset) * perMinute, height: (slot.end - Math.max(slot.start, offset)) * perMinute }]}
                    />
                  ))}
                {hours.map((hour) => (
                  <View key={hour} style={[styles.hourLine, { top: (hour - startHour) * hourHeight }]} />
                ))}
              </Pressable>
              {placed.map(({ event, top, height: minutes, column, columns }) => (
                <View
                  key={event.id}
                  style={[
                    styles.slotted,
                    { top: top * perMinute, left: `${(column / columns) * 100}%`, width: `${100 / columns}%` },
                    drag?.event.id === event.id && styles.lifted,
                  ]}
                >
                  <DraggableEvent {...handlersFor(event)}>
                    <EventBlock event={event} height={minutes * perMinute} onPress={guard(onPressEvent)} />
                  </DraggableEvent>
                </View>
              ))}
              {drag && sameDay(drag.target.startsAt, day) ? (
                <DropGhost
                  title={drag.event.item.title}
                  target={drag.target}
                  style={[
                    styles.ghost,
                    {
                      top: (drag.target.startsAt.getHours() * 60 + drag.target.startsAt.getMinutes() - offset) * perMinute,
                      height: Math.max(18, ((drag.target.endsAt.getTime() - drag.target.startsAt.getTime()) / 60_000) * perMinute - 2),
                    },
                  ]}
                />
              ) : null}
              {isToday && nowMinute >= offset ? <View pointerEvents="none" style={[styles.now, { top: (nowMinute - offset) * perMinute }]} /> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
};

/**
 * The first hour worth showing. A day shows from 8 AM, or earlier when a watch time or a watch
 * starts earlier. A week starts at its first watch time or watch, so evenings fit on a phone.
 */
export const firstHour = (days: Date[], events: WatchEvent[], slots: WeeklySlot[]): number => {
  const weekdays = new Set(days.map((day) => day.getDay()));
  const slotStarts = slots.filter((slot) => weekdays.has(slot.day)).map((slot) => Math.floor(slot.start / 60));
  const eventStarts = events
    .filter((event) => days.some((day) => sameDay(day, new Date(event.startsAt))))
    .map((event) => new Date(event.startsAt).getHours());
  const starts = [...slotStarts, ...eventStarts];

  if (days.length > 1) {
    return starts.length > 0 ? Math.max(0, Math.min(...starts)) : 8;
  }

  return Math.max(0, Math.min(8, ...starts));
};

const styles = StyleSheet.create({
  grid: { gap: SPACING.xs },
  headRow: { flexDirection: 'row' },
  head: { flex: 1, alignItems: 'center', gap: 2 },
  dayNumber: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  today: { backgroundColor: COLORS.action.negative },
  bold: { fontWeight: '700' },
  body: { flexDirection: 'row' },
  hourLabel: { position: 'absolute', right: SPACING.xs, fontSize: 10, lineHeight: 14 },
  column: {
    flex: 1,
    minWidth: 0,
    position: 'relative',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: COLORS.border.subtle,
  },
  watchTime: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(255, 194, 26, 0.08)' },
  hourLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border.subtle },
  slotted: { position: 'absolute', paddingHorizontal: 1 },
  lifted: { opacity: 0.35 },
  ghost: { position: 'absolute', left: 1, right: 1, zIndex: 5 },
  now: { position: 'absolute', left: -3, right: 0, height: 2, borderRadius: 1, backgroundColor: COLORS.action.activeAlt },
});

