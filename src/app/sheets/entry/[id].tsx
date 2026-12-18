import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { applyApiError, Form, FormField, FormStatus, RatingInput, SegmentedInput, SubmitButton, SwitchInput, TextInputField } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { itemByline, KIND_META } from '@/components/media/kind-meta';
import { MediaLinksSection } from '@/components/media/media-links';
import { Poster } from '@/components/media/poster';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { useSheets } from '@/context/sheet-context';
import { useLibraryEntry, useRemoveEntry, useUpdateEntry } from '@/hooks/api/use-library';
import { COLORS, SPACING } from '@/theme';
import type { ApiError, EntryStatus } from '@/types';
import { ENTRY_SCHEMA, STATUS_OPTIONS } from '@/features/library/schemas';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type EditValues = { itemIds: string[]; status: EntryStatus; rating: number; note: string; isPublic: boolean };

const EntrySheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { confirm, notify } = useSheets();
  const entry = useLibraryEntry(id);
  const update = useUpdateEntry();
  const remove = useRemoveEntry();

  if (entry.isLoading) {
    return (
      <SheetContainer>
        <LoadingState />
      </SheetContainer>
    );
  }

  if (entry.isError || !entry.data) {
    return (
      <SheetContainer title="Couldn’t open this">
        <ErrorState message={entry.error?.message ?? 'Try again.'} onRetry={() => void entry.refetch()} />
      </SheetContainer>
    );
  }

  const data = entry.data.data;
  const meta = KIND_META[data.item.kind];

  const onRemove = async (): Promise<void> => {
    const yes = await confirm({
      title: `Remove ${data.item.title}?`,
      message: 'It leaves your library and your public profile. Your rating and note go too.',
      confirmLabel: 'Remove it',
      cancelLabel: 'Keep it',
      tone: 'danger',
    });

    if (!yes) {
      return;
    }

    await remove.mutateAsync(data.id);
    router.back();
    notify({ title: 'Removed from your library', tone: 'info' });
  };

  return (
    <Form<EditValues>
      initialValues={{ itemIds: [data.item.id], status: data.status, rating: data.rating, note: data.note, isPublic: data.isPublic }}
      validationSchema={ENTRY_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          await update.mutateAsync({ id: data.id, status: values.status, rating: values.rating, note: values.note.trim(), isPublic: values.isPublic });
          router.back();
          notify({ title: 'Saved', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer>
        <View style={styles.head}>
          <Poster item={data.item} width={72} />
          <View style={styles.flex}>
            <AppText variant="heading" accessibilityRole="header">
              {data.item.title}
            </AppText>
            <AppText variant="body" color={COLORS.text.secondary}>
              {itemByline(data.item)}
            </AppText>
            <AppText variant="caption" color={COLORS.text.muted}>
              {[meta.label, String(data.item.year), data.item.detail].filter(Boolean).join(' · ')}
            </AppText>
          </View>
        </View>
        <MediaLinksSection item={data.item} />
        <FormField name="status" label="Status" input={<SegmentedInput options={STATUS_OPTIONS} />} />
        <FormField name="rating" label="Your rating" input={<RatingInput />} />
        <FormField name="note" label="Note" input={<TextInputField multiline maxLength={280} />} />
        <FormField name="isPublic" label="Show on profile" input={<SwitchInput description="Friends who visit your profile can see this one." />} />
        <FormStatus />
        <SubmitButton label="Save" />
        <Button label="Remove from library" tone="negative" loading={remove.isPending} onPress={() => void onRemove()} />
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
});

export default withSignedInUser(EntrySheet);
