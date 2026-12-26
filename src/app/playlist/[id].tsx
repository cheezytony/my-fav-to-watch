import { router, useLocalSearchParams } from 'expo-router';
import { ListPlus, Pencil, Plus, Share2, Trash2, X } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AvatarStack } from '@/components/media/avatar';
import { ListControls } from '@/components/media/list-controls';
import { itemByline, KIND_META } from '@/components/media/kind-meta';
import { Poster } from '@/components/media/poster';
import { SelectAllToggle, SelectionAction, SelectionBar, SelectToggle } from '@/components/media/selection-controls';
import { Stagger } from '@/components/motion/stagger';
import { DetailHero } from '@/components/shared/detail-hero';
import { MemberList } from '@/components/shared/member-list';
import { SectionTitle } from '@/components/shared/section-title';
import { HeroPageSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PickMark } from '@/components/ui/pick-mark';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SearchField } from '@/components/ui/search-field';
import { Segmented } from '@/components/ui/segmented';
import { SortableList } from '@/components/ui/sortable-list';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useAddEntries } from '@/hooks/api/use-library';
import { useLeavePlaylist, usePlaylist, useRemoveFromPlaylist, useRemoveItemsFromPlaylist, useReorderPlaylist, useUpdatePlaylist } from '@/hooks/api/use-playlists';
import { useSelection } from '@/hooks/use-selection';
import { rememberItems } from '@/api/item-memory';
import { openPlaylistPicker } from '@/features/catalog/open-picks';
import { countTitles, itemMatches, libraryAddNotice, removeItemsConfirm } from '@/features/lists/selection';
import { moveItem, rankLabel } from '@/features/playlists/move-item';
import { removePlaylistItemConfirm } from '@/features/playlists/remove-item';
import { applyListQuery, defaultQuery, facetsOf, hasListFilters, isRankedView, type ListQuery, type ListRow, PLAYLIST_SORTS } from '@/features/lists/list-query';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { MediaItem, PublicUser, Visibility } from '@/types';
import { useOpenTitle } from '@/hooks/use-open-title';
import { useSetPlaylistEditor } from '@/hooks/api/use-member-editors';
import { canEditAs, editorIdsOf } from '@/features/members/editors';
import { withSignedInUser } from '@/navigation/with-signed-in-user';
import { playlistLink } from '@/features/invites/invite-links';

const itemKey = (item: MediaItem): string => item.id;

