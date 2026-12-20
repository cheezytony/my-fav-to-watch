import { router, useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import * as Yup from 'yup';
import { applyApiError, Form, FormStatus } from '@/components/form';
import { PickCountButton } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { CatalogPickerField } from '@/components/media/catalog-picker-field';
import { CatalogSearch } from '@/components/media/catalog-search';
import { useSheets } from '@/context/sheet-context';
import { useAddToPlaylist, usePlaylist } from '@/hooks/api/use-playlists';
import { useCatalogSearch } from '@/hooks/use-catalog-search';
import { useSheetWidth } from '@/hooks/use-sheet-width';
import { SPACING } from '@/theme';
import type { ApiError } from '@/types';
import { MAX_PICKS } from '@/features/catalog/picks';
import { addToPlaylistLabel, addedToPlaylistCount } from '@/features/playlists/add-items';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type PickValues = { itemIds: string[] };

const SCHEMA = Yup.object({
  itemIds: Yup.array(Yup.string().required())
    .min(1, 'Pick at least one title.')
    .max(MAX_PICKS, `Pick up to ${MAX_PICKS} titles at a time.`),
});

const AddToPlaylistSheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { notify } = useSheets();
  const width = useSheetWidth();
  const { catalog, isIdle, ...search } = useCatalogSearch();
  const playlist = usePlaylist(id);
  const add = useAddToPlaylist();

  const existing = useMemo(() => new Set(playlist.data?.data.items.map((item) => item.id) ?? []), [playlist.data]);

  return (
    <Form<PickValues>
      initialValues={{ itemIds: [] }}
      validationSchema={SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          const updated = await add.mutateAsync({ id, itemIds: values.itemIds });
          const count = addedToPlaylistCount(existing, updated);

          router.back();
          notify({ title: `Added ${count} ${count === 1 ? 'title' : 'titles'}`, tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.addToPlaylist} title={playlist.data ? `Add to “${playlist.data.data.title}”` : 'Add titles'} subtitle={`Pick up to ${MAX_PICKS} titles.`}>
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
            exclude={existing}
            width={width}
            columns={width > 480 ? 5 : 4}
            emptyTitle="Nothing new to add"
            emptyBody="Everything that matches is already in this playlist, or try other words."
            max={MAX_PICKS}
          />
          <FormStatus />
          <PickCountButton name="itemIds" label={addToPlaylistLabel} />
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default withSignedInUser(AddToPlaylistSheet);
