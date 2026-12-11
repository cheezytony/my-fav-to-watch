import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ProfileView } from '@/components/profile/profile-view';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { useProfile } from '@/hooks/api/use-people';

const PublicProfileScreen = (): ReactElement => {
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  const profile = useProfile(handle);

  return (
    <Screen mesh="garden" header={<ScreenHeader back />}>
      {profile.isLoading ? <LoadingState label="Loading profile" /> : null}
      {profile.isError ? <ErrorState message={profile.error.message} onRetry={() => void profile.refetch()} /> : null}
      {profile.data ? <ProfileView profile={profile.data.data} /> : null}
    </Screen>
  );
};

export default PublicProfileScreen;
