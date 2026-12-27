import { router, useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo } from 'react';
import { applyApiError, Form, FormField, FormStatus, SegmentedInput, SubmitButton, TextInputField } from '@/components/form';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { useSheets } from '@/context/sheet-context';
import { useAddToPlaylists, useCreatePlaylist } from '@/hooks/api/use-playlists';
import { useKnownItems } from '@/hooks/use-known-items';
import { splitItemIds, titlesLabel } from '@/features/catalog/picks';
import type { ApiError, Visibility } from '@/types';
import { PLAYLIST_SCHEMA } from '@/features/playlists/schemas';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type PlaylistValues = { title: string; description: string; visibility: Visibility };

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
];

const CreatePlaylistSheet = (): ReactElement => {
  const { groupId, itemId } = useLocalSearchParams<{ groupId?: string; itemId?: string }>();
  const { notify } = useSheets();
  const create = useCreatePlaylist();
  // Part of making the playlist, so it goes at once: Undo would leave an empty new playlist behind.
  const addTitle = useAddToPlaylists({ undoable: false });
  // One title, or several picked on a page, to put in the new playlist.
  const items = useKnownItems(useMemo(() => splitItemIds(itemId), [itemId]));
  const subject = titlesLabel(items);
  const several = items.length > 1;

  return (
    <Form<PlaylistValues>
      initialValues={{ title: '', description: '', visibility: 'private' }}
      validationSchema={PLAYLIST_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          const playlist = await create.mutateAsync({
            title: values.title.trim(),
            description: values.description.trim(),
            visibility: values.visibility,
            groupId: typeof groupId === 'string' && groupId.length > 0 ? groupId : null,
          });

          if (items.length > 0) {
            const outcome = await addTitle.mutateAsync({ items, playlistIds: [playlist.id] });

            notify(
              outcome.failed.length === 0
                ? { title: 'Playlist made', body: `${subject} ${several ? 'are' : 'is'} in it.`, tone: 'success' }
                : { title: 'Playlist made', body: `${subject} didn’t go in. Try adding ${several ? 'them' : 'it'} again.`, tone: 'error' },
              { closeCurrent: true },
            );

            return;
          }

          router.replace({ pathname: '/playlist/[id]', params: { id: playlist.id } });
          notify({ title: 'Playlist made', body: 'Add a few titles, then invite friends.', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer
        illustration={<CassetteIllustration size={130} />}
        title={groupId ? 'New group playlist' : 'New playlist'}
        subtitle={
          items.length > 0
            ? `${subject} ${several ? 'go' : 'goes'} in once it’s made. Private playlists are for members only.`
            : 'Private playlists are for members only. Public ones also show on your profile.'
        }
      >
        <FormField name="title" label="Name" input={<TextInputField placeholder="Sunday comfort watches" autoCapitalize="sentences" />} />
        <FormField name="description" label="Description" input={<TextInputField multiline placeholder="What’s it for?" maxLength={160} />} />
        <FormField name="visibility" label="Who can see it" input={<SegmentedInput options={VISIBILITY_OPTIONS} />} />
        <FormStatus />
        <SubmitButton label="Create playlist" />
      </SheetContainer>
    </Form>
  );
};

export default withSignedInUser(CreatePlaylistSheet);
