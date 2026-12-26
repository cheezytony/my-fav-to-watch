import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Skeleton, SkeletonGroup, SkeletonText } from '@/components/ui/skeleton';
import { COLORS, SIZES, SPACING } from '@/theme';
import { ListSkeleton, SectionSkeleton } from './row-skeletons';

/** The coloured card at the top of a playlist or group, then its rows. */
export const HeroPageSkeleton = ({ label, row = 'entry' }: { label: string; row?: 'entry' | 'avatar' }): ReactElement => (
  <SkeletonGroup label={label} style={styles.stack}>
    <View style={styles.hero}>
      <Skeleton width="30%" height={11} />
      <Skeleton width="75%" height={28} radius={SIZES.radius.md} />
      <SkeletonText lines={2} />
    </View>
    <Skeleton height={SIZES.control.md} radius={SIZES.radius.pill} />
    {row === 'entry' ? <ListSkeleton count={4} /> : <SectionSkeleton rows={4} leading="avatar" />}
  </SkeletonGroup>
);

/** A title's page: the poster beside its name and credits, the two add buttons, then a list. */
export const TitlePageSkeleton = ({ label }: { label: string }): ReactElement => (
  <SkeletonGroup label={label} style={styles.stack}>
    <View style={styles.head}>
      <Skeleton width={SIZES.poster.width} height={SIZES.poster.width * SIZES.poster.ratio} radius={SIZES.radius.md} />
      <View style={styles.headText}>
        <Skeleton width="85%" height={22} radius={SIZES.radius.md} />
        <Skeleton width="60%" height={13} />
        <Skeleton width="45%" height={11} />
      </View>
    </View>
    <Skeleton height={SIZES.control.md} radius={SIZES.radius.pill} />
    <Skeleton height={SIZES.control.md} radius={SIZES.radius.pill} />
    <SectionSkeleton rows={5} leading="none" />
  </SkeletonGroup>
);

/** A person's or an artist's page: a round photo with their name, then their credits. */
export const PersonPageSkeleton = ({ label }: { label: string }): ReactElement => (
  <SkeletonGroup label={label} style={styles.stack}>
    <View style={styles.head}>
      <Skeleton circle size={SIZES.avatar.xl} />
      <View style={styles.headText}>
        <Skeleton width="70%" height={22} radius={SIZES.radius.md} />
        <Skeleton width="45%" height={12} />
      </View>
    </View>
    <SectionSkeleton rows={4} />
    <SectionSkeleton rows={3} />
  </SkeletonGroup>
);

/** A profile: the glass card with the photo and names, then a grid of posters. */
export const ProfileSkeleton = ({ label }: { label: string }): ReactElement => (
  <SkeletonGroup label={label} style={styles.stack}>
    <View style={[styles.card, styles.profile]}>
      <Skeleton circle size={84} />
      <Skeleton width="50%" height={20} radius={SIZES.radius.md} />
      <Skeleton width="30%" height={12} />
      <View style={styles.chips}>
        <Skeleton width={64} height={24} radius={SIZES.radius.pill} />
        <Skeleton width={80} height={24} radius={SIZES.radius.pill} />
        <Skeleton width={56} height={24} radius={SIZES.radius.pill} />
      </View>
    </View>
    <Skeleton width="35%" height={18} />
    <View style={styles.grid}>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} width="30%" height={140} radius={SIZES.radius.md} />
      ))}
    </View>
  </SkeletonGroup>
);

/** A tab's list while it loads. */
export const TabListSkeleton = ({ label, row = 'entry', count = 5 }: { label: string; row?: 'entry' | 'cover' | 'badge'; count?: number }): ReactElement => (
  <SkeletonGroup label={label}>
    <ListSkeleton row={row} count={count} />
  </SkeletonGroup>
);

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  hero: { borderRadius: SIZES.radius.xl, padding: SPACING.xl, gap: SPACING.md, backgroundColor: COLORS.bg.skeleton },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  headText: { flex: 1, gap: SPACING.sm },
  card: {
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  profile: { alignItems: 'center', gap: SPACING.sm, padding: SPACING.xl },
  chips: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: SPACING.md },
});
