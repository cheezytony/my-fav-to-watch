import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/media/avatar';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { PublicUser } from '@/types';

type MemberListProps = {
  members: PublicUser[];
  ownerId: string;
};

export const MemberList = ({ members, ownerId }: MemberListProps): ReactElement => (
  <GlassSurface style={styles.card}>
    {members.map((member, index) => (
      <PressableScale
        pressScale={MOTION.press.scale.card}
        key={member.id}
        accessibilityRole="button"
        accessibilityLabel={`Open ${member.name}’s profile`}
        onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: member.handle } })}
        style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
      >
        <Avatar user={member} size={36} />
        <View style={styles.body}>
          <AppText variant="bodyStrong">{member.name}</AppText>
          <AppText variant="caption" color={COLORS.text.secondary}>
            {member.id === ownerId ? `@${member.handle} · made this` : `@${member.handle}`}
          </AppText>
        </View>
        <ChevronRight size={18} color={COLORS.text.muted} />
      </PressableScale>
    ))}
  </GlassSurface>
);

const styles = StyleSheet.create({
  card: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  body: { flex: 1 },
  pressed: { opacity: 0.7 },
});
