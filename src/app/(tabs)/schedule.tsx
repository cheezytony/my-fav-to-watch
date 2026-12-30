import { router } from 'expo-router';
import { Clock, Plus } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Stagger } from '@/components/motion/stagger';
import { CalendarControls } from '@/components/schedule/calendar-controls';
import { HourView } from '@/components/schedule/hour-view';
import { MonthView } from '@/components/schedule/month-view';
import { PromptCard } from '@/components/schedule/prompt-card';
import { PushCard } from '@/components/schedule/push-card';
import { SeriesCard } from '@/components/schedule/series-card';
import { firstHour, TimeGrid } from '@/components/schedule/time-grid';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { addDays, type CalendarView, rangeFor, shift, startOfWeek } from '@/features/schedule/calendar';
import type { DropTarget } from '@/features/schedule/drag';
import { slotsOn, weeklyHours } from '@/features/schedule/slots';
import { useDragWatch, useScheduleSettings, useSchedulePrompts, useSeriesPlans, useWatchEvents } from '@/hooks/api/use-schedule';
import { useScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, SPACING } from '@/theme';
import type { WatchEvent, WeeklySlot } from '@/types';

const REFRESH_KEYS = [QUERY_KEYS.schedule.all, QUERY_KEYS.notifications];

/** Opening the hour view on a day picked at midnight lands on that day's first watch time instead. */
const hourFor = (anchor: Date, slots: WeeklySlot[]): Date => {
  if (anchor.getHours() !== 0 || anchor.getMinutes() !== 0) {
    return anchor;
  }

  const first = slotsOn(slots, anchor.getDay())[0];
  const minute = first?.start ?? 20 * 60;

  return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), Math.floor(minute / 60));
};

const openEvent = (event: WatchEvent): void => router.push({ pathname: '/schedule/event/[id]', params: { id: event.id } });

const scheduleAt = (time: Date): void => router.push({ pathname: '/sheets/schedule-watch', params: { startsAt: time.toISOString() } });

/**
 * The watch calendar: answers waiting at the top, then month, week, day or hour, the shows filling
 * watch times, and reminders for this device.
 */
const ScheduleTab = (): ReactElement => {
  const { wide } = useScreenLayout();
  const [view, setView] = useState<CalendarView>('week');
  const [anchor, setAnchor] = useState(() => new Date());
  const { from, to } = rangeFor(view, anchor);
  const events = useWatchEvents(from, to);
  const settings = useScheduleSettings();
  const prompts = useSchedulePrompts();
  const series = useSeriesPlans();
  const dragWatch = useDragWatch();
  const slots = settings.data?.data.slots ?? [];
  const rows = events.data?.data ?? [];
  const asks = prompts.data?.data ?? [];
  const plans = series.data?.data ?? [];
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(anchor), index));
  const gridDays = view === 'week' ? weekDays : [anchor];

  const onMoveEvent = (event: WatchEvent, target: DropTarget): void =>
    dragWatch.mutate({ event, startsAt: target.startsAt, endsAt: target.endsAt });

  const onView = (next: CalendarView): void => {
    setView(next);

    if (next === 'hour') {
      setAnchor(hourFor(anchor, slots));
    }
  };

  return (
    <Screen
      mesh="lilac"
      withTabBar
      refresh={REFRESH_KEYS}
      header={
        <ScreenHeader
          large
          title="Schedule"
          subtitle={
            settings.data ? `Your watch times: ${weeklyHours(slots)} hours a week. Series fill them.` : 'Plan what you watch, and when.'
          }
          right={
            <>
              <IconButton label="Watch times" icon={<Clock size={20} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/watch-times')} />
              <IconButton
                label="Schedule a watch"
                tone="dark"
                icon={<Plus size={22} color={COLORS.text.inverse} />}
                onPress={() => router.push('/sheets/schedule-watch')}
              />
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        {asks.length > 0 ? (
          <View style={styles.stack}>
            <SectionTitle title={asks.length === 1 ? 'Did you watch this?' : 'Did you watch these?'} />
            {asks.map((event) => (
              <PromptCard key={event.id} event={event} />
            ))}
          </View>
        ) : null}
        <CalendarControls
          view={view}
          anchor={anchor}
          onView={onView}
          onStep={(step) => setAnchor(shift(view, anchor, step))}
          onToday={() => setAnchor(new Date())}
        />
        {events.isLoading ? <LoadingState label="Loading your schedule" /> : null}
        {events.isError && !events.data ? <ErrorState message={events.error.message} onRetry={() => void events.refetch()} /> : null}
        {events.data ? (
          <>
            {view === 'month' ? (
              <MonthView
                anchor={anchor}
                events={rows}
                onPickDay={(day) => {
                  setAnchor(day);
                  setView('day');
                }}
                onMoveEvent={onMoveEvent}
              />
            ) : null}
            {view === 'week' || view === 'day' ? (
              <TimeGrid
                days={gridDays}
                events={rows}
                slots={slots}
                startHour={firstHour(gridDays, rows, slots)}
                hourHeight={view === 'day' || wide ? 56 : 44}
                onPressEvent={openEvent}
                onPickTime={scheduleAt}
                onMoveEvent={onMoveEvent}
              />
            ) : null}
            {view === 'hour' ? (
              <HourView anchor={anchor} events={rows} slots={slots} onPressEvent={openEvent} onPickTime={scheduleAt} onMoveEvent={onMoveEvent} />
            ) : null}
            {rows.length === 0 && view !== 'hour' ? (
              <AppText variant="caption" color={COLORS.text.muted} align="center">
                {view === 'month' ? 'Nothing planned this month.' : 'Nothing planned here yet. Tap a time to schedule something.'}
              </AppText>
            ) : null}
            <AppText variant="caption" color={COLORS.text.muted} align="center">
              {rows.length > 0 ? 'Shaded hours are your watch times. Drag a watch to move it; on a touch screen, hold it first.' : 'Shaded hours are your watch times.'}
            </AppText>
          </>
        ) : null}

        <SectionTitle title="Series" />
        {series.isError ? <ErrorState message={series.error.message} onRetry={() => void series.refetch()} /> : null}
        {series.isSuccess && plans.length === 0 ? (
          <View style={styles.empty}>
            <AppText variant="body" color={COLORS.text.secondary}>
              Pick a show and choose “Fill my watch times”. Its episodes go into your free watch times in order, and move when your plans change.
            </AppText>
            <Button label="Schedule a show" tone="light" size="md" onPress={() => router.push('/sheets/schedule-watch')} />
          </View>
        ) : null}
        {plans.map((plan) => (
          <SeriesCard key={plan.id} plan={plan} />
        ))}

        <PushCard />
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  empty: { gap: SPACING.sm, alignItems: 'flex-start' },
});

export default ScheduleTab;
