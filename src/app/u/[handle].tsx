import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Stagger } from '@/components/motion/stagger';
import { ProfileView } from '@/components/profile/profile-view';
import { ProfileSkeleton } from '@/components/skeletons';
import { ErrorState } from '@/components/ui/state-views';
import { useProfile } from '@/hooks/api/use-people';

const PublicProfileScreen = (): ReactElement => {
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  const profile = useProfile(handle);

  return (
    <Screen mesh="garden" header={<ScreenHeader back />}>
      <Stagger>
        {profile.isLoading ? <ProfileSkeleton label="Loading profile" /> : null}
        {profile.isError ? <ErrorState message={profile.error.message} onRetry={() => void profile.refetch()} /> : null}
        {profile.data ? <ProfileView profile={profile.data.data} /> : null}
      </Stagger>
    </Screen>
  );
};

export default PublicProfileScreen;
