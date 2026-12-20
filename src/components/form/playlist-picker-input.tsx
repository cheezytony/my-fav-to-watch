import { LinearGradient } from 'expo-linear-gradient';
import { Check, Globe, Lock } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { Playlist } from '@/types';
import type { FieldInputProps } from './form-field';

type PlaylistPickerInputProps = FieldInputProps<string[]> & {
  playlists: readonly Playlist[];
  /** Playlists that already hold the title: shown ticked, and they can't be picked again. */
  heldIds: ReadonlySet<string>;
};

/** A list of the person's playlists to tick, one or more. */
export const PlaylistPickerInput = ({ value = [], onChange, playlists, heldIds, disabled }: PlaylistPickerInputProps): ReactElement => {
  const toggle = (id: string): void => {
    onChange?.(value.includes(id) ? value.filter((picked) => picked !== id) : [...value, id]);
  };

  return (
    <GlassSurface style={styles.list}>
      {playlists.map((playlist, index) => {
        const held = heldIds.has(playlist.id);
        const checked = held || value.includes(playlist.id);
        const VisibilityIcon = playlist.visibility === 'public' ? Globe : Lock;
        const count = `${playlist.items.length} ${playlist.items.length === 1 ? 'title' : 'titles'}`;

        return (
          <PressableScale
            key={playlist.id}
            pressScale={MOTION.press.scale.card}
            accessibilityRole="checkbox"
            accessibilityState={{ checked, disabled: disabled || held }}
            accessibilityLabel={`${playlist.title}, ${count}${held ? ', already in it' : ''}`}
            disabled={disabled || held}
            onPress={() => toggle(playlist.id)}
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
                  {held ? `${count} · Already in it` : count}
                </AppText>
              </View>
            </View>
            <View style={[styles.box, checked && styles.boxChecked, held && styles.boxHeld]}>
              {checked ? <Check size={16} color={PALETTE.white} strokeWidth={3} /> : null}
            </View>
          </PressableScale>
        );
      })}
    </GlassSurface>
  );
};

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
