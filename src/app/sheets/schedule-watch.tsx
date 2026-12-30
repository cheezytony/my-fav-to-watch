import { router, useLocalSearchParams } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useFormikContext } from 'formik';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { rememberItems } from '@/api/item-memory';
import { applyApiError, Form, FormField, FormStatus, SegmentedInput, SubmitButton } from '@/components/form';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { Poster } from '@/components/media/poster';
import { CountInput, EpisodeInput, parseEpisode, WhenInput } from '@/components/schedule/schedule-inputs';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useSheets } from '@/context/sheet-context';
import { defaultQuery } from '@/features/lists/list-query';
import { eventSubtitle, timeRange, whenLabel } from '@/features/schedule/labels';
import { suggestedStart } from '@/features/schedule/start-time';
import { useLibrary } from '@/hooks/api/use-library';
import {
  useRescheduleWatch,
  useScheduleSettings,
  useScheduleWatch,
  useStartSeries,
  useWatchEvent,
} from '@/hooks/api/use-schedule';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useKnownItem } from '@/hooks/use-known-item';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { ApiError, MediaItem, WatchEvent } from '@/types';

type ShowMode = 'series' | 'episode';

type NewWatchValues = { startsAt: string; mode: ShowMode; episode: string; episodesPerDay: number };

const SHOW_MODES: { value: ShowMode; label: string }[] = [
  { value: 'series', label: 'Fill my watch times' },
  { value: 'episode', label: 'One episode' },
];

/** Films and shows in the library, unwatched first, to pick what to schedule. */
const LIBRARY_QUERY = { ...defaultQuery('added'), filters: { kinds: ['movie' as const, 'show' as const] } };

const TitlePicker = ({ onPick }: { onPick: (item: MediaItem) => void }): ReactElement => {
  const [search, setSearch] = useState('');
  const settled = useDebouncedValue(search.trim());
  const library = useLibrary(LIBRARY_QUERY, settled);
  const entries = useMemo(
    () => [...(library.data?.data ?? [])].sort((a, b) => Number(a.status !== 'unwatched') - Number(b.status !== 'unwatched')),
    [library.data],
  );

  return (
    <View style={styles.stack}>
      <SearchField value={search} onChange={setSearch} placeholder="Search your films and shows" accessibilityLabel="Search your films and shows" />
      {library.isLoading ? <LoadingState label="Loading your library" /> : null}
      {library.isError ? <ErrorState message={library.error.message} onRetry={() => void library.refetch()} /> : null}
      {library.isSuccess && entries.length === 0 ? (
        <EmptyState
          illustration={<EmptyShelfIllustration size={150} />}
          title={settled ? 'Nothing matches' : 'No films or shows yet'}
          body="Find a title and add it to your library first, or open its page and tap Schedule."
          action={<Button label="Find a title" tone="positive" onPress={() => router.replace('/sheets/add-entry')} />}
        />
      ) : null}
      {entries.map((entry) => (
        <PressableScale
          key={entry.id}
          pressScale={MOTION.press.scale.card}
          accessibilityRole="button"
          accessibilityLabel={`Schedule ${entry.item.title}`}
          onPress={() => onPick(entry.item)}
          style={styles.pickRow}
        >
          <Poster item={entry.item} width={40} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {entry.item.title}
            </AppText>
            <AppText variant="caption" color={COLORS.text.muted}>
              {[entry.item.kind === 'show' ? 'Show' : 'Film', String(entry.item.year), entry.item.detail].filter(Boolean).join(' · ')}
            </AppText>
          </View>
        </PressableScale>
      ))}
    </View>
  );
};

