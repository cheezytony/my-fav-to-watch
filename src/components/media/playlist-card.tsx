import { LinearGradient } from 'expo-linear-gradient';
import { Globe, Lock } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { Playlist } from '@/types';
import { AvatarStack } from './avatar';
import { Poster } from './poster';

type PlaylistCardProps = {
  playlist: Playlist;
  onPress: () => void;
};

export const PlaylistCard = ({ playlist, onPress }: PlaylistCardProps): ReactElement => {
  const VisibilityIcon = playlist.visibility === 'public' ? Globe : Lock;

  return (
    <PressableScale
      pressScale={MOTION.press.scale.card}
      accessibilityRole="button"
      accessibilityLabel={`${playlist.title}, ${playlist.visibility} playlist with ${playlist.items.length} titles`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <LinearGradient colors={playlist.palette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
        <View style={styles.posters}>
          {playlist.items.slice(0, 3).map((item, index) => (
            <View key={item.id} style={{ marginLeft: index === 0 ? 0 : -18, transform: [{ rotate: `${(index - 1) * 7}deg` }] }}>
              <Poster item={item} width={52} showTitle={false} />
            </View>
          ))}
        </View>
        <View style={styles.badge}>
          <VisibilityIcon size={12} color={PALETTE.ink} />
          <AppText variant="overline" color={PALETTE.ink}>{playlist.visibility === 'public' ? 'Public' : 'Private'}</AppText>
        </View>
      </LinearGradient>
      <View style={styles.body}>
        <AppText variant="subheading" numberOfLines={1}>
          {playlist.title}
        </AppText>
        <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
          {`${playlist.items.length} titles · by ${playlist.owner.name.split(' ')[0]}`}
        </AppText>
        <AvatarStack users={playlist.members} size={24} />
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  pressed: { opacity: 0.85 },
  cover: {
    width: 120,
    height: 104,
    borderRadius: SIZES.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posters: { flexDirection: 'row', alignItems: 'center' },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: SIZES.radius.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  body: { flex: 1, gap: SPACING.xs, justifyContent: 'center' },
});
