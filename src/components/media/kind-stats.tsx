import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { KindCounts, MediaKind } from '@/types';
import { KIND_META } from './kind-meta';

const ORDER: MediaKind[] = ['movie', 'show', 'album', 'track'];

/** Four counters: movies, shows, albums, tracks. Each shows a dash until the counts arrive, rather than a false 0. */
export const KindStats = ({ stats }: { stats: KindCounts | undefined }): ReactElement => (
  <View style={styles.row}>
    {ORDER.map((kind) => {
      const meta = KIND_META[kind];
      const Icon = meta.icon;

      return (
        <GlassSurface key={kind} style={styles.tile}>
          <Icon size={18} color={meta.color} strokeWidth={2.4} />
          <AppText variant="heading">{stats ? String(stats[kind]) : '–'}</AppText>
          <AppText variant="caption" color={COLORS.text.secondary}>
            {meta.plural}
          </AppText>
        </GlassSurface>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.sm },
  tile: { flex: 1, borderRadius: SIZES.radius.lg, padding: SPACING.md, gap: 2 },
});
