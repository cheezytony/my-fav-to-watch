import { router } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Poster } from '@/components/media/poster';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useSheets } from '@/context/sheet-context';
import { whenLabel } from '@/features/schedule/labels';
import { useStopSeries, useUpdateSeries } from '@/hooks/api/use-schedule';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { SeriesPlan } from '@/types';

const statusLine = (plan: SeriesPlan): string => {
  if (plan.status === 'paused') {
    return 'Paused. No new episodes go on your calendar.';
  }

  if (plan.status === 'done') {
    return 'All caught up.';
  }

  if (!plan.next) {
    return 'Waiting for free watch time or a new episode.';
  }

  return `Next: S${plan.next.season} E${plan.next.episode}, ${whenLabel(plan.next.startsAt)}`;
};

/** A show filling watch times: what's next, how many a day, pause or stop. */
export const SeriesCard = ({ plan }: { plan: SeriesPlan }): ReactElement => {
  const update = useUpdateSeries();
  const stop = useStopSeries();
  const { confirm } = useSheets();
  const busy = update.isPending || stop.isPending;

  const onStop = async (): Promise<void> => {
    const yes = await confirm({
      title: `Stop scheduling ${plan.item.title}?`,
      message: 'Episodes the series filled in come off your calendar. Past ones and ones you placed yourself stay.',
      confirmLabel: 'Stop series',
      tone: 'danger',
    });

    if (yes) {
      stop.mutate(plan);
    }
  };

  return (
    <View style={styles.card}>
      <PressableScale
        pressScale={MOTION.press.scale.card}
        accessibilityRole="button"
        accessibilityLabel={`${plan.item.title}. ${statusLine(plan)}`}
        disabled={!plan.next}
        onPress={() => plan.next && router.push({ pathname: '/schedule/event/[id]', params: { id: plan.next.eventId } })}
        style={styles.row}
      >
        <Poster item={plan.item} width={48} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {plan.item.title}
          </AppText>
          <AppText variant="caption" color={COLORS.text.secondary}>
            {statusLine(plan)}
          </AppText>
          {plan.upcomingCount > 0 ? (
            <AppText variant="caption" color={COLORS.text.muted}>
              {`${plan.upcomingCount} ${plan.upcomingCount === 1 ? 'episode' : 'episodes'} planned in the next four weeks`}
            </AppText>
          ) : null}
        </View>
      </PressableScale>
      <View style={styles.controls}>
        <View style={styles.stepper} accessibilityLabel="Episodes a day">
          <IconButton
            label="One fewer episode a day"
            icon={<Minus size={16} color={COLORS.text.primary} />}
            onPress={() => plan.episodesPerDay > 1 && !busy && update.mutate({ id: plan.id, episodesPerDay: plan.episodesPerDay - 1 })}
          />
          <AppText variant="label" align="center" style={styles.count}>
            {`${plan.episodesPerDay} a day`}
          </AppText>
          <IconButton
            label="One more episode a day"
            icon={<Plus size={16} color={COLORS.text.primary} />}
            onPress={() => plan.episodesPerDay < 12 && !busy && update.mutate({ id: plan.id, episodesPerDay: plan.episodesPerDay + 1 })}
          />
        </View>
        {plan.status !== 'done' ? (
          <Button
            label={plan.status === 'paused' ? 'Resume' : 'Pause'}
            tone="light"
            size="md"
            disabled={busy}
            loading={update.isPending && update.variables?.status !== undefined}
            onPress={() => update.mutate({ id: plan.id, status: plan.status === 'paused' ? 'active' : 'paused' })}
          />
        ) : null}
        <Button label="Stop" tone="ghost" size="md" disabled={busy} loading={stop.isPending} onPress={() => void onStop()} />
      </View>
      {update.isError || stop.isError ? (
        <AppText variant="caption" color={COLORS.text.accent}>
          {(update.error ?? stop.error)?.message}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { gap: SPACING.sm, padding: SPACING.md, borderRadius: SIZES.radius.lg, backgroundColor: COLORS.bg.surfaceSoft },
  row: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  count: { minWidth: 56 },
});
