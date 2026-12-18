import { router, useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { applyApiError, Form, FormField, FormStatus, PosterPickerInput, RatingInput, SegmentedInput, SubmitButton, SwitchInput, TextInputField } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { CatalogSearch } from '@/components/media/catalog-search';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useSheets } from '@/context/sheet-context';
import { useAddEntry } from '@/hooks/api/use-library';
import { useCatalogSearch } from '@/hooks/use-catalog-search';
import { useSheetWidth } from '@/hooks/use-sheet-width';
import { SPACING } from '@/theme';
import type { ApiError, EntryStatus } from '@/types';
import { ENTRY_SCHEMA, STATUS_OPTIONS } from '@/features/library/schemas';

type EntryValues = { itemIds: string[]; status: EntryStatus; rating: number; note: string; isPublic: boolean };

const AddEntrySheet = (): ReactElement => {
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const { notify } = useSheets();
  const width = useSheetWidth();
  const { catalog, ...search } = useCatalogSearch();
  const add = useAddEntry();
  const items = useMemo(() => catalog.data?.data ?? [], [catalog.data]);

  return (
    <Form<EntryValues>
      initialValues={{ itemIds: typeof itemId === 'string' && itemId ? [itemId] : [], status: 'finished', rating: 0, note: '', isPublic: true }}
      validationSchema={ENTRY_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          const entry = await add.mutateAsync({
            itemId: values.itemIds[0],
            status: values.status,
            rating: values.rating,
            note: values.note.trim(),
            isPublic: values.isPublic,
          });

          router.back();
          notify({ title: `Added ${entry.item.title}`, body: values.isPublic ? 'It’s on your public profile too.' : 'Only you can see it.', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.addEntry} title="Add to your library" subtitle="Pick a title, then say how it went.">
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <CatalogSearch
            {...search}
            source={catalog.data?.meta?.source}
            attribution={catalog.data?.meta?.attribution}
          />
          {catalog.isLoading ? <LoadingState label="Searching" /> : null}
          {catalog.isError ? <ErrorState message={catalog.error.message} onRetry={() => void catalog.refetch()} /> : null}
          {catalog.isSuccess && items.length === 0 ? (
            <EmptyState illustration={<EmptyShelfIllustration size={140} />} title="Nothing matches" body="Try other words, or loosen a filter." />
          ) : null}
          {catalog.isSuccess ? <FormField name="itemIds" label="Title" input={<PosterPickerInput single items={items} width={width} columns={width > 480 ? 5 : 4} />} /> : null}
          <FormField name="status" label="Status" input={<SegmentedInput options={STATUS_OPTIONS} />} />
          <FormField name="rating" label="Your rating" input={<RatingInput />} />
          <FormField name="note" label="Note" hint="Optional. Shows on your profile if the title is public." input={<TextInputField multiline maxLength={280} placeholder="Cried at the ending." />} />
          <FormField name="isPublic" label="Show on profile" input={<SwitchInput description="Friends who visit your profile can see this one." />} />
          <FormStatus />
          <SubmitButton label="Add to library" />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default AddEntrySheet;