/** The fields of a new watch, which change with the kind of title and the choice for a show. */
const NewWatchFields = ({ item }: { item: MediaItem }): ReactElement => {
  const { values } = useFormikContext<NewWatchValues>();
  const show = item.kind === 'show';
  const series = show && values.mode === 'series';

  return (
    <>
      {show ? <FormField name="mode" label="How" input={<SegmentedInput options={SHOW_MODES} />} /> : null}
      {show ? (
        <FormField name="episode" label={series ? 'Start from' : 'Episode'} input={<EpisodeInput itemId={item.id} />} />
      ) : null}
      {series ? (
        <>
          <FormField
            name="episodesPerDay"
            label="Episodes a day, at most"
            input={<CountInput min={1} max={12} noun={(count) => `${count} ${count === 1 ? 'episode' : 'episodes'}`} />}
          />
          <AppText variant="caption" color={COLORS.text.muted}>
            Episodes go into your free watch times in order and move when your times or other plans change.
          </AppText>
        </>
      ) : (
        <FormField
          name="startsAt"
          label="When"
          hint={show ? undefined : `Runs ${item.detail || 'about 2 hours'}. Placed by you, so series fit around it.`}
          input={<WhenInput />}
        />
      )}
      <FormStatus />
      <SubmitButton label={series ? 'Start series' : 'Schedule'} />
    </>
  );
};

