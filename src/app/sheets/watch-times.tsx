import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { applyApiError, Form, FormField, FormStatus, SubmitButton } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { CountInput } from '@/components/schedule/schedule-inputs';
import { SlotsInput } from '@/components/schedule/slots-input';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { useSheets } from '@/context/sheet-context';
import { tidySlots, weeklyHours } from '@/features/schedule/slots';
import { deviceTimeZone } from '@/features/schedule/time-zone';
import { useSaveScheduleSettings, useScheduleSettings } from '@/hooks/api/use-schedule';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { SPACING } from '@/theme';
import type { ApiError, WeeklySlot } from '@/types';

type WatchTimesValues = { slots: WeeklySlot[]; episodesPerDay: number };

/** The weekly times series fill, and how many episodes a new series takes in a day. */
const WatchTimesSheet = (): ReactElement => {
  const settings = useScheduleSettings();
  const save = useSaveScheduleSettings();
  const { notify } = useSheets();

  if (!settings.data) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.watchTimes} title="Watch times">
        {settings.isError ? <ErrorState message={settings.error.message} onRetry={() => void settings.refetch()} /> : <LoadingState />}
      </SheetContainer>
    );
  }

  const current = settings.data.data;

  return (
    <Form<WatchTimesValues>
      initialValues={{ slots: current.slots, episodesPerDay: current.episodesPerDay }}
      onSubmit={async (values, helpers) => {
        try {
          const slots = tidySlots(values.slots);

          await save.mutateAsync({ slots, episodesPerDay: values.episodesPerDay });
          notify(
            { title: 'Watch times saved', body: `${weeklyHours(slots)} hours a week. Series moved to fit.`, tone: 'success' },
            { closeCurrent: true },
          );
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer
        snapPoints={SHEET_SNAPS.watchTimes}
        title="Watch times"
        subtitle={`When you usually watch. Series fill these times around anything you place yourself. Times are in ${deviceTimeZone().replace(/_/g, ' ')}.`}
      >
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.stack}>
          <FormField name="slots" label="Each week" input={<SlotsInput />} />
          <FormField
            name="episodesPerDay"
            label="Episodes a day for new series"
            hint="Each series can change its own number later."
            input={<CountInput min={1} max={12} noun={(count) => `${count} ${count === 1 ? 'episode' : 'episodes'}`} />}
          />
          <FormStatus />
          <SubmitButton label="Save watch times" />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  stack: { gap: SPACING.md, paddingBottom: SPACING.md },
});

export default withSignedInUser(WatchTimesSheet);
