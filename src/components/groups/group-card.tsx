import { LinearGradient } from 'expo-linear-gradient';
import { Globe, Lock } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AvatarStack } from '@/components/media/avatar';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { Group } from '@/types';

export const GroupCard = ({ group, onPress }: { group: Group; onPress: () => void }): ReactElement => {
  const VisibilityIcon = group.visibility === 'public' ? Globe : Lock;

  return (
    <PressableScale
      pressScale={MOTION.press.scale.card}
      accessibilityRole="button"
      accessibilityLabel={`${group.name}, ${group.visibility} group with ${group.members.length} members`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <GlassSurface style={styles.card}>
        <LinearGradient colors={group.palette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}>
          <AppText variant="heading" color={COLORS.text.inverse}>
            {group.name.slice(0, 1).toUpperCase()}
          </AppText>
        </LinearGradient>
        <View style={styles.body}>
          <AppText variant="subheading" numberOfLines={1}>
            {group.name}
          </AppText>
          <View style={styles.meta}>
            <VisibilityIcon size={13} color={COLORS.text.muted} />
            <AppText variant="caption" color={COLORS.text.secondary}>
              {`${group.visibility === 'public' ? 'Public' : 'Private'} · ${group.playlists.length} playlists`}
            </AppText>
          </View>
        </View>
        <AvatarStack users={group.members} size={26} max={3} />
      </GlassSurface>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md, borderRadius: SIZES.radius.lg },
  badge: { width: 52, height: 52, borderRadius: SIZES.radius.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: SPACING.xxs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
});
