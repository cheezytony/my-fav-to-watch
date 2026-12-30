import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { QUERY_KEYS } from '@/api/query-keys';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Stagger } from '@/components/motion/stagger';
import { ProfileView } from '@/components/profile/profile-view';
import { SubscribeButton } from '@/components/shared/subscribe-button';
import { ProfileSkeleton } from '@/components/skeletons';
import { ErrorState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { useProfile } from '@/hooks/api/use-people';

const PublicProfileScreen = (): ReactElement => {
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  const profile = useProfile(handle);
  const { user } = useAuth();
  const shown = profile.data?.data;
  // Anyone signed in can follow someone else's public library.
  const canSubscribe = Boolean(user && shown && !shown.isPrivate && shown.user.id !== user.id);

  return (
    <Screen mesh="garden" refresh={[QUERY_KEYS.profile.detail(handle)]} header={
        <ScreenHeader back right={canSubscribe && shown ? <SubscribeButton type="library" id={shown.user.id} name={shown.user.name} /> : null} />
      }
    >
      <Stagger>
        {profile.isLoading ? <ProfileSkeleton label="Loading profile" /> : null}
        {profile.isError && !profile.data ? <ErrorState message={profile.error.message} onRetry={() => void profile.refetch()} /> : null}
        {profile.data ? <ProfileView profile={profile.data.data} /> : null}
      </Stagger>
    </Screen>
  );
};

export default PublicProfileScreen;
