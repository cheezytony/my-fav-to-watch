import { useLocalSearchParams } from 'expo-router';
import type { FormikProps } from 'formik';
import { type ReactElement, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import Transition from 'react-native-screen-transitions';
import { ChipSelectInput, Form, FormField, type FormStatusValue, FormStatus, RatingInput, SwitchInput, TextInputField } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { PickCountButton } from '@/components/form';
import { CatalogPickerField } from '@/components/media/catalog-picker-field';
import { CatalogSearch } from '@/components/media/catalog-search';
import { PickedItemLinks } from '@/components/media/picked-item-links';
import { recallItems } from '@/api/item-memory';
import { useAddEntries, useLibraryItemIds } from '@/hooks/api/use-library';
import { useCatalogSearch } from '@/hooks/use-catalog-search';
import { useSheetWidth } from '@/hooks/use-sheet-width';
import { COLORS, SPACING } from '@/theme';
import type { EntryStatus } from '@/types';
import { type AddProgress, addButtonLabel, addOutcomeMessages, addProgressLabel, MAX_PICKS } from '@/features/library/add-entries';
import { splitItemIds } from '@/features/catalog/picks';
import { ADD_ENTRIES_SCHEMA, ADD_STATUS_OPTIONS, DEFAULT_ADD_STATUS } from '@/features/library/schemas';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type EntryValues = { itemIds: string[]; status: EntryStatus; rating: number; note: string; isPublic: boolean };

/**
 * Adds one or more titles with the same status, rating, note and visibility. It can open with
 * titles already picked: one id, or several joined with commas, in `itemId`. Status starts at
 * "Not yet" and goes back to it after each save, so watched is always picked on purpose. The sheet stays open
 * after a save: the picks clear at once, what went in shows as added, and the person can keep going.
 * Undo puts the picks back; titles the server refuses are picked again so they can be retried.
 */
const AddEntrySheet = (): ReactElement => {
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const width = useSheetWidth();
  const { catalog, isIdle, ...search } = useCatalogSearch();
  const [progress, setProgress] = useState<AddProgress | null>(null);
  const add = useAddEntries({ onProgress: setProgress });
  const progressLabel = addProgressLabel(progress);
  const inLibrary = useLibraryItemIds();
  const [addedHere, setAddedHere] = useState<ReadonlySet<string>>(new Set());
  const locked = useMemo(() => new Set([...inLibrary, ...addedHere]), [inLibrary, addedHere]);
  const form = useRef<FormikProps<EntryValues>>(null);
  const unlock = (ids: readonly string[]): void => {
    const gone = new Set(ids);

    setAddedHere((current) => new Set([...current].filter((id) => !gone.has(id))));
  };
  const pickAgain = (ids: readonly string[]): void => {
    const current = form.current?.values.itemIds ?? [];

    void form.current?.setFieldValue('itemIds', [...current, ...ids.filter((id) => !current.includes(id))].slice(0, MAX_PICKS), false);
  };

  return (
    <Form<EntryValues>
      initialValues={{ itemIds: splitItemIds(itemId).slice(0, MAX_PICKS), status: DEFAULT_ADD_STATUS, rating: 0, note: '', isPublic: true }}
      validationSchema={ADD_ENTRIES_SCHEMA}
      innerRef={form}
      onSubmit={(values, helpers) => {
        const { itemIds } = values;

        // Shown as added at once, and the picks clear for the next ones; the Undo pop-up counts down first.
        setAddedHere((current) => new Set([...current, ...itemIds]));
        helpers.resetForm({ values: { ...values, itemIds: [], status: DEFAULT_ADD_STATUS, rating: 0, note: '' }, status: undefined });
        add.mutate(
          { itemIds, status: values.status, rating: values.rating, note: values.note.trim(), isPublic: values.isPublic },
          {
            onSuccess: (outcome) => {
              const failedIds = outcome.failed.map((failure) => failure.itemId);
              const status: FormStatusValue = addOutcomeMessages(outcome, (id) => recallItems([id])[0]?.title);

              unlock(failedIds);
              pickAgain(failedIds);
              form.current?.setStatus(status);
            },
            onError: (error) => {
              unlock(itemIds);
              pickAgain(itemIds);
              form.current?.setStatus({ error: error.message });
            },
            onUndone: () => {
              unlock(itemIds);
              pickAgain(itemIds);
            },
          },
        );
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.addEntry} title="Add to your library" subtitle={`Pick up to ${MAX_PICKS} titles. They go in as not watched yet unless you say otherwise.`}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <CatalogSearch
            {...search}
            source={catalog.data?.meta?.source}
            attribution={catalog.data?.meta?.attribution}
          />
          <CatalogPickerField
            name="itemIds"
            label="Titles"
            search={{ catalog, isIdle }}
            locked={locked}
            lockedLabel="In library"
            width={width}
            columns={width > 480 ? 5 : 4}
            max={MAX_PICKS}
          />
          <PickedItemLinks name="itemIds" />
          <FormField name="status" label="Watched or heard yet?" input={<ChipSelectInput options={ADD_STATUS_OPTIONS} />} />
          <FormField name="rating" label="Your rating" input={<RatingInput />} />
          <FormField name="note" label="Note" hint="Optional. Goes on every title you pick, and shows on your profile if the title is public." input={<TextInputField multiline maxLength={280} placeholder="Cried at the ending." />} />
          <FormField name="isPublic" label="Show on profile" input={<SwitchInput description="Friends who visit your profile can see this one." />} />
          <FormStatus />
          {progressLabel ? (
            <AppText variant="caption" color={COLORS.text.secondary} align="center" accessibilityLiveRegion="polite">
              {progressLabel}
            </AppText>
          ) : null}
          <PickCountButton name="itemIds" label={addButtonLabel} />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default withSignedInUser(AddEntrySheet);
