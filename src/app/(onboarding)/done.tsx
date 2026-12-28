import { KeyRound } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BouquetIllustration } from '@/components/illustrations/illustrations';
import { MeshBackground } from '@/components/layout/mesh-background';
import { Stagger } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { useAuth } from '@/context/auth-context';
import { canUsePasskeys, describePasskeyFailure } from '@/features/auth/passkeys';
import { openLibrary } from '@/features/invites/open-library';
import { useAddPasskey } from '@/hooks/api/use-passkeys';
import { CONTAINERS, LIGHT_COLORS, SIZES, SPACING } from '@/theme';

const DoneStep = (): ReactElement => {
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const firstName = user?.name.split(' ')[0] ?? 'friend';
  const addPasskey = useAddPasskey(setUser);
  const [passkeyNote, setPasskeyNote] = useState<string | null>(null);
  const offerPasskey = canUsePasskeys() && !user?.hasAccount;

  const onAddPasskey = async (): Promise<void> => {
    setPasskeyNote(null);

    try {
      await addPasskey.run();
      setPasskeyNote('Passkey added. Use it to sign in on your other devices.');
    } catch (error) {
      setPasskeyNote(describePasskeyFailure(error));
    }
  };

  return (
    <View style={CONTAINERS.screen}>
      <MeshBackground mesh="meadow" base="meadow" flowers />
      <Stagger style={[CONTAINERS.content, styles.body, { paddingTop: insets.top + SPACING.xxxl, paddingBottom: insets.bottom + SPACING.xl }]}>
        <View style={styles.art}>
          <BouquetIllustration size={260} />
        </View>
        <GlassSurface strong style={styles.card}>
          <AppText variant="title" align="center" accessibilityRole="header">
            {`You’re all set, ${firstName}`}
          </AppText>
          <AppText variant="body" align="center" color={LIGHT_COLORS.text.secondary}>
            Your library is ready. There’s an invite code waiting in your notifications if you want to join a friend’s playlist.
          </AppText>
          <Button label="Open my library" tone="positive" onPress={() => void openLibrary()} />
          {offerPasskey ? (
            <Button
              label="Add a passkey to sign in anywhere"
              tone="light"
              icon={<KeyRound size={18} color={LIGHT_COLORS.text.primary} />}
              loading={addPasskey.isPending}
              onPress={() => void onAddPasskey()}
            />
          ) : null}
          {passkeyNote ? (
            <AppText variant="caption" align="center" color={LIGHT_COLORS.text.secondary} accessibilityRole="alert">
              {passkeyNote}
            </AppText>
          ) : null}
        </GlassSurface>
      </Stagger>
    </View>
  );
};

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'space-between', gap: SPACING.xl },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: SIZES.radius.xl, padding: SPACING.xl, gap: SPACING.md },
});

export default DoneStep;
