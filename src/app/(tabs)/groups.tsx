import { router } from 'expo-router';
import { Plus, Ticket } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';
import { GroupCard } from '@/components/groups/group-card';
import { ShareIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Stagger } from '@/components/motion/stagger';
import { TabListSkeleton } from '@/components/skeletons';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useGroups } from '@/hooks/api/use-groups';
import { COLORS, SPACING } from '@/theme';

const GroupsTab = (): ReactElement => {
  const groups = useGroups();
  const rows = groups.data?.data ?? [];

  return (
    <Screen
      mesh="lilac"
      base="dusk"
      withTabBar
      refreshControl={<RefreshControl refreshing={groups.isRefetching} onRefresh={() => void groups.refetch()} tintColor={COLORS.action.active} />}
      header={
        <ScreenHeader
          large
          title="Groups"
          subtitle="Your circles. Each one can hold its own playlists."
          right={
            <>
              <IconButton label="Join with a code" icon={<Ticket size={20} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/join')} />
              <IconButton label="New group" tone="dark" icon={<Plus size={22} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/create-group')} />
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        {groups.isLoading ? <TabListSkeleton label="Loading groups" row="badge" count={4} /> : null}
        {groups.isError ? <ErrorState message={groups.error.message} onRetry={() => void groups.refetch()} /> : null}
        {groups.isSuccess && rows.length === 0 ? (
          <EmptyState
            illustration={<ShareIllustration size={200} />}
            title="No groups yet"
            body="Make one for your house, your film club or your group chat, then share the code."
            action={<Button label="Start a group" tone="positive" fullWidth={false} onPress={() => router.push('/sheets/create-group')} />}
          />
        ) : null}
        {rows.map((group) => (
          <GroupCard key={group.id} group={group} onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })} />
        ))}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
});

export default GroupsTab;
