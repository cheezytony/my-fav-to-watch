import { router } from 'expo-router';
import { Plus, Ticket } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { GroupCard } from '@/components/groups/group-card';
import { ShareIllustration } from '@/components/illustrations/illustrations';
import { CardGrid } from '@/components/layout/card-grid';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Stagger } from '@/components/motion/stagger';
import { TabListSkeleton } from '@/components/skeletons';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useGroups } from '@/hooks/api/use-groups';
import { useScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, SPACING } from '@/theme';

const REFRESH_KEYS = [QUERY_KEYS.groups.all];

const GroupsTab = (): ReactElement => {
  const groups = useGroups();
  const { wide } = useScreenLayout();
  const rows = groups.data?.data ?? [];

  const cards = rows.map((group) => (
    <GroupCard key={group.id} group={group} onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })} />
  ));

  return (
    <Screen
      mesh="lilac"
      base="dusk"
      withTabBar
      refresh={REFRESH_KEYS}
      header={
        <ScreenHeader
          large
          title="Groups"
          subtitle="Your circles. Each one can hold its own playlists."
          right={
            <>
              <Button label="Join with a code" tone="light" size="md" fullWidth={false} icon={<Ticket size={16} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/join')} />
              <Button label="New group" tone="active" size="md" fullWidth={false} icon={<Plus size={16} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/create-group')} />
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        {groups.isLoading ? <TabListSkeleton label="Loading groups" row="badge" count={4} /> : null}
        {groups.isError && !groups.data ? <ErrorState message={groups.error.message} onRetry={() => void groups.refetch()} /> : null}
        {groups.isSuccess && rows.length === 0 ? (
          <EmptyState
            illustration={<ShareIllustration size={200} />}
            title="No groups yet"
            body="Make one for your house, your film club or your group chat, then share the code."
            action={<Button label="Start a group" tone="positive" fullWidth={false} onPress={() => router.push('/sheets/create-group')} />}
          />
        ) : null}
        {wide ? <CardGrid>{cards}</CardGrid> : cards}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
});

export default GroupsTab;
