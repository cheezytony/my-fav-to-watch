import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { applyApiError, Form, FormField, FormStatus, SubmitButton, TextInputField } from '@/components/form';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { FormSkeleton } from '@/components/skeletons';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { useSheets } from '@/context/sheet-context';
import { usePlaylist, useUpdatePlaylist } from '@/hooks/api/use-playlists';
import type { ApiError } from '@/types';
import { PLAYLIST_DETAILS_SCHEMA } from '@/features/playlists/schemas';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type DetailsValues = { title: string; description: string };

/** Renames a playlist or changes its description. The owner and anyone they let edit can open it. */
const EditPlaylistSheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { notify } = useSheets();
  const playlist = usePlaylist(id);
  const update = useUpdatePlaylist();
  const data = playlist.data?.data;

  if (!data) {
    return (
      <SheetContainer title="Edit playlist">
        {playlist.isError ? <ErrorState message={playlist.error.message} onRetry={() => void playlist.refetch()} /> : <SkeletonGroup label="Loading playlist"><FormSkeleton fields={2} /></SkeletonGroup>}
      </SheetContainer>
    );
  }

  return (
    <Form<DetailsValues>
      initialValues={{ title: data.title, description: data.description }}
      validationSchema={PLAYLIST_DETAILS_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          await update.mutateAsync({ id: data.id, title: values.title.trim(), description: values.description.trim() });
          router.back();
          notify({ title: 'Playlist saved', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer illustration={<CassetteIllustration size={110} />} title="Edit playlist" subtitle="Everyone in the playlist sees the new name.">
        <FormField name="title" label="Name" input={<TextInputField placeholder="Sunday comfort watches" autoCapitalize="sentences" />} />
        <FormField name="description" label="Description" input={<TextInputField multiline placeholder="What’s it for?" maxLength={160} />} />
        <FormStatus />
        <SubmitButton label="Save changes" />
      </SheetContainer>
    </Form>
  );
};

export default withSignedInUser(EditPlaylistSheet);
