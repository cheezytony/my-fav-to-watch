import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { KindCounts } from '@/types';
import { CATEGORIES, CATEGORY_META } from './kind-meta';

/**
 * Five counters: movies, shows, anime, albums, tracks. Anime films and shows count in their kind
 * too. Each shows a dash until the counts arrive, rather than a false 0.
 */
export const KindStats = ({ stats }: { stats: KindCounts | undefined }): ReactElement => (
  <View style={styles.row}>
    {CATEGORIES.map((kind) => {
      const meta = CATEGORY_META[kind];
      const Icon = meta.icon;

      return (
        <GlassSurface key={kind} style={styles.tile}>
          <Icon size={18} color={meta.color} strokeWidth={2.4} />
          <AppText variant="heading">{stats ? String(stats[kind] ?? 0) : '–'}</AppText>
          <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
            {meta.plural}
          </AppText>
        </GlassSurface>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.sm },
  // Five tiles share a phone's width, so they keep their sides narrow.
  tile: { flex: 1, minWidth: 0, borderRadius: SIZES.radius.lg, paddingVertical: SPACING.md, paddingHorizontal: SPACING.sm, gap: 2 },
});
