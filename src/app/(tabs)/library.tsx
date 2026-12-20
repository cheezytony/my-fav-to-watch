import { router } from 'expo-router';
import { Bell, Plus } from 'lucide-react-native';
import { type ReactElement, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { EntryRow } from '@/components/media/entry-row';
import { KIND_META } from '@/components/media/kind-meta';
import { KindStats } from '@/components/media/kind-stats';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useLibrary } from '@/hooks/api/use-library';
import { useNotifications } from '@/hooks/api/use-people';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { COLORS, SPACING } from '@/theme';
import type { MediaKind } from '@/types';

type Filter = MediaKind | 'all';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Everything' },
  ...(Object.keys(KIND_META) as MediaKind[]).map((kind) => ({ value: kind, label: KIND_META[kind].plural })),
];

const LibraryTab = (): ReactElement => {
  const user = useCurrentUser();
  const [filter, setFilter] = useState<Filter>('all');
  const everything = useLibrary('all');
  const library = useLibrary(filter);
  const notifications = useNotifications();
  const { remove: removeEntry, removingId } = useRemoveFromLibrary();
  const unread = notifications.data?.data.filter((item) => !item.read).length ?? 0;

  const stats = useMemo(() => {
    const counts: Record<MediaKind, number> = { movie: 0, show: 0, album: 0, track: 0 };

    everything.data?.data.forEach((entry) => {
      counts[entry.item.kind] += 1;
    });

    return counts;
  }, [everything.data]);

  const entries = library.data?.data ?? [];

  return (
    <Screen
      mesh="bloom"
      withTabBar
      refreshControl={<RefreshControl refreshing={library.isRefetching} onRefresh={() => void library.refetch()} tintColor={COLORS.action.active} />}
      header={
        <ScreenHeader
          large
          title={`Hi ${user.name.split(' ')[0]}`}
          subtitle="Everything you’ve watched and listened to."
          right={
            <>
              <IconButton label="Notifications" badge={unread} icon={<Bell size={20} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/notifications')} />
              <IconButton label="Add to library" tone="dark" icon={<Plus size={22} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/add-entry')} />
            </>
          }
        />
      }
    >
      <View style={styles.stack}>
        <KindStats stats={stats} />
        <View style={styles.filters} accessibilityRole="tablist" accessibilityLabel="Filter library">
          {FILTERS.map((option) => (
            <Chip key={option.value} label={option.label} selected={filter === option.value} onPress={() => setFilter(option.value)} />
          ))}
        </View>
        {library.isLoading ? <LoadingState label="Loading your library" /> : null}
        {library.isError ? <ErrorState message={library.error.message} onRetry={() => void library.refetch()} /> : null}
        {library.isSuccess && entries.length === 0 ? (
          <EmptyState
            illustration={<EmptyShelfIllustration size={200} />}
            title={filter === 'all' ? 'Your shelf is empty' : `No ${KIND_META[filter].plural.toLowerCase()} yet`}
            body="Add something you watched or listened to and it shows up here and on your profile."
            action={<Button label="Add a title" tone="positive" fullWidth={false} onPress={() => router.push('/sheets/add-entry')} />}
          />
        ) : null}
        {entries.map((entry) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            onPress={() => router.push({ pathname: '/sheets/entry/[id]', params: { id: entry.id } })}
            onRemove={() => void removeEntry(entry)}
            removing={removingId === entry.id}
          />
        ))}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});

export default LibraryTab;
