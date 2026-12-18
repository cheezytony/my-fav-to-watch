import { router, useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import * as Yup from 'yup';
import { applyApiError, Form, FormStatus, SubmitButton } from '@/components/form';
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
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type PickValues = { itemIds: string[] };

const SCHEMA = Yup.object({
  itemIds: Yup.array(Yup.string().required()).min(1, 'Pick at least one title.'),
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
          await add.mutateAsync({ id, itemIds: values.itemIds });
          router.back();
          notify({ title: `Added ${values.itemIds.length} ${values.itemIds.length === 1 ? 'title' : 'titles'}`, tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.addToPlaylist} title={playlist.data ? `Add to “${playlist.data.data.title}”` : 'Add titles'} subtitle="Pick as many as you like.">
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
          />
          <FormStatus />
          <SubmitButton label="Add to playlist" />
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
