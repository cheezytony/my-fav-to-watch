import { router } from 'expo-router';
import { Cloud, KeyRound, Smartphone, X } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { SheetContainer } from '@/components/layout/sheet-container';
import { Stagger } from '@/components/motion/stagger';
import { ListCardSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { useAuth, useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { canUsePasskeys, describePasskeyFailure, passkeyUsage, removePasskeyConfirm } from '@/features/auth/passkeys';
import { useAddPasskey, usePasskeys, useRemovePasskey } from '@/hooks/api/use-passkeys';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { Passkey } from '@/types';

type Feedback = { tone: 'error' | 'success'; text: string } | null;

/** The person's passkeys: add one on this device, see when each was used, remove one. */
const PasskeysSheet = (): ReactElement => {
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const { confirm } = useSheets();
  const passkeys = usePasskeys();
  const add = useAddPasskey(setUser);
  const remove = useRemovePasskey(setUser);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const rows = passkeys.data?.data ?? [];
  const supported = canUsePasskeys();
  const removingId = remove.isPending ? (remove.variables ?? null) : null;

  const onAdd = async (): Promise<void> => {
    setFeedback(null);

    try {
      const added = await add.run();

      setFeedback({ tone: 'success', text: `Added “${added.name}”. Use it to sign in on the sign-in screen.` });
    } catch (error) {
      const message = describePasskeyFailure(error);

      if (message) {
        setFeedback({ tone: 'error', text: message });
      }
    }
  };

  const onRemove = async (passkey: Passkey): Promise<void> => {
    setFeedback(null);

    const isLastWayIn = !user.hasPassword && rows.length === 1;

    if (!(await confirm(removePasskeyConfirm(passkey.name, isLastWayIn)))) {
      return;
    }

    try {
      await remove.mutateAsync(passkey.id);
    } catch (error) {
      setFeedback({ tone: 'error', text: (error as Error).message || 'Couldn’t remove that passkey. Try again.' });
    }
  };

  return (
    <SheetContainer title="Passkeys" subtitle="Sign in with your face, fingerprint or screen lock instead of a password.">
      {passkeys.isLoading ? (
        <SkeletonGroup label="Loading your passkeys">
          <ListCardSkeleton count={2} leading="none" />
        </SkeletonGroup>
      ) : null}
      {passkeys.isError ? <ErrorState message={passkeys.error.message} onRetry={() => void passkeys.refetch()} /> : null}
      {passkeys.isSuccess && rows.length === 0 ? (
        <AppText variant="body" color={COLORS.text.secondary}>
          You have no passkeys yet.
        </AppText>
      ) : null}
      {rows.length ? (
        <Transition.ScrollView style={styles.list}>
          <Stagger style={styles.listContent}>
            {rows.map((row) => {
              const Icon = row.synced ? Cloud : Smartphone;

              return (
                <View key={row.id} style={styles.row}>
                  <View style={styles.icon}>
                    <Icon size={18} color={COLORS.text.secondary} />
                  </View>
                  <View style={styles.body}>
                    <AppText variant="bodyStrong">{row.name}</AppText>
                    <AppText variant="caption" color={COLORS.text.muted}>
                      {`${row.synced ? 'Synced' : 'This device only'} · ${passkeyUsage(row.lastUsedAt)}`}
                    </AppText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${row.name}`}
                    hitSlop={10}
                    disabled={removingId !== null}
                    onPress={() => void onRemove(row)}
                    style={styles.remove}
                  >
                    {removingId === row.id ? <ActivityIndicator size="small" color={COLORS.text.muted} /> : <X size={16} color={COLORS.text.muted} />}
                  </Pressable>
                </View>
              );
            })}
          </Stagger>
        </Transition.ScrollView>
      ) : null}
      {feedback ? (
        <View accessibilityRole="alert" style={[styles.feedback, feedback.tone === 'error' ? styles.error : styles.success]}>
          <AppText variant="label">{feedback.text}</AppText>
        </View>
      ) : null}
      {supported ? (
        <Button
          label="Add a passkey"
          tone="positive"
          icon={<KeyRound size={18} color={COLORS.text.inverse} />}
          loading={add.isPending}
          onPress={() => void onAdd()}
        />
      ) : (
        <AppText variant="caption" color={COLORS.text.muted}>
          Add passkeys from the web app for now. The phone apps will offer them later.
        </AppText>
      )}
      {user.hasPassword === false ? (
        <Button label="Add an email and password too" tone="light" size="md" onPress={() => router.replace('/sheets/create-account')} />
      ) : null}
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  listContent: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md, borderRadius: SIZES.radius.md, backgroundColor: COLORS.bg.surfaceSoft },
  icon: { width: 36, height: 36, borderRadius: SIZES.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg.chip },
  body: { flex: 1, gap: 2 },
  remove: { width: 32, height: 32, borderRadius: SIZES.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg.chip },
  feedback: { padding: SPACING.md, borderRadius: SIZES.radius.md },
  error: { backgroundColor: 'rgba(229, 55, 43, 0.1)' },
  success: { backgroundColor: 'rgba(24, 169, 87, 0.12)' },
});

export default withSignedInUser(PasskeysSheet);
