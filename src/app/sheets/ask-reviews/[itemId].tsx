import { router, useLocalSearchParams } from 'expo-router';
import { UserPlus, Users } from 'lucide-react-native';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { SheetContainer } from '@/components/layout/sheet-container';
import { Avatar } from '@/components/media/avatar';
import { ListCardSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PickMark } from '@/components/ui/pick-mark';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useAskForReviews, useFriends, useItemReviews } from '@/hooks/api/use-reviews';
import { useKnownItem } from '@/hooks/use-known-item';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import { askButtonLabel, type FriendAskState, friendAskRows } from '@/features/reviews/reviews';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

const STATE_NOTE: Record<FriendAskState, string | undefined> = {
  open: undefined,
  asked: 'Asked, waiting on their review',
  reviewed: 'Reviewed it already',
};

/**
 * Picks friends to ask what they thought of a title. Friends who reviewed it, or were asked
 * already, show as such and can't be picked. Each friend asked gets a notification.
 */
const AskReviewsSheet = (): ReactElement => {
  const { itemId = '' } = useLocalSearchParams<{ itemId: string }>();
  const item = useKnownItem(itemId);
  const friends = useFriends();
  const reviews = useItemReviews(itemId);
  const ask = useAskForReviews();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const rows = useMemo(() => friendAskRows(friends.data?.data ?? [], reviews.data?.data), [friends.data, reviews.data]);

  const toggle = (id: string): void => {
    setPicked((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  };

  const invite = (): void => router.push({ pathname: '/sheets/invite', params: { type: 'friend' } });

  const send = (): void => {
    ask.mutate({ itemId, userIds: [...picked] }, { onSuccess: () => router.back() });
  };

  return (
    <SheetContainer snapPoints={SHEET_SNAPS.askReviews} title="Ask friends for a review" subtitle={item?.title}>
      <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {friends.isLoading ? (
          <SkeletonGroup label="Loading your friends">
            <ListCardSkeleton count={4} leading="none" />
          </SkeletonGroup>
        ) : null}
        {friends.isError ? <ErrorState message={friends.error.message} onRetry={() => void friends.refetch()} /> : null}
        {friends.isSuccess && rows.length === 0 ? (
          <EmptyState
            illustration={<Users size={56} color={COLORS.text.muted} />}
            title="No friends to ask yet"
            body="Invite a friend, even one who isn’t on My Fav to Watch yet. Once they join, you can ask them here."
            action={<Button label="Invite a friend" tone="positive" size="md" icon={<UserPlus size={18} color={COLORS.text.onColor} />} onPress={invite} />}
          />
        ) : null}
        {rows.length > 0 ? (
          <>
            <AppText variant="caption" color={COLORS.text.secondary}>
              Friends are people you invited or who invited you, and people you share a playlist or group with. Each one you ask gets a notification.
            </AppText>
            <GlassSurface style={styles.list}>
              {rows.map(({ friend, state }, index) => {
                const open = state === 'open';
                const isPicked = picked.has(friend.id);
                const note = STATE_NOTE[state];

                return (
                  <PressableScale
                    key={friend.id}
                    pressScale={MOTION.press.scale.card}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isPicked, disabled: !open }}
                    accessibilityLabel={note ? `${friend.name}, ${note}` : friend.name}
                    disabled={!open}
                    onPress={() => toggle(friend.id)}
                    style={({ pressed }) => [styles.row, index > 0 && styles.divider, !open && styles.muted, pressed && styles.pressed]}
                  >
                    <Avatar user={friend} size={36} />
                    <View style={styles.body}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {friend.name}
                      </AppText>
                      <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                        {note ?? `@${friend.handle}`}
                      </AppText>
                    </View>
                    {open ? <PickMark picked={isPicked} /> : null}
                  </PressableScale>
                );
              })}
            </GlassSurface>
            {ask.error ? (
              <AppText variant="caption" color={COLORS.action.danger} align="center" accessibilityLiveRegion="polite">
                {ask.error.message}
              </AppText>
            ) : null}
            <Button label={askButtonLabel(picked.size)} tone="positive" size="md" disabled={picked.size === 0} loading={ask.isPending} onPress={send} />
            <Button label="Invite a friend" tone="light" size="md" icon={<UserPlus size={18} color={COLORS.text.primary} />} onPress={invite} />
            <Button label="Cancel" tone="negative" size="md" onPress={() => router.back()} />
          </>
        ) : null}
      </Transition.ScrollView>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.md, paddingBottom: SPACING.md },
  list: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  body: { flex: 1 },
  muted: { opacity: 0.6 },
  pressed: { opacity: 0.7 },
});

export default withSignedInUser(AskReviewsSheet);
