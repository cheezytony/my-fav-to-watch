import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { applyApiError, Form, FormField, FormStatus, SegmentedInput, SubmitButton, TextInputField } from '@/components/form';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { useSheets } from '@/context/sheet-context';
import { useCreatePlaylist } from '@/hooks/api/use-playlists';
import type { ApiError, Visibility } from '@/types';
import { PLAYLIST_SCHEMA } from '@/features/playlists/schemas';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type PlaylistValues = { title: string; description: string; visibility: Visibility };

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
];

const CreatePlaylistSheet = (): ReactElement => {
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const { notify } = useSheets();
  const create = useCreatePlaylist();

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
        subtitle="Private playlists are for members only. Public ones also show on your profile."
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
