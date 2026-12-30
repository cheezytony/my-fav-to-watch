import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Globe, ListPlus, Lock, Pencil } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AvatarStack } from '@/components/media/avatar';
import { Stagger } from '@/components/motion/stagger';
import { DetailHero } from '@/components/shared/detail-hero';
import { MemberList } from '@/components/shared/member-list';
import { SectionTitle } from '@/components/shared/section-title';
import { SubscribeButton } from '@/components/shared/subscribe-button';
import { HeroPageSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useGroup, useLeaveGroup } from '@/hooks/api/use-groups';
import { useSetGroupEditor } from '@/hooks/api/use-member-editors';
import { canEditAs, editorIdsOf } from '@/features/members/editors';
import { matchesText } from '@/features/lists/list-query';
import type { PublicUser } from '@/types';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

/** A group with this many playlists or more offers a search over them. */
const GROUP_SEARCH_FROM = 4;

const GroupScreen = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const user = useCurrentUser();
  const { confirm } = useSheets();
  const group = useGroup(id);
  const refresh = [QUERY_KEYS.groups.detail(id)];
  const leave = useLeaveGroup();
  const setEditor = useSetGroupEditor();
  const [search, setSearch] = useState('');

  if (group.isLoading) {
    return <Screen header={<ScreenHeader back />}><HeroPageSkeleton label="Loading group" row="avatar" /></Screen>;
  }

  // Only with nothing to show: a refresh that fails keeps the page and says so in a notice.
  if (!group.data) {
    return (
      <Screen header={<ScreenHeader back />} refresh={refresh}>
        <ErrorState message={group.error?.message ?? 'We couldn’t open this group.'} onRetry={() => void group.refetch()} />
      </Screen>
    );
  }

  const data = group.data.data;
  const isOwner = data.owner.id === user.id;
  const isMember = data.members.some((member) => member.id === user.id);
  const canEdit = isMember && canEditAs(data, user.id);
  const searching = search.trim().length > 0;
  const shownPlaylists = data.playlists.filter((playlist) => matchesText(search, [playlist.title]));

  const onEditorChange = (member: PublicUser, next: boolean): void => {
    setEditor.mutate({ id: data.id, memberId: member.id, canEdit: next });
  };

  const onLeave = async (): Promise<void> => {
    const yes = await confirm({
      title: isOwner ? `Delete “${data.name}”?` : `Leave “${data.name}”?`,
      message: isOwner ? 'Its playlists stay, but they won’t belong to a group any more.' : 'You can come back with the invite code.',
      confirmLabel: isOwner ? 'Delete group' : 'Leave group',
      cancelLabel: 'Keep it',
      tone: 'danger',
    });

    if (!yes) {
      return;
    }

    // The group leaves the list at once and the Undo pop-up says so; Undo brings it back there.
    leave.mutate({ id: data.id, isOwner });

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/groups');
    }
  };

  return (
    <Screen
      mesh="lilac"
      base="dusk"
      refresh={refresh}
      header={
        <ScreenHeader
          back
          right={
            <>
              <SubscribeButton type="group" id={data.id} name={data.name} />
              {canEdit ? (
                <IconButton
                  label="Edit group name and description"
                  icon={<Pencil size={18} color={COLORS.text.primary} />}
                  onPress={() => router.push({ pathname: '/sheets/edit-group/[id]', params: { id: data.id } })}
                />
              ) : null}
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        <DetailHero
          eyebrow="Group"
          title={data.name}
          description={data.description}
          visibility={data.visibility}
          palette={data.palette}
          footer={
            <View style={styles.heroFooter}>
              <AvatarStack users={data.members} size={30} />
              <AppText variant="caption" color={COLORS.text.onColor}>
                {`${data.members.length} ${data.members.length === 1 ? 'member' : 'members'}`}
              </AppText>
            </View>
          }
        />

        {isMember ? (
          <View style={styles.actions}>
            <Button label="Invite friends" tone="positive" size="md" onPress={() => router.push({ pathname: '/sheets/invite', params: { type: 'group', id: data.id } })} />
            {canEdit ? (
              <Button label="New playlist" tone="positive" size="md" icon={<ListPlus size={18} color={COLORS.text.onColor} />} onPress={() => router.push({ pathname: '/sheets/create-playlist', params: { groupId: data.id } })} />
            ) : null}
          </View>
        ) : null}

        {isMember && !canEdit ? (
          <GlassSurface style={styles.note}>
            <AppText variant="body" color={COLORS.text.secondary}>
              {`You can view this group. Ask ${data.owner.name} to let you edit it and start playlists in it.`}
            </AppText>
          </GlassSurface>
        ) : null}

        <SectionTitle title="Group playlists" />
        {data.playlists.length >= GROUP_SEARCH_FROM || searching ? (
          <SearchField value={search} onChange={setSearch} placeholder="Search group playlists" accessibilityLabel={`Search ${data.name}’s playlists by name`} />
        ) : null}
        {data.playlists.length > 0 && shownPlaylists.length === 0 ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {`No playlist in this group matches “${search.trim()}”.`}
          </AppText>
        ) : null}
        {data.playlists.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={160} />}
            title="No playlists yet"
            body={canEdit ? 'Start one for the group. Everyone here can find it.' : 'Playlists started for the group show up here.'}
          />
        ) : (
          shownPlaylists.length > 0 && (
          <GlassSurface style={styles.list}>
            {shownPlaylists.map((playlist, index) => {
              const VisibilityIcon = playlist.visibility === 'public' ? Globe : Lock;

              return (
                <PressableScale
                  pressScale={MOTION.press.scale.card}
                  key={playlist.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${playlist.title}`}
                  onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } })}
                  style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
                >
                  <LinearGradient colors={playlist.palette} style={styles.swatch} />
                  <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                    {playlist.title}
                  </AppText>
                  <VisibilityIcon size={14} color={COLORS.text.muted} />
                  <ChevronRight size={18} color={COLORS.text.muted} />
                </PressableScale>
              );
            })}
          </GlassSurface>
          )
        )}

        <SectionTitle title="Members" />
        {isOwner && data.members.length > 1 ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            Everyone in the group can see it. Turn on Can edit for the people who may rename it and start playlists in it.
          </AppText>
        ) : null}
        <MemberList members={data.members} ownerId={data.owner.id} editorIds={editorIdsOf(data)} onEditorChange={isOwner ? onEditorChange : undefined} />

        {isMember ? <Button label={isOwner ? 'Delete group' : 'Leave group'} tone="danger" loading={leave.isPending} onPress={() => void onLeave()} /> : null}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  heroFooter: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  flex: { flex: 1 },
  note: { borderRadius: SIZES.radius.lg, padding: SPACING.lg },
  list: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  swatch: { width: 36, height: 36, borderRadius: SIZES.radius.sm },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  pressed: { opacity: 0.7 },
});

export default withSignedInUser(GroupScreen);
