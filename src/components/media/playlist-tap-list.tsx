import { LinearGradient } from 'expo-linear-gradient';
import { Check, Globe, Lock, Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stagger } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import type { PlaylistTapState } from '@/features/playlists/add-to-playlists';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { Playlist } from '@/types';

type PlaylistTapListProps = {
  playlists: readonly Playlist[];
  /** Playlists that already held every title before this picker: shown ticked, and they can't be tapped. */
  heldIds: ReadonlySet<string>;
  states: ReadonlyMap<string, PlaylistTapState>;
  onTap: (playlist: Playlist) => void;
};

const titleCount = (count: number): string => `${count} ${count === 1 ? 'title' : 'titles'}`;

/** The person's playlists. A tap adds the titles to that playlist straight away; a second tap takes them back out. */
export const PlaylistTapList = ({ playlists, heldIds, states, onTap }: PlaylistTapListProps): ReactElement => (
  <GlassSurface style={styles.list}>
    <Stagger>
      {playlists.map((playlist, index) => {
        const state = states.get(playlist.id);
        const busy = state?.kind === 'adding' || state?.kind === 'removing';
        const added = state?.kind === 'added';
        const held = !state && heldIds.has(playlist.id);
        const VisibilityIcon = playlist.visibility === 'public' ? Globe : Lock;
        const count = titleCount(playlist.items.length);
        const meta = added ? `${count} · Added. Tap to undo` : held ? `${count} · Already in it` : state?.kind === 'removing' ? `${count} · Taking out…` : count;
        const action = added ? 'take back out' : 'add';

        return (
          <PressableScale
            key={playlist.id}
            pressScale={MOTION.press.scale.card}
            accessibilityRole="button"
            accessibilityState={{ checked: added || held, disabled: held, busy }}
            accessibilityLabel={held ? `${playlist.title}, ${count}, already in it` : `${playlist.title}, ${count}`}
            accessibilityHint={held ? undefined : `Tap to ${action}`}
            disabled={held || busy}
            onPress={() => onTap(playlist)}
            style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
          >
            <LinearGradient colors={playlist.palette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {playlist.title}
              </AppText>
              <View style={styles.meta}>
                <VisibilityIcon size={12} color={COLORS.text.muted} />
                <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                  {meta}
                </AppText>
              </View>
            </View>
            <View style={[styles.box, (added || held) && styles.boxChecked, held && styles.boxHeld]}>
              {busy ? (
                <ActivityIndicator size="small" color={COLORS.text.secondary} />
              ) : added || held ? (
                <Check size={16} color={PALETTE.white} strokeWidth={3} />
              ) : (
                <Plus size={16} color={COLORS.text.secondary} strokeWidth={3} />
              )}
            </View>
          </PressableScale>
        );
      })}
    </Stagger>
  </GlassSurface>
);

const styles = StyleSheet.create({
  list: { borderRadius: SIZES.radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.glass },
  pressed: { opacity: 0.85 },
  cover: { width: 40, height: 40, borderRadius: SIZES.radius.sm },
  flex: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xxs },
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: COLORS.border.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: COLORS.action.positive, borderColor: COLORS.action.positive },
  boxHeld: { opacity: 0.5 },
});
