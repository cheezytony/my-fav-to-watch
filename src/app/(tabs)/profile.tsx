import { router } from 'expo-router';
import { LogOut } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ProfileView } from '@/components/profile/profile-view';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { useAuth, useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useProfile } from '@/hooks/api/use-people';
import { COLORS } from '@/theme';

const ProfileTab = (): ReactElement => {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { confirm } = useSheets();
  const profile = useProfile(user.handle);

  const onSignOut = async (): Promise<void> => {
    const yes = await confirm({
      title: 'Sign out and reset the demo?',
      message: 'This preview keeps everything on this device. Signing out clears your library and playlists so you can start the onboarding again.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay signed in',
      tone: 'danger',
    });

    if (!yes) {
      return;
    }

    // Leave the tabs before the session ends, so their sign-in guard never redirects mid-transition.
    if (router.canDismiss()) {
      router.dismissAll();
    }

    router.replace('/welcome');

    await signOut({ resetDemoData: true });
  };

  return (
    <Screen
      mesh="garden"
      withTabBar
      refreshControl={<RefreshControl refreshing={profile.isRefetching} onRefresh={() => void profile.refetch()} tintColor={COLORS.action.active} />}
      header={
        <ScreenHeader
          title={user.isProfilePublic ? 'Your public profile' : 'Your profile (private)'}
          subtitle={user.isProfilePublic ? 'This is what friends see.' : 'Only you can see this until you make it public.'}
          right={<IconButton label="Sign out" icon={<LogOut size={20} color={COLORS.text.primary} />} onPress={() => void onSignOut()} />}
        />
      }
    >
      {profile.isLoading ? <LoadingState label="Loading your profile" /> : null}
      {profile.isError ? <ErrorState message={profile.error.message} onRetry={() => void profile.refetch()} /> : null}
      {profile.data ? (
        <ProfileView
          profile={profile.data.data}
          actions={
            <View style={styles.actions}>
              <View style={styles.flex}>
                <Button label="Share profile" tone="positive" size="md" onPress={() => router.push({ pathname: '/sheets/invite', params: { type: 'profile', id: user.handle } })} />
              </View>
              <View style={styles.flex}>
                <Button label="Edit profile" tone="light" size="md" onPress={() => router.push('/sheets/edit-profile')} />
              </View>
            </View>
          }
        />
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  actions: { flex: 1, flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});

export default ProfileTab;
