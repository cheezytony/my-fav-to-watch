import { LinearGradient } from 'expo-linear-gradient';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { COLORS } from '@/theme';
import type { PublicUser } from '@/types';

type AvatarProps = {
  user: Pick<PublicUser, 'name' | 'avatarPalette'>;
  size: number;
  ring?: boolean;
};

const initials = (name: string): string =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export const Avatar = ({ user, size, ring = false }: AvatarProps): ReactElement => (
  <View
    accessibilityLabel={user.name}
    style={[{ width: size, height: size, borderRadius: size / 2 }, styles.frame, ring && styles.ring]}
  >
    <LinearGradient colors={user.avatarPalette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    <AppText variant={size > 60 ? 'title' : 'label'} color={COLORS.text.inverse} style={{ fontSize: size * 0.38, lineHeight: size * 0.44 }}>
      {initials(user.name)}
    </AppText>
  </View>
);

export const AvatarStack = ({ users, size = 28, max = 4 }: { users: AvatarProps['user'][]; size?: number; max?: number }): ReactElement => (
  <View style={styles.stack}>
    {users.slice(0, max).map((user, index) => (
      <View key={`${user.name}${index}`} style={{ marginLeft: index === 0 ? 0 : -size * 0.3 }}>
        <Avatar user={user} size={size} ring />
      </View>
    ))}
    {users.length > max ? (
      <View style={[styles.more, { width: size, height: size, borderRadius: size / 2, marginLeft: -size * 0.3 }]}>
        <AppText variant="overline" color={COLORS.text.inverse}>{`+${users.length - max}`}</AppText>
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    borderWidth: 2,
    borderColor: COLORS.bg.surface,
  },
  stack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  more: {
    backgroundColor: COLORS.action.negative,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.bg.surface,
  },
});
