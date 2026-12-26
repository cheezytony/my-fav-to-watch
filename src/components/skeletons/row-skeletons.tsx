import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Skeleton, SkeletonGroup, SkeletonText } from '@/components/ui/skeleton';
import { COLORS, SIZES, SPACING } from '@/theme';

const POSTER_RATIO = SIZES.poster.ratio;

/** Stands in for a library row: a small poster, the title, the byline and the status chip. */
export const EntryRowSkeleton = (): ReactElement => (
  <View style={[styles.card, styles.row]}>
    <Skeleton width={56} height={56 * POSTER_RATIO} radius={SIZES.radius.sm} />
    <View style={styles.body}>
      <Skeleton width="70%" height={14} />
      <Skeleton width="45%" height={11} />
      <Skeleton width={84} height={18} radius={SIZES.radius.pill} style={styles.chip} />
    </View>
  </View>
);

/** Stands in for a playlist card (a wide cover) or a group card (a square badge). */
export const CardRowSkeleton = ({ media = 'cover' }: { media?: 'cover' | 'badge' }): ReactElement => (
  <View style={[styles.card, styles.row]}>
    {media === 'cover' ? <Skeleton width={120} height={104} radius={SIZES.radius.md} /> : <Skeleton width={52} height={52} radius={SIZES.radius.md} />}
    <View style={styles.body}>
      <Skeleton width="65%" height={15} />
      <Skeleton width="40%" height={11} />
    </View>
  </View>
);

/** Stands in for a row inside a list card: a person, a track, a notification or a passkey. */
export const ListRowSkeleton = ({ leading = 'poster', first = false }: { leading?: 'poster' | 'avatar' | 'none'; first?: boolean }): ReactElement => (
  <View style={[styles.listRow, !first && styles.divider]}>
    {leading === 'poster' ? <Skeleton width={40} height={40 * POSTER_RATIO} radius={SIZES.radius.sm} /> : null}
    {leading === 'avatar' ? <Skeleton circle size={SIZES.avatar.md} /> : null}
    <View style={styles.body}>
      <Skeleton width="60%" height={13} />
      <Skeleton width="35%" height={10} />
    </View>
  </View>
);

type ListSkeletonProps = {
  count?: number;
  row?: 'entry' | 'cover' | 'badge';
};

/** A column of card-shaped placeholders, for the tab lists. */
export const ListSkeleton = ({ count = 5, row = 'entry' }: ListSkeletonProps): ReactElement => (
  <View style={styles.list}>
    {Array.from({ length: count }, (_, index) =>
      row === 'entry' ? <EntryRowSkeleton key={index} /> : <CardRowSkeleton key={index} media={row === 'cover' ? 'cover' : 'badge'} />,
    )}
  </View>
);

/** Rows inside one glass card, like a tracklist, a member list or the notifications. */
export const ListCardSkeleton = ({ count = 4, leading = 'poster' }: { count?: number; leading?: 'poster' | 'avatar' | 'none' }): ReactElement => (
  <View style={styles.listCard}>
    {Array.from({ length: count }, (_, index) => (
      <ListRowSkeleton key={index} leading={leading} first={index === 0} />
    ))}
  </View>
);

/** A heading line with a list card under it. */
export const SectionSkeleton = ({ rows = 4, leading = 'poster' }: { rows?: number; leading?: 'poster' | 'avatar' | 'none' }): ReactElement => (
  <View style={styles.section}>
    <Skeleton width="38%" height={18} />
    <ListCardSkeleton count={rows} leading={leading} />
  </View>
);

type PosterGridSkeletonProps = {
  /** The width the grid has to fill. */
  width: number;
  columns?: number;
  count?: number;
};

/** Covers in a grid with a caption under each, for search results while they load. */
export const PosterGridSkeleton = ({ width, columns = 3, count = 6 }: PosterGridSkeletonProps): ReactElement => {
  const posterWidth = Math.floor((width - SPACING.md * (columns - 1)) / columns);

  return (
    <View style={styles.grid}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.gridItem, { width: posterWidth }]}>
          <Skeleton width={posterWidth - 6} height={(posterWidth - 6) * POSTER_RATIO} radius={SIZES.radius.md} />
          <Skeleton width="80%" height={11} />
        </View>
      ))}
    </View>
  );
};

const CHIP_WIDTHS = [96, 72, 110, 84];

/** A heading and a row of chips, for where-to-watch links or a title's people while they load. */
export const ChipRowSkeleton = ({ label }: { label: string }): ReactElement => (
  <SkeletonGroup label={label} style={styles.section}>
    <Skeleton width="40%" height={16} />
    <View style={styles.chips}>
      {CHIP_WIDTHS.map((width, index) => (
        <Skeleton key={index} width={width} height={SIZES.control.sm} radius={SIZES.radius.pill} />
      ))}
    </View>
  </SkeletonGroup>
);

/** Form fields: a label and a box each, then a wide button. */
export const FormSkeleton = ({ fields = 2 }: { fields?: number }): ReactElement => (
  <View style={styles.section}>
    {Array.from({ length: fields }, (_, index) => (
      <View key={index} style={styles.field}>
        <Skeleton width="28%" height={11} />
        <Skeleton height={SIZES.control.md} radius={SIZES.radius.md} />
      </View>
    ))}
    <Skeleton height={SIZES.control.lg} radius={SIZES.radius.pill} />
  </View>
);

/** Lines of placeholder text in a soft card, for a short block such as an invite code. */
export const BlockSkeleton = ({ lines = 3 }: { lines?: number }): ReactElement => (
  <View style={[styles.card, styles.block]}>
    <SkeletonText lines={lines} />
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md },
  body: { flex: 1, gap: SPACING.sm },
  chip: { marginTop: SPACING.xxs },
  list: { gap: SPACING.md },
  listCard: {
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border.glass,
    paddingHorizontal: SPACING.md,
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm, minHeight: 56 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  section: { gap: SPACING.md },
  field: { gap: SPACING.sm },
  block: { padding: SPACING.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  gridItem: { gap: SPACING.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});
