import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, Check, Sparkles, Trash2, X } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { rememberItems } from '@/api/item-memory';
import { QUERY_KEYS } from '@/api/query-keys';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Poster } from '@/components/media/poster';
import { Stagger } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { eventSubtitle, placementLabel, statusLabel, timeRange } from '@/features/schedule/labels';
import { useAnswerWatch, useRemoveWatch, useRescheduleWatch, useWatchEvent } from '@/hooks/api/use-schedule';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { WatchEvent } from '@/types';

const EventActions = ({ event }: { event: WatchEvent }): ReactElement => {
  const answer = useAnswerWatch();
  const reschedule = useRescheduleWatch();
  const remove = useRemoveWatch();
  const busy = answer.isPending || reschedule.isPending || remove.isPending;
  const started = Date.parse(event.startsAt) <= Date.now();
  const autoEpisode = Boolean(event.planId) && !event.pinned;
  const failed = answer.error ?? reschedule.error ?? remove.error;

  return (
    <View style={styles.actions}>
      {event.status === 'planned' ? (
        <Button
          label={started ? 'I watched it' : 'Mark watched'}
          tone="positive"
          icon={<Check size={18} color={COLORS.text.onColor} />}
          loading={answer.isPending && answer.variables?.status === 'watched'}
          disabled={busy}
          onPress={() => answer.mutate({ event, status: 'watched' })}
        />
      ) : null}
      {event.status === 'missed' ? (
        <Button
          label="I watched it after all"
          tone="positive"
          icon={<Check size={18} color={COLORS.text.onColor} />}
          disabled={busy}
          onPress={() => answer.mutate({ event, status: 'watched' })}
        />
      ) : null}
      {event.status !== 'watched' ? (
        <>
          <Button
            label="Next free watch time"
            tone="light"
            icon={<Sparkles size={18} color={COLORS.text.primary} />}
            loading={reschedule.isPending}
            disabled={busy}
            onPress={() => reschedule.mutate({ id: event.id })}
          />
          <Button
            label="Pick another time"
            tone="light"
            icon={<CalendarClock size={18} color={COLORS.text.primary} />}
            disabled={busy}
            onPress={() => router.push({ pathname: '/sheets/schedule-watch', params: { eventId: event.id } })}
          />
        </>
      ) : null}
      {event.status === 'planned' && started ? (
        <Button
          label="I missed it"
          tone="ghost"
          icon={<X size={18} color={COLORS.text.primary} />}
          loading={answer.isPending && answer.variables?.status === 'missed'}
          disabled={busy}
          onPress={() => answer.mutate({ event, status: 'missed' })}
        />
      ) : null}
      {event.status === 'watched' ? (
        <Button label="Not watched after all" tone="ghost" disabled={busy} onPress={() => answer.mutate({ event, status: 'planned' })} />
      ) : null}
      {!autoEpisode ? (
        <Button
          label="Take off schedule"
          tone="ghost"
          icon={<Trash2 size={18} color={COLORS.text.primary} />}
          disabled={busy}
          onPress={() => {
            remove.mutate(event);
            router.back();
          }}
        />
      ) : (
        <AppText variant="caption" color={COLORS.text.muted}>
          To skip episodes, pause or stop the series on the Schedule tab.
        </AppText>
      )}
      {failed ? (
        <AppText variant="caption" color={COLORS.text.accent} accessibilityLiveRegion="polite">
          {failed.message}
        </AppText>
      ) : null}
    </View>
  );
};

/** One watch: when, how it stands, and what to do with it. Asks open here from notifications. */
const WatchEventScreen = (): ReactElement => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useWatchEvent(typeof id === 'string' ? id : '');

  if (!event.data) {
    return (
      <Screen header={<ScreenHeader back />}>
        {event.isError ? <ErrorState message={event.error.message} onRetry={() => void event.refetch()} /> : <LoadingState label="Loading this watch" />}
      </Screen>
    );
  }

  const watch = event.data.data;
  const subtitle = eventSubtitle(watch);
  const start = new Date(watch.startsAt);

  return (
    <Screen mesh="sunrise" header={<ScreenHeader back />} refresh={[QUERY_KEYS.schedule.all]}>
      <Stagger style={styles.stack}>
        <View style={styles.head}>
          <Poster item={watch.item} width={96} />
          <View style={styles.flex}>
            {watch.needsAnswer ? (
              <AppText variant="label" color={COLORS.action.highlight}>
                Did you watch it?
              </AppText>
            ) : null}
            <AppText variant="heading" accessibilityRole="header">
              {watch.item.title}
            </AppText>
            {subtitle ? (
              <AppText variant="body" color={COLORS.text.secondary}>
                {subtitle}
              </AppText>
            ) : null}
            <AppText variant="body" color={COLORS.text.secondary}>
              {start.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
            </AppText>
            <AppText variant="body" color={COLORS.text.secondary}>
              {timeRange(watch)}
            </AppText>
          </View>
        </View>
        <View style={styles.facts}>
          <AppText variant="bodyStrong">{statusLabel(watch)}</AppText>
          <AppText variant="caption" color={COLORS.text.muted}>
            {placementLabel(watch)}
          </AppText>
        </View>
        <EventActions event={watch} />
        <Button
          label="Open title page"
          tone="ghost"
          onPress={() => {
            rememberItems([watch.item]);
            router.push({ pathname: '/title/[id]', params: { id: watch.item.id } });
          }}
        />
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.lg },
  head: { flexDirection: 'row', gap: SPACING.lg, alignItems: 'center' },
  flex: { flex: 1, gap: SPACING.xxs },
  facts: { gap: 2, padding: SPACING.md, borderRadius: SIZES.radius.md, backgroundColor: COLORS.bg.surfaceSoft },
  actions: { gap: SPACING.sm },
});

export default withSignedInUser(WatchEventScreen);
