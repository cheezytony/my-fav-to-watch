import { router } from 'expo-router';
import { BellRing } from 'lucide-react-native';
import { type ReactElement, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { BouquetIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Avatar } from '@/components/media/avatar';
import { Poster } from '@/components/media/poster';
import { RatingStars } from '@/components/media/rating-stars';
import { Stagger } from '@/components/motion/stagger';
import { PushCard } from '@/components/schedule/push-card';
import { ListCardSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Segmented } from '@/components/ui/segmented';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { moreTitles, subscribeButtonLabel, targetName, timeAgo } from '@/features/updates/updates';
import { useMarkUpdatesSeen, useSetSubscription, useSubscriptions, useUpdates } from '@/hooks/api/use-updates';
import { useOpenTitle } from '@/hooks/use-open-title';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { Subscription, UpdateStory } from '@/types';

type Tab = 'updates' | 'subscribed';

const POSTER_WIDTH = 56;

const goTo = (link: string): void => router.push(link as Parameters<typeof router.push>[0]);

const StoryCard = ({ story }: { story: UpdateStory }): ReactElement => {
  const openTitle = useOpenTitle();
  const more = moreTitles(story);
  const rated = story.kind === 'rated' && story.items.length === 1 ? story.items[0].rating : null;

  return (
    <GlassSurface style={styles.card}>
      <PressableScale
        pressScale={MOTION.press.scale.card}
        accessibilityRole="link"
        accessibilityLabel={`${story.text}. Open ${targetName(story.target.type, story.target.name)}`}
        onPress={() => goTo(story.subject?.link ?? story.target.link)}
        style={({ pressed }) => [styles.storyHead, pressed && styles.pressed]}
      >
        <Avatar user={story.actor} size={36} />
        <View style={styles.body}>
          <AppText variant="bodyStrong">{story.text}</AppText>
          {rated ? <RatingStars value={rated} size={14} /> : null}
          <AppText variant="caption" color={COLORS.text.muted}>
            {`${timeAgo(story.at)} · ${targetName(story.target.type, story.target.name)}`}
          </AppText>
        </View>
        {story.unread ? <View style={styles.dot} accessibilityLabel="New" /> : null}
      </PressableScale>
      {story.items.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.posters}>
          {story.items.map(({ item }) => (
            <PressableScale
              key={item.id}
              pressScale={MOTION.press.scale.card}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title}`}
              onPress={() => openTitle(item)}
            >
              <Poster item={item} width={POSTER_WIDTH} />
            </PressableScale>
          ))}
          {more > 0 ? (
            <View style={styles.more}>
              <AppText variant="label" color={COLORS.text.secondary}>{`+${more}`}</AppText>
            </View>
          ) : null}
        </ScrollView>
      ) : null}
    </GlassSurface>
  );
};

const SubscriptionRow = ({ subscription }: { subscription: Subscription }): ReactElement => {
  const setSubscription = useSetSubscription();
  const { target } = subscription;
  const kind = { playlist: 'Playlist', group: 'Group', library: `Library · @${target.handle ?? ''}` }[target.type];

  return (
    <GlassSurface style={styles.row}>
      <PressableScale
        pressScale={MOTION.press.scale.card}
        accessibilityRole="link"
        accessibilityLabel={`Open ${targetName(target.type, target.name)}`}
        onPress={() => goTo(target.link)}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
      >
        <Avatar user={{ name: target.name, avatarPalette: target.palette }} size={36} />
        <View style={styles.body}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {targetName(target.type, target.name)}
          </AppText>
          <AppText variant="caption" color={COLORS.text.muted}>
            {kind}
          </AppText>
        </View>
      </PressableScale>
      <IconButton
        label={subscribeButtonLabel(target.type, true)}
        tone="dark"
        icon={<BellRing size={18} color={COLORS.text.inverse} />}
        onPress={() => setSubscription.mutate({ type: target.type, id: target.id, name: target.name, subscribed: false })}
      />
    </GlassSurface>
  );
};

const UpdatesScreen = (): ReactElement => {
  const [tab, setTab] = useState<Tab>('updates');
  const updates = useUpdates();
  const subscriptions = useSubscriptions();
  const markSeen = useMarkUpdatesSeen();
  const marked = useRef(false);
  const stories = updates.data?.data ?? [];
  const followed = subscriptions.data?.data ?? [];

  // Opening the feed clears the badge once per visit; the dots stay until the next one.
  useEffect(() => {
    if (updates.isSuccess && !marked.current) {
      marked.current = true;
      markSeen.mutate();
    }
  }, [updates.isSuccess, markSeen]);

  const empty = (
    <EmptyState
      illustration={<BouquetIllustration size={150} />}
      title={followed.length === 0 ? 'Nothing followed yet' : 'All quiet'}
      body={
        followed.length === 0
          ? 'Tap the bell on a playlist, a group or a friend’s profile, and what changes there shows up here.'
          : 'When titles are added, people join or friends finish something, you’ll see it here.'
      }
    />
  );

  return (
    <Screen header={<ScreenHeader back title="Updates" />} refresh={[QUERY_KEYS.updates.all]}>
      <Stagger style={styles.stack}>
        <Segmented<Tab>
          accessibilityLabel="Updates section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'updates', label: 'Updates' },
            { value: 'subscribed', label: `Subscribed (${followed.length})` },
          ]}
        />
        {followed.length > 0 ? <PushCard purpose="updates" /> : null}
        {tab === 'updates' ? (
          <>
            {updates.isLoading ? (
              <SkeletonGroup label="Loading updates">
                <ListCardSkeleton count={4} leading="avatar" />
              </SkeletonGroup>
            ) : null}
            {updates.isError && !updates.data ? <ErrorState message={updates.error.message} onRetry={() => void updates.refetch()} /> : null}
            {updates.isSuccess && stories.length === 0 && !subscriptions.isLoading ? empty : null}
            {stories.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </>
        ) : (
          <>
            {subscriptions.isLoading ? (
              <SkeletonGroup label="Loading subscriptions">
                <ListCardSkeleton count={3} leading="avatar" />
              </SkeletonGroup>
            ) : null}
            {subscriptions.isError && !subscriptions.data ? (
              <ErrorState message={subscriptions.error.message} onRetry={() => void subscriptions.refetch()} />
            ) : null}
            {subscriptions.isSuccess && followed.length === 0 ? empty : null}
            {followed.map((subscription) => (
              <SubscriptionRow key={`${subscription.target.type}:${subscription.target.id}`} subscription={subscription} />
            ))}
          </>
        )}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  card: { padding: SPACING.md, gap: SPACING.sm, borderRadius: SIZES.radius.md },
  storyHead: { flexDirection: 'row', gap: SPACING.md, alignItems: 'flex-start' },
  body: { flex: 1, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: COLORS.action.activeAlt },
  posters: { gap: SPACING.sm, paddingLeft: 36 + SPACING.md, alignItems: 'center' },
  more: { width: POSTER_WIDTH, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, paddingLeft: SPACING.md, borderRadius: SIZES.radius.md },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  pressed: { opacity: 0.8 },
});

export default withSignedInUser(UpdatesScreen);
