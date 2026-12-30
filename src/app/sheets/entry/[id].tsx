import { router, useLocalSearchParams } from 'expo-router';
import { useFormikContext } from 'formik';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { Form, FormField, FormStatus, RatingInput, SegmentedInput, SubmitButton, SwitchInput, TextInputField } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { AddToPlaylistButton } from '@/components/media/add-to-playlist-button';
import { statusLabel, watchedActionLabel } from '@/components/media/kind-meta';
import { ItemReviews } from '@/components/media/item-reviews';
import { MediaLinksSection } from '@/components/media/media-links';
import { TitleHead } from '@/components/media/title-head';
import { TitlePeopleLinks } from '@/components/media/title-people-links';
import { FormSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { useLibraryEntry, useSetWatchStatus, useUpdateEntry } from '@/hooks/api/use-library';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { EntryStatus, LibraryEntry } from '@/types';
import { ENTRY_SCHEMA, STATUS_OPTIONS } from '@/features/library/schemas';
import { toggledWatchStatus } from '@/features/library/watched';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type EditValues = { itemIds: string[]; status: EntryStatus; rating: number; note: string; isPublic: boolean };

/**
 * The status segments, or a note that it is unwatched, and the button that takes back or gives back the
 * watched mark. The button saves straight away; the rest of the form still waits for Save.
 */
const WatchStatusFields = ({ entry }: { entry: LibraryEntry }): ReactElement => {
  const { values, setFieldValue } = useFormikContext<EditValues>();
  const setWatchStatus = useSetWatchStatus();
  const isUnwatched = values.status === 'unwatched';

  const onToggle = async (): Promise<void> => {
    const previous = values.status;
    const status = toggledWatchStatus(previous);
    const putBack = (): void => void setFieldValue('status', previous, false);

    await setFieldValue('status', status, false);

    // Saves on its own, with the Undo pop-up; Undo or a refusal puts the form's status back too.
    setWatchStatus.mutate({ id: entry.id, status }, { onUndone: putBack, onError: putBack });
  };

  return (
    <View style={styles.watch}>
      {isUnwatched ? (
        <AppText variant="body" color={COLORS.text.secondary}>
          {`${statusLabel('unwatched', entry.item.kind)}. It stays in your library with your rating and note.`}
        </AppText>
      ) : (
        <FormField name="status" label="Status" input={<SegmentedInput options={STATUS_OPTIONS} />} />
      )}
      <Button
        label={watchedActionLabel(values.status, entry.item.kind)}
        tone="light"
        size="md"
        loading={setWatchStatus.isPending}
        onPress={() => void onToggle()}
      />
    </View>
  );
};

const EntrySheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const entry = useLibraryEntry(id);
  const update = useUpdateEntry();
  const { remove, removingId } = useRemoveFromLibrary();

  if (entry.isLoading) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.entry}>
        <SkeletonGroup label="Loading this title" style={styles.content}>
          <View style={styles.loadingHead}>
            <Skeleton width={72} height={72 * SIZES.poster.ratio} radius={SIZES.radius.md} />
            <View style={styles.loadingText}>
              <Skeleton width="80%" height={18} />
              <Skeleton width="50%" height={12} />
            </View>
          </View>
          <FormSkeleton fields={2} />
        </SkeletonGroup>
      </SheetContainer>
    );
  }

  if (entry.isError || !entry.data) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.entry} title="Couldn’t open this">
        <ErrorState message={entry.error?.message ?? 'Try again.'} onRetry={() => void entry.refetch()} />
      </SheetContainer>
    );
  }

  const data = entry.data.data;

  return (
    <Form<EditValues>
      initialValues={{ itemIds: [data.item.id], status: data.status, rating: data.rating, note: data.note, isPublic: data.isPublic }}
      validationSchema={ENTRY_SCHEMA}
      onSubmit={(values) => {
        // The library shows the edit at once; the Undo pop-up confirms it, or says if the server refused.
        update.mutate({ id: data.id, status: values.status, rating: values.rating, note: values.note.trim(), isPublic: values.isPublic });
        router.back();
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.entry}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <TitleHead item={data.item} />
          <TitlePeopleLinks item={data.item} />
          <MediaLinksSection item={data.item} />
          <AddToPlaylistButton item={data.item} />
          <WatchStatusFields entry={data} />
          <FormField name="rating" label="Your rating" input={<RatingInput />} />
          <FormField name="note" label="Note" input={<TextInputField multiline maxLength={280} />} />
          <FormField name="isPublic" label="Show on profile" input={<SwitchInput description="Friends who visit your profile can see this one." />} />
          <ItemReviews item={data.item} inEntrySheet />
          <FormStatus />
          <SubmitButton label="Save" />
          <Button
            label="Remove from library"
            tone="negative"
            loading={removingId === data.id}
            onPress={() => void remove(data, { closeCurrent: true })}
          />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  loadingHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  loadingText: { flex: 1, gap: SPACING.sm },
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
  watch: { gap: SPACING.sm },
});

export default withSignedInUser(EntrySheet);
