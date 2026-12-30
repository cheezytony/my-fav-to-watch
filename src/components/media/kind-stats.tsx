import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useContentFrame } from '@/components/layout/content-frame';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { KindCounts } from '@/types';
import { CATEGORIES, CATEGORY_META } from './kind-meta';

/**
 * Five counters: movies, shows, anime, albums, tracks. Anime films and shows count in their kind
 * too. Each shows a dash until the counts arrive, rather than a false 0. On bigger screens each
 * tile lays out sideways, with a bar of the kind's colour beside a larger number.
 */
export const KindStats = ({ stats }: { stats: KindCounts | undefined }): ReactElement => {
  const { layout } = useContentFrame();

  return (
    <View style={[styles.row, layout.wide && styles.wideRow]} accessibilityLabel="Library counts">
      {CATEGORIES.map((kind) => {
        const meta = CATEGORY_META[kind];
        const Icon = meta.icon;
        const count = stats ? String(stats[kind] ?? 0) : '–';

        if (layout.wide) {
          return (
            <GlassSurface key={kind} style={styles.wideTile}>
              <View style={[styles.bar, { backgroundColor: meta.color }]} />
              <View style={styles.wideText}>
                <AppText variant="title">{count}</AppText>
                <AppText variant="label" color={COLORS.text.secondary} numberOfLines={1}>
                  {meta.plural}
                </AppText>
              </View>
            </GlassSurface>
          );
        }

        return (
          <GlassSurface key={kind} style={styles.tile}>
            <Icon size={18} color={meta.color} strokeWidth={2.4} />
            <AppText variant="heading">{count}</AppText>
            <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
              {meta.plural}
            </AppText>
          </GlassSurface>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.sm },
  wideRow: { gap: SPACING.md },
  // Five tiles share a phone's width, so they keep their sides narrow.
  tile: { flex: 1, minWidth: 0, borderRadius: SIZES.radius.lg, paddingVertical: SPACING.md, paddingHorizontal: SPACING.sm, gap: 2 },
  wideTile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    borderRadius: SIZES.radius.xl,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
  },
  bar: { width: 10, height: 36, borderRadius: SIZES.radius.pill },
  wideText: { flex: 1, minWidth: 0 },
});