/** Schedules a film, one episode, or a whole show that fills watch times. */
const NewWatch = ({ item, startsAt, onChangeTitle }: { item: MediaItem; startsAt: Date; onChangeTitle?: () => void }): ReactElement => {
  const { notify } = useSheets();
  const schedule = useScheduleWatch();
  const startSeries = useStartSeries();
  const show = item.kind === 'show';

  return (
    <Form<NewWatchValues>
      initialValues={{ startsAt: startsAt.toISOString(), mode: 'series', episode: '1x1', episodesPerDay: 2 }}
      onSubmit={async (values, helpers) => {
        const { season, episode } = parseEpisode(values.episode);

        try {
          if (show && values.mode === 'series') {
            const plan = await startSeries.mutateAsync({ itemId: item.id, season, episode, episodesPerDay: values.episodesPerDay });

            notify(
              {
                title: `${item.title} is on your schedule`,
                body: plan.next
                  ? `${plan.upcomingCount} ${plan.upcomingCount === 1 ? 'episode' : 'episodes'} planned. First up: ${whenLabel(plan.next.startsAt)}.`
                  : 'No free watch time fits an episode yet. Add watch times and it fills them.',
                tone: 'success',
              },
              { closeCurrent: true },
            );

            return;
          }

          const event = await schedule.mutateAsync({ itemId: item.id, startsAt: values.startsAt, ...(show ? { season, episode } : {}) });

          notify({ title: 'Scheduled', body: `${item.title}, ${whenLabel(event.startsAt)}.`, tone: 'success' }, { closeCurrent: true });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.scheduleWatch} title={`Schedule ${item.title}`}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.stack}>
          <View style={styles.pickRow}>
            <Poster item={item} width={48} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong" numberOfLines={2}>
                {item.title}
              </AppText>
              <AppText variant="caption" color={COLORS.text.muted}>
                {[show ? 'Show' : 'Film', String(item.year), item.detail].filter(Boolean).join(' · ')}
              </AppText>
            </View>
            {onChangeTitle ? <Button label="Change" tone="ghost" size="md" onPress={onChangeTitle} /> : null}
          </View>
          <NewWatchFields item={item} />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

/** Moves a watch: to the next free watch time it fits in, or to a picked time. */
const MoveWatch = ({ event }: { event: WatchEvent }): ReactElement => {
  const { notify } = useSheets();
  const reschedule = useRescheduleWatch();
  const settings = useScheduleSettings();
  const subtitle = eventSubtitle(event);
  const ended = event.needsAnswer || event.status !== 'planned' || Date.parse(event.startsAt) < Date.now();
  const nextFree = reschedule.isPending && !reschedule.variables?.startsAt;

  const moveToNextFree = async (): Promise<void> => {
    try {
      const moved = await reschedule.mutateAsync({ id: event.id });

      notify({ title: 'Moved', body: `${event.item.title}, ${whenLabel(moved.startsAt)}.`, tone: 'success' }, { closeCurrent: true });
    } catch {
      // The error shows under the buttons.
    }
  };

  return (
    <Form<{ startsAt: string }>
      initialValues={{ startsAt: (ended ? suggestedStart(settings.data?.data.slots ?? []) : new Date(event.startsAt)).toISOString() }}
      onSubmit={async (values, helpers) => {
        try {
          const moved = await reschedule.mutateAsync({ id: event.id, startsAt: values.startsAt });

          notify({ title: 'Moved', body: `${event.item.title}, ${whenLabel(moved.startsAt)}.`, tone: 'success' }, { closeCurrent: true });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.scheduleWatch} title={`Move ${event.item.title}`} subtitle={[subtitle, `Was ${whenLabel(event.startsAt)}`].filter(Boolean).join(' · ')}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.stack}>
          <Button
            label="Next free watch time"
            tone="positive"
            icon={<Sparkles size={18} color={COLORS.text.onColor} />}
            loading={nextFree}
            disabled={reschedule.isPending}
            onPress={() => void moveToNextFree()}
          />
          {reschedule.isError && !reschedule.variables?.startsAt ? (
            <AppText variant="caption" color={COLORS.text.accent} accessibilityLiveRegion="polite">
              {reschedule.error.message}
            </AppText>
          ) : null}
          <AppText variant="caption" color={COLORS.text.muted} align="center">
            or pick a time
          </AppText>
          <FormField name="startsAt" label="When" hint={`Keeps its length (${timeRange(event)}). Placed by you, so it stays there.`} input={<WhenInput />} />
          <FormStatus />
          <SubmitButton label="Move here" tone="light" />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const ScheduleWatchSheet = (): ReactElement => {
  const { itemId, eventId, startsAt } = useLocalSearchParams<{ itemId?: string; eventId?: string; startsAt?: string }>();
  const known = useKnownItem(itemId ?? '');
  const [picked, setPicked] = useState<MediaItem | undefined>(undefined);
  const settings = useScheduleSettings();
  const event = useWatchEvent(eventId ?? '');
  const item = picked ?? known;

  if (eventId) {
    if (event.isError) {
      return (
        <SheetContainer snapPoints={SHEET_SNAPS.scheduleWatch} title="Couldn’t open this">
          <ErrorState message={event.error.message} onRetry={() => void event.refetch()} />
        </SheetContainer>
      );
    }

    return event.data ? (
      <MoveWatch event={event.data.data} />
    ) : (
      <SheetContainer snapPoints={SHEET_SNAPS.scheduleWatch} title="Move">
        <LoadingState />
      </SheetContainer>
    );
  }

  if (!item) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.scheduleWatch} title="Schedule a watch" subtitle="Pick a film or show from your library.">
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.stack}>
          <TitlePicker
            onPick={(next) => {
              rememberItems([next]);
              setPicked(next);
            }}
          />
        </Transition.ScrollView>
      </SheetContainer>
    );
  }

  if (!settings.isSuccess) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.scheduleWatch} title={`Schedule ${item.title}`}>
        {settings.isError ? <ErrorState message={settings.error.message} onRetry={() => void settings.refetch()} /> : <LoadingState />}
      </SheetContainer>
    );
  }

  const start = startsAt && !Number.isNaN(Date.parse(startsAt)) ? new Date(startsAt) : suggestedStart(settings.data.data.slots);

  return <NewWatch item={item} startsAt={start} onChangeTitle={itemId ? undefined : () => setPicked(undefined)} />;
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  stack: { gap: SPACING.md, paddingBottom: SPACING.md },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.sm, borderRadius: SIZES.radius.md, backgroundColor: COLORS.bg.surfaceSoft },
  flex: { flex: 1, gap: 2 },
});

export default withSignedInUser(ScheduleWatchSheet);
