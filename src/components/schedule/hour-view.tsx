import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { eventsIn, layoutWindow, rangeFor } from '@/features/schedule/calendar';
import { eventSubtitle, statusLabel, timeRange } from '@/features/schedule/labels';
import { slotsOn } from '@/features/schedule/slots';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { WatchEvent, WeeklySlot } from '@/types';
import { EventBlock } from './event-block';

/** Five-minute rows. */
const ROW = 26;
const STEP = 5;
const GUTTER = 68;

type HourViewProps = {
  anchor: Date;
  events: WatchEvent[];
  slots: WeeklySlot[];
  onPressEvent: (event: WatchEvent) => void;
  onPickTime: (time: Date) => void;
};

/** One hour in five-minute steps, then what plays in it with exact times. */
export const HourView = ({ anchor, events, slots, onPressEvent, onPickTime }: HourViewProps): ReactElement => {
  const { from, to } = rangeFor('hour', anchor);
  const perMinute = ROW / STEP;
  const placed = layoutWindow(events, from, to, STEP);
  const playing = eventsIn(events, from, to);
  const hourStart = from.getHours() * 60;
  const watchTimes = slotsOn(slots, from.getDay()).filter((slot) => slot.start < hourStart + 60 && slot.end > hourStart);
  const rows = Array.from({ length: 60 / STEP }, (_, index) => index * STEP);

  return (
    <View style={styles.stack}>
      <View style={styles.body}>
        <View style={{ width: GUTTER }}>
          {rows.map((minute) => (
            <AppText key={minute} variant="caption" color={COLORS.text.muted} style={[styles.tick, { height: ROW }]}>
              {new Date(from.getTime() + minute * 60_000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </AppText>
          ))}
        </View>
        <View style={[styles.column, { height: rows.length * ROW }]}>
          {watchTimes.map((slot) => {
            const top = Math.max(0, slot.start - hourStart);
            const bottom = Math.min(60, slot.end - hourStart);

            return <View key={`${slot.start}`} style={[styles.watchTime, { top: top * perMinute, height: (bottom - top) * perMinute }]} />;
          })}
          {rows.map((minute) => (
            <PressableScale
              key={minute}
              accessibilityRole="button"
              accessibilityLabel={`Schedule something at ${new Date(from.getTime() + minute * 60_000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`}
              onPress={() => onPickTime(new Date(from.getTime() + minute * 60_000))}
              style={[styles.row, { height: ROW }, minute % 15 === 0 && styles.quarter]}
            />
          ))}
          {placed.map(({ event, top, height, column, columns }) => (
            <View key={event.id} style={[styles.slotted, { top: top * perMinute, left: `${(column / columns) * 100}%`, width: `${100 / columns}%` }]}>
              <EventBlock event={event} height={height * perMinute} onPress={onPressEvent} />
            </View>
          ))}
        </View>
      </View>
      {playing.length > 0 ? (
        <View style={styles.list}>
          <SectionTitle title="This hour" />
          {playing.map((event) => (
            <PressableScale
              key={event.id}
              pressScale={MOTION.press.scale.card}
              accessibilityRole="button"
              onPress={() => onPressEvent(event)}
              style={styles.card}
            >
              <AppText variant="bodyStrong" numberOfLines={1}>
                {event.item.title}
              </AppText>
              {eventSubtitle(event) ? (
                <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                  {eventSubtitle(event)}
                </AppText>
              ) : null}
              <AppText variant="caption" color={COLORS.text.muted}>
                {`${timeRange(event)} · ${statusLabel(event)}`}
              </AppText>
            </PressableScale>
          ))}
        </View>
      ) : (
        <AppText variant="body" color={COLORS.text.secondary} align="center">
          {watchTimes.length > 0 ? 'Nothing planned this hour. It’s inside your watch times.' : 'Nothing planned this hour.'}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.lg },
  body: { flexDirection: 'row' },
  tick: { fontSize: 11, lineHeight: 14, textAlign: 'right', paddingRight: SPACING.sm },
  column: { flex: 1, position: 'relative', borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: COLORS.border.subtle },
  row: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255, 236, 222, 0.05)' },
  quarter: { borderTopColor: COLORS.border.subtle },
  watchTime: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(255, 194, 26, 0.08)' },
  slotted: { position: 'absolute', paddingHorizontal: 2 },
  list: { gap: SPACING.sm },
  card: { padding: SPACING.md, gap: 2, borderRadius: SIZES.radius.md, backgroundColor: COLORS.bg.surfaceSoft },
});
