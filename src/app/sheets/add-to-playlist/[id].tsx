import { router, useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import * as Yup from 'yup';
import { applyApiError, Form, FormField, FormStatus, PosterPickerInput, SubmitButton } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { CatalogSearch, type KindFilter } from '@/components/media/catalog-search';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { useSheets } from '@/context/sheet-context';
import { useCatalog } from '@/hooks/api/use-library';
import { useAddToPlaylist, usePlaylist } from '@/hooks/api/use-playlists';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useSheetWidth } from '@/hooks/use-sheet-width';
import { SPACING } from '@/theme';
import type { ApiError } from '@/types';

type PickValues = { itemIds: string[] };

const SCHEMA = Yup.object({
  itemIds: Yup.array(Yup.string().required()).min(1, 'Pick at least one title.'),
});

const AddToPlaylistSheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { notify } = useSheets();
  const width = useSheetWidth();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const deferredQuery = useDebouncedValue(query);
  const playlist = usePlaylist(id);
  const catalog = useCatalog(deferredQuery, kind);
  const add = useAddToPlaylist();

  const items = useMemo(() => {
    const existing = new Set(playlist.data?.data.items.map((item) => item.id) ?? []);

    return (catalog.data?.data ?? []).filter((item) => !existing.has(item.id));
  }, [catalog.data, playlist.data]);

  return (
    <Form<PickValues>
      initialValues={{ itemIds: [] }}
      validationSchema={SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          await add.mutateAsync({ id, itemIds: values.itemIds });
          router.back();
          notify({ title: `Added ${values.itemIds.length} ${values.itemIds.length === 1 ? 'title' : 'titles'}`, tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer title={playlist.data ? `Add to “${playlist.data.data.title}”` : 'Add titles'} subtitle="Pick as many as you like.">
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <CatalogSearch
            query={query}
            onQuery={setQuery}
            kind={kind}
            onKind={setKind}
            source={catalog.data?.meta?.source}
            attribution={catalog.data?.meta?.attribution}
          />
          {catalog.isLoading ? <LoadingState label="Searching" /> : null}
          {catalog.isError ? <ErrorState message={catalog.error.message} onRetry={() => void catalog.refetch()} /> : null}
          {catalog.isSuccess && items.length === 0 ? (
            <EmptyState illustration={<EmptyShelfIllustration size={140} />} title="Nothing new to add" body="Everything that matches is already in this playlist." />
          ) : null}
          {catalog.isSuccess && items.length > 0 ? (
            <FormField name="itemIds" label="Titles" input={<PosterPickerInput items={items} width={width} columns={width > 480 ? 5 : 4} />} />
          ) : null}
          <FormStatus />
          <SubmitButton label="Add to playlist" />
        </ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default AddToPlaylistSheet;
