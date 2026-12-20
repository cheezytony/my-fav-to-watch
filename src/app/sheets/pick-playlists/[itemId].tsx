import { router, useLocalSearchParams } from 'expo-router';
import { useFormikContext } from 'formik';
import { ListPlus } from 'lucide-react-native';
import { type ReactElement, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import * as Yup from 'yup';
import { applyApiError, Form, FormField, type FormStatusValue, FormStatus, SubmitButton } from '@/components/form';
import { PlaylistPickerInput } from '@/components/form/playlist-picker-input';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useSheets } from '@/context/sheet-context';
import { useAddToPlaylists, usePlaylists } from '@/hooks/api/use-playlists';
import { useKnownItem } from '@/hooks/use-known-item';
import { COLORS, SPACING } from '@/theme';
import type { ApiError, MediaItem } from '@/types';
import { addToPlaylistsLabel, playlistsAddMessages, playlistsHolding } from '@/features/playlists/add-to-playlists';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type PickValues = { playlistIds: string[] };

const SCHEMA = Yup.object({
  playlistIds: Yup.array(Yup.string().required()).min(1, 'Pick at least one playlist.'),
});

const openNewPlaylist = (item: MediaItem): void => {
  router.push({ pathname: '/sheets/create-playlist', params: { itemId: item.id } });
};

/** The add button, with how many playlists the title will go into. */
const AddButton = (): ReactElement => {
  const { values } = useFormikContext<PickValues>();

  return <SubmitButton label={addToPlaylistsLabel(values.playlistIds.length)} />;
};

/**
 * Puts one title into one or more of the person's playlists. Playlists that already hold it show
 * ticked and can't be picked; a new playlist made from here gets the title straight away.
 */
const PickPlaylistsSheet = (): ReactElement => {
  const { itemId = '' } = useLocalSearchParams<{ itemId: string }>();
  const { notify } = useSheets();
  const item = useKnownItem(itemId);
  const playlists = usePlaylists();
  const add = useAddToPlaylists();
  const list = useMemo(() => playlists.data?.data ?? [], [playlists.data]);
  const held = useMemo(() => playlistsHolding(list, itemId), [list, itemId]);

  if (!item) {
    return (
      <SheetContainer title="Couldn’t open this">
        <ErrorState message="Open the title again from your library, a playlist or search." />
      </SheetContainer>
    );
  }

  const newPlaylistButton = (
    <Button label="New playlist" tone="light" size="md" icon={<ListPlus size={18} color={COLORS.text.primary} />} onPress={() => openNewPlaylist(item)} />
  );

  return (
    <Form<PickValues>
      initialValues={{ playlistIds: [] }}
      validationSchema={SCHEMA}
      onSubmit={async (values, helpers) => {
        helpers.setStatus(undefined);

        try {
          const outcome = await add.mutateAsync({ item, playlistIds: values.playlistIds });
          const messages: FormStatusValue = playlistsAddMessages(outcome, (id) => list.find((playlist) => playlist.id === id)?.title);

          if (outcome.failed.length === 0) {
            notify({ title: messages?.success ?? 'Added', body: item.title, tone: 'success' }, { closeCurrent: true });

            return;
          }

          helpers.resetForm({ values: { playlistIds: outcome.failed.map((failure) => failure.playlistId) }, status: messages });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.pickPlaylists} title="Add to playlists" subtitle={item.title}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {playlists.isLoading ? <LoadingState label="Loading your playlists" /> : null}
          {playlists.isError ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
          {playlists.isSuccess && list.length === 0 ? (
            <EmptyState
              illustration={<CassetteIllustration size={130} />}
              title="No playlists yet"
              body={`Make one and ${item.title} goes straight in.`}
              action={newPlaylistButton}
            />
          ) : null}
          {list.length > 0 ? (
            <>
              <FormField
                name="playlistIds"
                label="Your playlists"
                hint="Pick one or more. Ticked ones that are faded already hold this title."
                input={<PlaylistPickerInput playlists={list} heldIds={held} />}
              />
              {newPlaylistButton}
              <FormStatus />
              <AddButton />
            </>
          ) : null}
        </Transition.ScrollView>
      </SheetContainer>
    </Form>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default withSignedInUser(PickPlaylistsSheet);
