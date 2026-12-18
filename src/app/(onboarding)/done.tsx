import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BouquetIllustration } from '@/components/illustrations/illustrations';
import { MeshBackground } from '@/components/layout/mesh-background';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { useAuth } from '@/context/auth-context';
import { openLibrary } from '@/features/invites/open-library';
import { COLORS, CONTAINERS, SIZES, SPACING } from '@/theme';

const DoneStep = (): ReactElement => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const firstName = user?.name.split(' ')[0] ?? 'friend';

  return (
    <View style={CONTAINERS.screen}>
      <MeshBackground mesh="meadow" base="meadow" flowers />
      <View style={[CONTAINERS.content, styles.body, { paddingTop: insets.top + SPACING.xxxl, paddingBottom: insets.bottom + SPACING.xl }]}>
        <View style={styles.art}>
          <BouquetIllustration size={260} />
        </View>
        <GlassSurface strong style={styles.card}>
          <AppText variant="title" align="center" accessibilityRole="header">
            {`You’re all set, ${firstName}`}
          </AppText>
          <AppText variant="body" align="center" color={COLORS.text.secondary}>
            Your library is started. There’s an invite code waiting in your notifications if you want to join a friend’s playlist.
          </AppText>
          <Button label="Open my library" tone="positive" onPress={() => void openLibrary()} />
        </GlassSurface>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'space-between', gap: SPACING.xl },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: SIZES.radius.xl, padding: SPACING.xl, gap: SPACING.md },
});

export default DoneStep;