const PlaylistScreen = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const user = useCurrentUser();
  const { confirm, notify } = useSheets();
  const playlist = usePlaylist(id);
  const refresh = [QUERY_KEYS.playlists.detail(id)];
  const update = useUpdatePlaylist();
  const removeItem = useRemoveFromPlaylist();
  const isRemoving = (itemId: string): boolean => removeItem.isPending && removeItem.variables?.itemId === itemId;
  const leave = useLeavePlaylist();
  const reorder = useReorderPlaylist();
  const setEditor = useSetPlaylistEditor();
  const openTitle = useOpenTitle();
  const [query, setQuery] = useState<ListQuery>(() => defaultQuery('rank'));
  const [search, setSearch] = useState('');
  const selection = useSelection<MediaItem>(itemKey);
  const removeItems = useRemoveItemsFromPlaylist();
  const addToLibrary = useAddEntries();

  if (playlist.isLoading) {
    return <Screen header={<ScreenHeader back />}><HeroPageSkeleton label="Loading playlist" /></Screen>;
  }

  // Only with nothing to show: a refresh that fails keeps the page and says so in a notice.
  if (!playlist.data) {
    return (
      <Screen header={<ScreenHeader back />} refresh={refresh}>
        <ErrorState message={playlist.error?.message ?? 'We couldn’t open this playlist.'} onRetry={() => void playlist.refetch()} />
      </Screen>
    );
  }

  const data = playlist.data.data;
  const isOwner = data.owner.id === user.id;
  const isMember = data.members.some((member) => member.id === user.id);
  const canEdit = isMember && canEditAs(data, user.id);
  const rows: ListRow[] = data.items.map((item, index) => ({
    item,
    rank: index,
    addedAt: data.itemDetails?.[item.id]?.addedAt ?? data.updatedAt,
    rating: data.itemDetails?.[item.id]?.myRating ?? 0,
  }));
  const searching = search.trim().length > 0;
  const shown = applyListQuery(rows, query).filter((row) => itemMatches(row.item, search));
  const ranked = isRankedView(query) && !searching;
  const canMove = canEdit && data.items.length > 1;
  const picked = selection.picked;
  const busy = removeItems.isPending || addToLibrary.isPending;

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

  const onAddPickedToLibrary = (): void => {
    const chosen = [...picked];

    rememberItems(chosen);
    addToLibrary.mutate(
      { itemIds: chosen.map((item) => item.id), rating: 0, note: '', isPublic: true },
      {
        onSuccess: (outcome) => notify(libraryAddNotice(outcome)),
        onError: (error) => notify({ title: 'Couldn’t add those', body: error.message, tone: 'error' }),
      },
    );
  };

  const onRemovePicked = async (): Promise<void> => {
    const chosen = [...picked];
    const yes = await confirm(removeItemsConfirm(chosen, data.title, data.members.length));

    if (!yes) {
      return;
    }

    try {
      await removeItems.mutateAsync({ id: data.id, itemIds: chosen.map((item) => item.id) });
      selection.drop(chosen.map((item) => item.id));
      notify({ title: `Removed from “${data.title}”`, body: countTitles(chosen.length, chosen[0]?.title), tone: 'info' });
    } catch (error) {
      notify({ title: 'Couldn’t remove those', body: (error as Error).message, tone: 'error' });
    }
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

  const onEditorChange = (member: PublicUser, next: boolean): void => {
    setEditor.mutate(
      { id: data.id, memberId: member.id, canEdit: next },
      {
        onSuccess: () => notify({ title: next ? `${member.name} can edit` : `${member.name} can only view`, tone: 'success' }),
        onError: (error) => notify({ title: 'Couldn’t change that', body: error.message, tone: 'error' }),
      },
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
    <Screen
      mesh="sunrise"
      refresh={refresh}
      footer={
        selection.selecting ? (
          <SelectionBar items={[...picked]} onRemove={(itemId) => selection.drop([itemId])} onClear={selection.clear}>
            <SelectionAction>
              <Button
                label={picked.length > 1 ? `Add ${picked.length} to library` : 'Add to library'}
                tone="positive"
                size="md"
                icon={<Plus size={18} color={COLORS.text.inverse} />}
                loading={addToLibrary.isPending}
                disabled={busy}
                onPress={onAddPickedToLibrary}
              />
            </SelectionAction>
            <SelectionAction>
              <Button
                label="Add to playlist"
                tone="light"
                size="md"
                icon={<ListPlus size={18} color={COLORS.text.primary} />}
                disabled={busy}
                onPress={() => openPlaylistPicker(picked)}
              />
            </SelectionAction>
            {canEdit ? (
              <SelectionAction>
                <Button
                  label="Remove from playlist"
                  tone="light"
                  size="md"
                  icon={<Trash2 size={18} color={COLORS.text.primary} />}
                  accessibilityLabel={`Remove ${countTitles(picked.length, picked[0]?.title)} from ${data.title}`}
                  loading={removeItems.isPending}
                  disabled={busy}
                  onPress={() => void onRemovePicked()}
                />
              </SelectionAction>
            ) : null}
          </SelectionBar>
        ) : undefined
      }
      header={
        <ScreenHeader
          back
          right={
            canEdit ? (
              <IconButton
                label="Edit playlist name and description"
                icon={<Pencil size={18} color={COLORS.text.primary} />}
                onPress={() => router.push({ pathname: '/sheets/edit-playlist/[id]', params: { id: data.id } })}
              />
            ) : null
          }
        />
      }
    >
      <Stagger style={styles.stack}>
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
            {canEdit ? (
              <View style={styles.flex}>
                <Button label="Add titles" tone="light" size="md" onPress={() => router.push({ pathname: '/sheets/add-to-playlist/[id]', params: { id: data.id } })} />
              </View>
            ) : null}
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

        {isMember && !canEdit ? (
          <GlassSurface style={styles.note}>
            <AppText variant="body" color={COLORS.text.secondary}>
              {`You can view this playlist. Ask ${data.owner.name} to let you edit it.`}
            </AppText>
          </GlassSurface>
        ) : null}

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
        {data.items.length > 0 ? (
          <View style={styles.searchRow}>
            {data.items.length > 1 ? (
              <View style={styles.flex}>
                <SearchField
                  value={search}
                  onChange={setSearch}
                  placeholder="Search this playlist"
                  accessibilityLabel={`Search ${data.title} by title, artist, cast or album`}
                />
              </View>
            ) : (
              <View style={styles.flex} />
            )}
            <SelectToggle selection={selection} />
          </View>
        ) : null}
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
        {canMove && !ranked && !selection.selecting ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {hasListFilters(query.filters) || searching
              ? `Showing ${shown.length} of ${data.items.length}. To drag titles into a new order, clear the search and filters and sort by Rank, #1 first.`
              : 'To drag titles into a new order, sort by Rank, #1 first.'}
          </AppText>
        ) : null}
        {selection.selecting && shown.length > 1 ? (
          <View style={styles.countRow}>
            <AppText variant="caption" color={COLORS.text.secondary} style={styles.flex}>
              {shown.length === data.items.length ? `${shown.length} titles` : `Showing ${shown.length} of ${data.items.length}`}
            </AppText>
            <SelectAllToggle selection={selection} rows={shown.map((row) => row.item)} />
          </View>
        ) : null}
        {data.items.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={160} />}
            title="Nothing here yet"
            body={canEdit ? 'Add movies, shows or music for everyone in the playlist.' : 'Titles added to this playlist show up here.'}
          />
        ) : shown.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={160} />}
            title="Nothing matches"
            body={searching ? `No title in this playlist matches “${search.trim()}” and every filter you picked.` : 'No title in this playlist fits every filter you picked.'}
            action={
              <Button
                label={searching ? 'Clear search and filters' : 'Clear filters'}
                tone="light"
                fullWidth={false}
                onPress={() => {
                  setSearch('');
                  setQuery({ ...query, filters: {} });
                }}
              />
            }
          />
        ) : (
          <GlassSurface style={styles.list}>
            <SortableList
              data={shown}
              keyOf={({ item }) => item.id}
              enabled={canMove && ranked && !selection.selecting}
              onMove={onMove}
              handleLabel={({ item }, position) => `Reorder ${item.title}, number ${position + 1}`}
              rowStyle={(position) => [styles.itemRow, position > 0 && styles.divider]}
              renderItem={({ item, rank: index }) => {
                const meta = KIND_META[item.kind];
                const isPicked = selection.isPicked(item.id);
                const blocked = selection.full && !isPicked;

                return (
                  <View style={styles.itemInner}>
                    <AppText variant="bodyStrong" color={index < 3 ? COLORS.text.primary : COLORS.text.muted} style={styles.rank} accessibilityLabel={`Number ${index + 1}`}>
                      {rankLabel(index)}
                    </AppText>
                    <PressableScale
                      pressScale={MOTION.press.scale.card}
                      accessibilityRole={selection.selecting ? 'checkbox' : 'button'}
                      accessibilityState={selection.selecting ? { checked: isPicked, disabled: blocked } : undefined}
                      accessibilityLabel={selection.selecting ? item.title : `${item.title}. Open`}
                      disabled={selection.selecting && blocked}
                      style={styles.itemMain}
                      onPress={() => (selection.selecting ? selection.toggle(item) : openTitle(item))}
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
                    {selection.selecting ? <PickMark picked={isPicked} blocked={selection.full} /> : null}
                    {canEdit && !selection.selecting ? (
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
              }}
            />
          </GlassSurface>
        )}

        <SectionTitle title="Members" />
        {isOwner && data.members.length > 1 ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            Everyone in the playlist can see it. Turn on Can edit for the people who may rename it and add, remove or move titles.
          </AppText>
        ) : null}
        <MemberList members={data.members} ownerId={data.owner.id} editorIds={editorIdsOf(data)} onEditorChange={isOwner ? onEditorChange : undefined} />

        {isMember ? <Button label={isOwner ? 'Delete playlist' : 'Leave playlist'} tone="negative" loading={leave.isPending} onPress={() => void onLeave()} /> : null}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  heroFooter: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.sm },
  actions: { flexDirection: 'row', gap: SPACING.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 32 },
  flex: { flex: 1 },
  note: { borderRadius: SIZES.radius.lg, padding: SPACING.lg },
  list: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  itemRow: { gap: SPACING.xs, paddingVertical: SPACING.sm },
  itemInner: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  rank: { minWidth: 30, textAlign: 'center' },
  remove: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg.chip },
});

export default withSignedInUser(PlaylistScreen);
