import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Avatar } from '@/components/media/avatar';
import { Stagger } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { PublicUser } from '@/types';

type MemberListProps = {
  members: PublicUser[];
  ownerId: string;
  /** Members who can edit, the owner among them. Without it, nobody is marked. */
  editorIds?: readonly string[];
  /** Given to the owner: a switch on each other member lets them edit, or takes it away. */
  onEditorChange?: (member: PublicUser, canEdit: boolean) => void;
};

const roleOf = (member: PublicUser, ownerId: string, editors: ReadonlySet<string> | null): string => {
  if (member.id === ownerId) {
    return `@${member.handle} · made this`;
  }

  if (editors === null) {
    return `@${member.handle}`;
  }

  return editors.has(member.id) ? `@${member.handle} · can edit` : `@${member.handle} · can view`;
};

export const MemberList = ({ members, ownerId, editorIds, onEditorChange }: MemberListProps): ReactElement => {
  const editors = editorIds ? new Set(editorIds) : null;

  return (
    <GlassSurface style={styles.card}>
      <Stagger>
        {members.map((member, index) => {
          const canSwitch = onEditorChange !== undefined && member.id !== ownerId;

          return (
            <View key={member.id} style={[styles.row, index > 0 && styles.divider]}>
              <PressableScale
                pressScale={MOTION.press.scale.card}
                accessibilityRole="button"
                accessibilityLabel={`Open ${member.name}’s profile`}
                onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: member.handle } })}
                style={({ pressed }) => [styles.person, pressed && styles.pressed]}
              >
                <Avatar user={member} size={36} />
                <View style={styles.body}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {member.name}
                  </AppText>
                  <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                    {roleOf(member, ownerId, editors)}
                  </AppText>
                </View>
                {canSwitch ? null : <ChevronRight size={18} color={COLORS.text.muted} />}
              </PressableScale>
              {canSwitch ? (
                <View style={styles.switch}>
                  <AppText variant="caption" color={COLORS.text.secondary}>
                    Can edit
                  </AppText>
                  <Switch
                    accessibilityLabel={`Let ${member.name} edit`}
                    value={editors?.has(member.id) ?? false}
                    onValueChange={(next) => onEditorChange(member, next)}
                    trackColor={{ true: COLORS.action.positive, false: 'rgba(29,20,36,0.2)' }}
                    thumbColor={PALETTE.white}
                    {...({ activeThumbColor: PALETTE.white } as object)}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </Stagger>
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.md },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  body: { flex: 1 },
  switch: { alignItems: 'center', gap: 2 },
  pressed: { opacity: 0.7 },
});
