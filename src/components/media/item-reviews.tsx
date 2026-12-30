import { router } from 'expo-router';
import { Lock, MessageSquarePlus, PenLine } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { rememberItems } from '@/api/item-memory';
import { Avatar } from '@/components/media/avatar';
import { statusLabel } from '@/components/media/kind-meta';
import { RatingStars } from '@/components/media/rating-stars';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ChipRow } from '@/components/ui/chip-row';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useSheets } from '@/context/sheet-context';
import { useAddEntries } from '@/hooks/api/use-library';
import { useDropReviewRequest, useFriends, useItemReviews } from '@/hooks/api/use-reviews';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { ItemReviews as ItemReviewsData, MediaItem, Review, ReviewRequest } from '@/types';
import { firstName, reviewByline, reviewsHint } from '@/features/reviews/reviews';

type ItemReviewsProps = {
  item: MediaItem;
  /**
   * Shown inside the title's own library sheet, where the rating and note fields are the person's
   * review: their own card and the write button are left out.
   */
  inEntrySheet?: boolean;
};

const openProfile = (handle: string): void => {
  router.push({ pathname: '/u/[handle]', params: { handle } });
};

const ReviewCard = ({ reviews, review, item, first }: { reviews: ItemReviewsData; review: Review; item: MediaItem; first: boolean }): ReactElement => {
  const isMine = reviews.mine?.entryId === review.entryId;

  return (
    <PressableScale
      pressScale={MOTION.press.scale.card}
      accessibilityRole="button"
      accessibilityLabel={isMine ? 'Your review' : `${review.user.name}’s review, open their profile`}
      onPress={() => (isMine ? router.push({ pathname: '/sheets/entry/[id]', params: { id: review.entryId } }) : openProfile(review.user.handle))}
      style={({ pressed }) => [styles.card, !first && styles.divider, pressed && styles.pressed]}
    >
      <Avatar user={review.user} size={36} />
      <View style={styles.cardBody}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {reviewByline(reviews, review)}
        </AppText>
        <View style={styles.cardMeta}>
          {review.rating > 0 ? <RatingStars value={review.rating} size={12} /> : null}
          <AppText variant="caption" color={COLORS.text.secondary}>
            {statusLabel(review.status, item.kind)}
          </AppText>
        </View>
        {review.note ? <AppText variant="body">{review.note}</AppText> : null}
        {isMine && !review.isPublic ? (
          <View style={styles.privateLine}>
            <Lock size={12} color={COLORS.text.muted} />
            <AppText variant="caption" color={COLORS.text.muted}>
              Only you can see this. Turn on Show on profile to share it.
            </AppText>
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
};

/** One avatar chip per person, for the chip rows. */
const personChip = (request: ReviewRequest, onPress: () => void, suffix = ''): ReactElement => (
  <Chip key={request.id} label={`${firstName(request.user)}${suffix}`} icon={<Avatar user={request.user} size={20} />} onPress={onPress} />
);

/**
 * A title's reviews among friends: chips for who reviewed it, whose review is still awaited, and who
 * asked for the viewer's; then each review, the viewer's own first. Friends are the people who share
 * a playlist or group with the viewer, or met them through a friend invite. A review is the rating and note on a library entry, so
 * writing one opens the title's library sheet, adding the title first if it isn't there yet.
 */
export const ItemReviews = ({ item, inEntrySheet = false }: ItemReviewsProps): ReactElement | null => {
  const reviews = useItemReviews(item.id);
  const friends = useFriends();
  const drop = useDropReviewRequest();
  const add = useAddEntries();
  const { confirm } = useSheets();
  const data = reviews.data?.data;
  const friendCount = friends.data?.data.length ?? 0;

  const openAsk = (): void => {
    rememberItems([item]);
    router.push({ pathname: '/sheets/ask-reviews/[itemId]', params: { itemId: item.id } });
  };

  const writeReview = (): void => {
    if (data?.myEntryId) {
      router.push({ pathname: '/sheets/entry/[id]', params: { id: data.myEntryId } });

      return;
    }

    rememberItems([item]);
    // A review lives on the library entry, so the title goes in first, unwatched and public.
    add.mutate(
      { itemIds: [item.id], rating: 0, note: '', isPublic: true },
      {
        onSuccess: (outcome) => {
          const entry = outcome.added[0];

          if (entry) {
            router.push({ pathname: '/sheets/entry/[id]', params: { id: entry.id } });
          }
        },
      },
    );
  };

  const cancelAsk = async (request: ReviewRequest): Promise<void> => {
    const yes = await confirm({
      title: `Stop waiting on ${firstName(request.user)}?`,
      message: `This takes back your ask for ${firstName(request.user)}’s review of ${item.title}. You can ask again later.`,
      confirmLabel: 'Take back ask',
      cancelLabel: 'Keep waiting',
      tone: 'danger',
    });

    if (yes) {
      drop.mutate({ id: request.id, itemId: item.id });
    }
  };

  const askButton = (
    <Button
      label="Ask friends"
      tone="light"
      size="md"
      icon={<MessageSquarePlus size={16} color={COLORS.text.primary} />}
      disabled={friendCount === 0}
      accessibilityHint={friendCount === 0 ? 'Share a playlist or group with someone first' : undefined}
      onPress={openAsk}
    />
  );

  if (reviews.isLoading) {
    return (
      <View style={styles.stack}>
        <SectionTitle title="Reviews" />
        <SkeletonGroup label="Loading reviews" style={styles.stack}>
          <Skeleton width="60%" height={32} radius={SIZES.radius.pill} />
          <Skeleton width="100%" height={64} radius={SIZES.radius.lg} />
        </SkeletonGroup>
      </View>
    );
  }

  if (!data) {
    return reviews.isError ? (
      <View style={styles.stack}>
        <SectionTitle title="Reviews" />
        <AppText variant="caption" color={COLORS.text.secondary}>
          {`We couldn’t load reviews. ${reviews.error.message}`}
        </AppText>
        <Button label="Try again" tone="light" size="md" onPress={() => void reviews.refetch()} />
      </View>
    ) : null;
  }

  const cards = [...(data.mine && !inEntrySheet ? [data.mine] : []), ...data.friends];
  const hint = reviewsHint(data, friendCount);

  return (
    <View style={styles.stack}>
      <SectionTitle title="Reviews" />

      {data.friends.length > 0 ? (
        <ChipRow label="Friends who reviewed">
          {data.friends.map((review) => (
            <Chip
              key={review.entryId}
              label={review.rating > 0 ? `${firstName(review.user)} · ${review.rating}★` : firstName(review.user)}
              icon={<Avatar user={review.user} size={20} />}
              onPress={() => openProfile(review.user.handle)}
            />
          ))}
        </ChipRow>
      ) : null}

      {data.pending.length > 0 ? (
        <ChipRow label="Waiting on (tap one to take back the ask)">{data.pending.map((request) => personChip(request, () => void cancelAsk(request)))}</ChipRow>
      ) : null}

      {data.askedOfMe.length > 0 ? (
        <ChipRow label="Asked for your review">
          {data.askedOfMe.map((request) => personChip(request, writeReview, inEntrySheet ? '' : ' · reply'))}
        </ChipRow>
      ) : null}

      {data.askedOfMe.length > 0 && inEntrySheet ? (
        <AppText variant="caption" color={COLORS.text.secondary}>
          Rate it or leave a note above and save, with Show on profile on, and they’ll see your review.
        </AppText>
      ) : null}

      {hint ? (
        <AppText variant="caption" color={COLORS.text.secondary}>
          {hint}
        </AppText>
      ) : null}

      {cards.length > 0 ? (
        <GlassSurface style={styles.cards}>
          {cards.map((review, index) => (
            <ReviewCard key={review.entryId} reviews={data} review={review} item={item} first={index === 0} />
          ))}
        </GlassSurface>
      ) : null}

      <View style={styles.actions}>
        {inEntrySheet ? null : (
          <Button
            label={data.mine ? 'Edit your review' : 'Write a review'}
            tone="negative"
            size="md"
            loading={add.isPending}
            icon={<PenLine size={16} color={COLORS.action.onNegative} />}
            onPress={writeReview}
          />
        )}
        {askButton}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.sm },
  cards: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  card: { flexDirection: 'row', gap: SPACING.md, paddingVertical: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  pressed: { opacity: 0.7 },
  cardBody: { flex: 1, gap: SPACING.xxs },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  privateLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});
