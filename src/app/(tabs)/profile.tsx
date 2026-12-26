import { router } from 'expo-router';
import { KeyRound, LogOut } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Stagger } from '@/components/motion/stagger';
import { ProfileView } from '@/components/profile/profile-view';
import { ProfileSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { IconButton } from '@/components/ui/icon-button';
import { ErrorState } from '@/components/ui/state-views';
import { useAuth, useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { canUsePasskeys } from '@/features/auth/passkeys';
import { useProfile } from '@/hooks/api/use-people';
import { COLORS, SIZES, SPACING } from '@/theme';

const ProfileTab = (): ReactElement => {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { confirm } = useSheets();
  const profile = useProfile(user.handle);

  const hasPassword = user.hasPassword ?? Boolean(user.hasAccount && user.email);
  const passkeyCount = user.passkeyCount ?? 0;

  const signBackIn = (): string => {
    if (hasPassword && passkeyCount > 0) {
      return `You can sign back in any time with a passkey, or with ${user.email ?? 'your email'} and your password.`;
    }

    return hasPassword
      ? `You can sign back in any time with ${user.email ?? 'your email'} and your password.`
      : 'You can sign back in any time with your passkey.';
  };

  const onSignOut = async (): Promise<void> => {
    const yes = await confirm(
      user.hasAccount
        ? {
            title: 'Sign out?',
            message: signBackIn(),
            confirmLabel: 'Sign out',
            cancelLabel: 'Stay signed in',
            tone: 'positive',
          }
        : {
            title: 'Sign out and lose this profile?',
            message: 'Your profile only lives on this device. Without a password or a passkey there is no way back in after you sign out. Create an account first to keep it.',
            confirmLabel: 'Sign out anyway',
            cancelLabel: 'Keep my profile',
            tone: 'danger',
          },
    );

    if (!yes) {
      return;
    }

    // Leave the tabs before the session ends, so their sign-in guard never redirects mid-transition.
    if (router.canDismiss()) {
      router.dismissAll();
    }

    router.replace('/welcome');

    await signOut();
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
          right={
            <View style={styles.headerActions}>
              {passkeyCount > 0 || canUsePasskeys() ? (
                <IconButton label="Passkeys" icon={<KeyRound size={20} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/passkeys')} />
              ) : null}
              <IconButton label="Sign out" icon={<LogOut size={20} color={COLORS.text.primary} />} onPress={() => void onSignOut()} />
            </View>
          }
        />
      }
    >
      <Stagger>
        {user.hasAccount ? null : (
          <GlassSurface style={styles.account}>
            <AppText variant="heading">Keep your profile safe</AppText>
            <AppText variant="body" color={COLORS.text.secondary}>
              {canUsePasskeys()
                ? 'Right now your library lives on this device only. Add a passkey, or an email and password, to sign in on your other devices.'
                : 'Right now your library lives on this device only. Add an email and password to sign in on your other devices.'}
            </AppText>
            {canUsePasskeys() ? (
              <Button label="Add a passkey" tone="positive" size="md" icon={<KeyRound size={18} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/passkeys')} />
            ) : null}
            <Button label={canUsePasskeys() ? 'Use email and password' : 'Create an account'} tone={canUsePasskeys() ? 'light' : 'positive'} size="md" onPress={() => router.push('/sheets/create-account')} />
          </GlassSurface>
        )}
        {profile.isLoading ? <ProfileSkeleton label="Loading your profile" /> : null}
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
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  account: { borderRadius: SIZES.radius.lg, padding: SPACING.lg, gap: SPACING.sm, marginBottom: SPACING.lg },
  actions: { flex: 1, flexDirection: 'row', gap: 8 },
  headerActions: { flexDirection: 'row', gap: SPACING.sm },
  flex: { flex: 1 },
});

export default ProfileTab;
