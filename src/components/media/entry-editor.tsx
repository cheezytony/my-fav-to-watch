import { useFormikContext } from 'formik';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Form, FormField, FormStatus, RatingInput, SegmentedInput, SwitchInput, TextInputField } from '@/components/form';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ENTRY_SCHEMA, STATUS_OPTIONS } from '@/features/library/schemas';
import { toggledWatchStatus } from '@/features/library/watched';
import { useSetWatchStatus, useUpdateEntry } from '@/hooks/api/use-library';
import { COLORS, SPACING } from '@/theme';
import type { EntryStatus, LibraryEntry } from '@/types';
import { AddToPlaylistButton } from './add-to-playlist-button';
import { ItemReviews } from './item-reviews';
import { statusLabel, watchedActionLabel } from './kind-meta';
import { MediaLinksSection } from './media-links';
import { TitleHead } from './title-head';
import { TitlePeopleLinks } from './title-people-links';

export type EntryEditValues = { itemIds: string[]; status: EntryStatus; rating: number; note: string; isPublic: boolean };

/**
 * The status segments, or a note that it is unwatched, and the button that takes back or gives back the
 * watched mark. The button saves straight away; the rest of the form still waits for Save.
 */
const WatchStatusFields = ({ entry }: { entry: LibraryEntry }): ReactElement => {
  const { values, setFieldValue } = useFormikContext<EntryEditValues>();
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

type EntryFormProps = {
  entry: LibraryEntry;
  /** Runs once Save has handed the edit to the library, which shows it at once. */
  onSaved: () => void;
  children: ReactNode;
};

/** The edit form around a library entry, whether it shows in a sheet or in the side panel beside the library. */
export const EntryForm = ({ entry, onSaved, children }: EntryFormProps): ReactElement => {
  const update = useUpdateEntry();

  return (
    <Form<EntryEditValues>
      initialValues={{ itemIds: [entry.item.id], status: entry.status, rating: entry.rating, note: entry.note, isPublic: entry.isPublic }}
      validationSchema={ENTRY_SCHEMA}
      onSubmit={(values) => {
        // The library shows the edit at once; the Undo pop-up confirms it, or says if the server refused.
        update.mutate({ id: entry.id, status: values.status, rating: values.rating, note: values.note.trim(), isPublic: values.isPublic });
        onSaved();
      }}
    >
      {children}
    </Form>
  );
};

/** The title, where to watch or listen, the status, rating, note and profile switch, and friends' reviews. */
export const EntryFields = ({ entry }: { entry: LibraryEntry }): ReactElement => (
  <>
    <TitleHead item={entry.item} />
    <TitlePeopleLinks item={entry.item} />
    <MediaLinksSection item={entry.item} />
    <AddToPlaylistButton item={entry.item} />
    <WatchStatusFields entry={entry} />
    <FormField name="rating" label="Your rating" input={<RatingInput />} />
    <FormField name="note" label="Note" input={<TextInputField multiline maxLength={280} />} />
    <FormField name="isPublic" label="Show on profile" input={<SwitchInput description="Friends who visit your profile can see this one." />} />
    <ItemReviews item={entry.item} inEntrySheet />
    <FormStatus />
  </>
);

const styles = StyleSheet.create({
  watch: { gap: SPACING.sm },
});
