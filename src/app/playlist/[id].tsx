import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, Share2, X } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AvatarStack } from '@/components/media/avatar';
import { ListControls } from '@/components/media/list-controls';
import { itemByline, KIND_META } from '@/components/media/kind-meta';
import { Poster } from '@/components/media/poster';
import { DetailHero } from '@/components/shared/detail-hero';
import { MemberList } from '@/components/shared/member-list';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useLeavePlaylist, usePlaylist, useRemoveFromPlaylist, useReorderPlaylist, useUpdatePlaylist } from '@/hooks/api/use-playlists';
import { moveItem, rankLabel } from '@/features/playlists/move-item';
import { removePlaylistItemConfirm } from '@/features/playlists/remove-item';
import { applyListQuery, defaultQuery, facetsOf, hasListFilters, isRankedView, type ListQuery, type ListRow, PLAYLIST_SORTS } from '@/features/lists/list-query';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { MediaItem, Visibility } from '@/types';
import { useOpenTitle } from '@/hooks/use-open-title';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { playlistLink } from '@/features/invites/invite-links';

const PlaylistScreen = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const user = useCurrentUser();
  const { confirm, notify } = useSheets();
  const playlist = usePlaylist(id);
  const update = useUpdatePlaylist();
  const removeItem = useRemoveFromPlaylist();
  const isRemoving = (itemId: string): boolean => removeItem.isPending && removeItem.variables?.itemId === itemId;
  const leave = useLeavePlaylist();
  const reorder = useReorderPlaylist();
  const openTitle = useOpenTitle();
  const [query, setQuery] = useState<ListQuery>(() => defaultQuery('rank'));

  if (playlist.isLoading) {
    return <Screen header={<ScreenHeader back />}>{<LoadingState label="Loading playlist" />}</Screen>;
  }

  if (playlist.isError || !playlist.data) {
    return (
      <Screen header={<ScreenHeader back />}>
        <ErrorState message={playlist.error?.message ?? 'We couldn’t open this playlist.'} onRetry={() => void playlist.refetch()} />
      </Screen>
    );
  }

  const data = playlist.data.data;
  const isOwner = data.owner.id === user.id;
  const isMember = data.members.some((member) => member.id === user.id);
  const rows: ListRow[] = data.items.map((item, index) => ({
    item,
    rank: index,
    addedAt: data.itemDetails?.[item.id]?.addedAt ?? data.updatedAt,
    rating: data.itemDetails?.[item.id]?.myRating ?? 0,
  }));
  const shown = applyListQuery(rows, query);
  const ranked = isRankedView(query);
  const canMove = isMember && data.items.length > 1;

  const onLeave = async (): Promise<void> => {
    const yes = await confirm({
      title: isOwner ? `Delete “${data.title}”?` : `Leave “${data.title}”?`,
      message: isOwner
        ? 'Everyone in it loses the playlist too. This can’t be undone.'
        : 'You can join again later with the invite code.',
      confirmLabel: isOwner ? 'Delete playlist' : 'Leave playlist',
      cancelLabel: 'Keep it',
      tone: 'danger',
    });

    if (!yes) {
      return;
    }

    try {
      await leave.mutateAsync(data.id);

      const notice = { title: isOwner ? 'Playlist deleted' : 'You left the playlist', tone: 'info' } as const;

      // With somewhere to go back to, the notice takes this screen's place; opened from a link, go to the list first.
      if (router.canGoBack()) {
        notify(notice, { closeCurrent: true });
      } else {
        router.replace('/playlists');
        notify(notice);
      }
    } catch (error) {
      notify({ title: 'That didn’t work', body: (error as Error).message, tone: 'error' });
    }
  };

  const onShareLink = async (): Promise<void> => {
    try {
      const url = playlistLink(data.id);

      await Share.share({ message: `“${data.title}” on My Fav to Watch: ${url}`, url });
    } catch {
      notify({ title: 'Couldn’t open sharing', body: playlistLink(data.id), tone: 'info' });
    }
  };

  const onRemoveItem = async (item: MediaItem): Promise<void> => {
    const yes = await confirm(removePlaylistItemConfirm(item.title, data.title, data.members.length));

    if (!yes) {
      return;
    }

    removeItem.mutate(
      { id: data.id, itemId: item.id },
      { onError: (error) => notify({ title: 'Couldn’t remove that', body: error.message, tone: 'error' }) },
    );
  };

  const onMove = (from: number, to: number): void => {
    const itemIds = moveItem(
      data.items.map((item) => item.id),
      from,
      to,
    );

    reorder.mutate(
      { id: data.id, itemIds },
      { onError: (error) => notify({ title: 'Couldn’t save the new order', body: error.message, tone: 'error' }) },
    );
  };

  const onVisibility = async (visibility: Visibility): Promise<void> => {
    try {
      await update.mutateAsync({ id: data.id, visibility });
      notify({ title: visibility === 'public' ? 'Playlist is public' : 'Playlist is private', body: visibility === 'public' ? 'It shows on your profile.' : 'Only members can see it.', tone: 'success' });
    } catch (error) {
      notify({ title: 'Couldn’t change that', body: (error as Error).message, tone: 'error' });
    }
  };

  return (
    <Screen mesh="sunrise" header={<ScreenHeader back />}>
      <View style={styles.stack}>
        <DetailHero
          eyebrow={`Playlist by ${data.owner.name}`}
          title={data.title}
          description={data.description}
          visibility={data.visibility}
          palette={data.palette}
          footer={
            <View style={styles.heroFooter}>
              <AvatarStack users={data.members} size={30} />
              <AppText variant="caption" color={COLORS.text.inverse}>
                {`${data.members.length} ${data.members.length === 1 ? 'member' : 'members'} · ${data.items.length} titles`}
              </AppText>
            </View>
          }
        />

        {isMember ? (
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button
                label="Share & invite"
                icon={<Share2 size={18} color={COLORS.text.inverse} />}
                tone="positive"
                size="md"
                onPress={() => router.push({ pathname: '/sheets/invite', params: { type: 'playlist', id: data.id } })} />
            </View>
            <View style={styles.flex}>
              <Button label="Add titles" tone="light" size="md" onPress={() => router.push({ pathname: '/sheets/add-to-playlist/[id]', params: { id: data.id } })} />
            </View>
          </View>
        ) : (
          <View style={styles.stack}>
            <GlassSurface style={styles.note}>
              <AppText variant="body" color={COLORS.text.secondary}>
                This is a public playlist. Ask a member for the invite code to join and add titles.
              </AppText>
            </GlassSurface>
            <Button label="Share link" icon={<Share2 size={18} color={COLORS.text.primary} />} tone="light" size="md" onPress={() => void onShareLink()} />
          </View>
        )}

        {isOwner ? (
          <Segmented<Visibility>
            accessibilityLabel="Who can see this playlist"
            value={data.visibility}
            pendingValue={update.isPending ? (update.variables?.visibility ?? null) : null}
            onChange={(next) => void onVisibility(next)}
            options={[
              { value: 'private', label: 'Private' },
              { value: 'public', label: 'Public' },
            ]}
          />
        ) : null}

        <SectionTitle title="Titles" />
        {data.items.length > 1 ? (
          <ListControls
            query={query}
            onQuery={setQuery}
            sorts={PLAYLIST_SORTS}
            rows={['kind', 'rating', 'year', 'genre', 'country']}
            facets={facetsOf(data.items)}
            subject="playlist"
            ratingName="Your rating"
          />
        ) : null}
        {canMove && !ranked ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {hasListFilters(query.filters)
              ? `Showing ${shown.length} of ${data.items.length}. To move titles, clear the filters and sort by Rank, #1 first.`
              : 'To move titles, sort by Rank, #1 first.'}
          </AppText>
        ) : null}
        {data.items.length === 0 ? (
          <EmptyState illustration={<CassetteIllustration size={160} />} title="Nothing here yet" body="Add movies, shows or music for everyone in the playlist." />
        ) : shown.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={160} />}
            title="Nothing matches"
            body="No title in this playlist fits every filter you picked."
            action={<Button label="Clear filters" tone="light" fullWidth={false} onPress={() => setQuery({ ...query, filters: {} })} />}
          />
        ) : (
          <GlassSurface style={styles.list}>
            {shown.map(({ item, rank }, position) => {
              const meta = KIND_META[item.kind];
              const index = rank;

              return (
                <View key={item.id} style={[styles.itemRow, position > 0 && styles.divider]}>
                  <AppText variant="bodyStrong" color={index < 3 ? COLORS.text.primary : COLORS.text.muted} style={styles.rank} accessibilityLabel={`Number ${index + 1}`}>
                    {rankLabel(index)}
                  </AppText>
                  <PressableScale
                    pressScale={MOTION.press.scale.card}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.title}. Open`}
                    style={styles.itemMain}
                    onPress={() => openTitle(item)}
                  >
                    <Poster item={item} width={44} />
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {item.title}
                      </AppText>
                      <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                        {itemByline(item)}
                      </AppText>
                      <AppText variant="caption" color={COLORS.text.muted} numberOfLines={1}>
                        {`${meta.label} · ${item.year}`}
                      </AppText>
                    </View>
                  </PressableScale>
                  {canMove && ranked ? (
                    <View style={styles.moves}>
                      <PressableScale
                        pressScale={MOTION.press.scale.card}
                        accessibilityRole="button"
                        accessibilityLabel={index > 0 ? `Move ${item.title} up to number ${index}` : `${item.title} is number 1`}
                        accessibilityState={{ disabled: index === 0 }}
                        disabled={index === 0}
                        hitSlop={6}
                        onPress={() => onMove(index, index - 1)}
                        style={[styles.move, index === 0 && styles.moveOff]}
                      >
                        <ChevronUp size={16} color={COLORS.text.secondary} />
                      </PressableScale>
                      <PressableScale
                        pressScale={MOTION.press.scale.card}
                        accessibilityRole="button"
                        accessibilityLabel={index < data.items.length - 1 ? `Move ${item.title} down to number ${index + 2}` : `${item.title} is last`}
                        accessibilityState={{ disabled: index === data.items.length - 1 }}
                        disabled={index === data.items.length - 1}
                        hitSlop={6}
                        onPress={() => onMove(index, index + 1)}
                        style={[styles.move, index === data.items.length - 1 && styles.moveOff]}
                      >
                        <ChevronDown size={16} color={COLORS.text.secondary} />
                      </PressableScale>
                    </View>
                  ) : null}
                  {isMember ? (
                    <PressableScale
                      pressScale={MOTION.press.scale.card}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${item.title} from the playlist`}
                      hitSlop={10}
                      accessibilityState={{ busy: isRemoving(item.id), disabled: isRemoving(item.id) }}
                      disabled={isRemoving(item.id)}
                      onPress={() => void onRemoveItem(item)}
                      style={styles.remove}
                    >
                      {isRemoving(item.id) ? <ActivityIndicator size="small" color={COLORS.text.muted} /> : <X size={16} color={COLORS.text.muted} />}
                    </PressableScale>
                  ) : null}
                </View>
              );
            })}
          </GlassSurface>
        )}

        <SectionTitle title="Members" />
        <MemberList members={data.members} ownerId={data.owner.id} />

        {isMember ? <Button label={isOwner ? 'Delete playlist' : 'Leave playlist'} tone="negative" loading={leave.isPending} onPress={() => void onLeave()} /> : null}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  heroFooter: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.sm },
  actions: { flexDirection: 'row', gap: SPACING.sm },
  flex: { flex: 1 },
  note: { borderRadius: SIZES.radius.lg, padding: SPACING.lg },
  list: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  rank: { minWidth: 30, textAlign: 'center' },
  moves: { gap: 4 },
  move: { width: 28, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg.chip },
  moveOff: { opacity: 0.35 },
  remove: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg.chip },
});

export default withSignedInUser(PlaylistScreen);
