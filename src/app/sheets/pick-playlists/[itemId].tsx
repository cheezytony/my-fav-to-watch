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
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useAddToPlaylists, usePlaylists } from '@/hooks/api/use-playlists';
import { useKnownItems } from '@/hooks/use-known-items';
import { COLORS, SPACING } from '@/theme';
import type { ApiError, MediaItem } from '@/types';
import { joinItemIds, splitItemIds, titlesLabel } from '@/features/catalog/picks';
import { canEditAs } from '@/features/members/editors';
import { addToPlaylistsLabel, playlistsAddMessages, playlistsHolding } from '@/features/playlists/add-to-playlists';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type PickValues = { playlistIds: string[] };

const SCHEMA = Yup.object({
  playlistIds: Yup.array(Yup.string().required()).min(1, 'Pick at least one playlist.'),
});

const openNewPlaylist = (items: MediaItem[]): void => {
  router.push({ pathname: '/sheets/create-playlist', params: { itemId: joinItemIds(items.map((item) => item.id)) } });
};

/** The add button, with how many playlists the title will go into. */
const AddButton = (): ReactElement => {
  const { values } = useFormikContext<PickValues>();

  return <SubmitButton label={addToPlaylistsLabel(values.playlistIds.length)} />;
};

/**
 * Puts one title, or several picked on a page (their ids joined with commas in `itemId`), into one
 * or more of the person's playlists. Playlists that already hold every one show ticked and can't be
 * picked; a new playlist made from here gets the titles straight away.
 */
const PickPlaylistsSheet = (): ReactElement => {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const ids = useMemo(() => splitItemIds(itemId), [itemId]);
  const { notify } = useSheets();
  const items = useKnownItems(ids);
  const playlists = usePlaylists();
  const add = useAddToPlaylists();
  const user = useCurrentUser();
  // Only playlists the person can edit take new titles.
  const list = useMemo(() => (playlists.data?.data ?? []).filter((playlist) => canEditAs(playlist, user.id)), [playlists.data, user.id]);
  const held = useMemo(() => playlistsHolding(list, items.map((item) => item.id)), [list, items]);
  const several = items.length > 1;
  const subject = titlesLabel(items);

  if (items.length === 0) {
    return (
      <SheetContainer title="Couldn’t open this">
        <ErrorState message="Open the title again from your library, a playlist or search." />
      </SheetContainer>
    );
  }

  const newPlaylistButton = (
    <Button label="New playlist" tone="light" size="md" icon={<ListPlus size={18} color={COLORS.text.primary} />} onPress={() => openNewPlaylist(items)} />
  );

  return (
    <Form<PickValues>
      initialValues={{ playlistIds: [] }}
      validationSchema={SCHEMA}
      onSubmit={async (values, helpers) => {
        helpers.setStatus(undefined);

        try {
          const outcome = await add.mutateAsync({ items, playlistIds: values.playlistIds });
          const messages: FormStatusValue = playlistsAddMessages(outcome, (id) => list.find((playlist) => playlist.id === id)?.title, items.length);

          if (outcome.failed.length === 0) {
            notify({ title: messages?.success ?? 'Added', body: subject, tone: 'success' }, { closeCurrent: true });

            return;
          }

          helpers.resetForm({ values: { playlistIds: outcome.failed.map((failure) => failure.playlistId) }, status: messages });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer snapPoints={SHEET_SNAPS.pickPlaylists} title="Add to playlists" subtitle={subject}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {playlists.isLoading ? <LoadingState label="Loading your playlists" /> : null}
          {playlists.isError ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
          {playlists.isSuccess && list.length === 0 ? (
            <EmptyState
              illustration={<CassetteIllustration size={130} />}
              title="No playlists yet"
              body={several ? `Make one and all ${items.length} titles go straight in.` : `Make one and ${subject} goes straight in.`}
              action={newPlaylistButton}
            />
          ) : null}
          {list.length > 0 ? (
            <>
              <FormField
                name="playlistIds"
                label="Your playlists"
                hint={
                  several
                    ? 'Pick one or more. Ticked ones that are faded already hold every one of these titles.'
                    : 'Pick one or more. Ticked ones that are faded already hold this title.'
                }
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
