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
import { ListControls } from '@/components/media/list-controls';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { DEFAULT_LIBRARY_QUERY, useLibrary } from '@/hooks/api/use-library';
import { EMPTY_FACETS, hasListFilters, LIBRARY_SORTS, type ListQuery, toggleFilter } from '@/features/lists/list-query';
import { useNotifications } from '@/hooks/api/use-people';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { COLORS, SPACING } from '@/theme';
import type { MediaKind } from '@/types';

const KINDS = Object.keys(KIND_META) as MediaKind[];

/** "No movies yet" for one kind picked, "Your shelf is empty" with nothing picked. */
const emptyTitle = (kinds: MediaKind[] | undefined): string =>
  kinds?.length === 1 && kinds[0] ? `No ${KIND_META[kinds[0]].plural.toLowerCase()} yet` : 'Your shelf is empty';

const LibraryTab = (): ReactElement => {
  const user = useCurrentUser();
  const [query, setQuery] = useState<ListQuery>(DEFAULT_LIBRARY_QUERY);
  const everything = useLibrary();
  const library = useLibrary(query);
  const { kinds, ...otherFilters } = query.filters;
  const narrowed = hasListFilters(otherFilters);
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
  const total = library.data?.meta?.total ?? entries.length;
  const shownAll = total <= entries.length;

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
        <View style={styles.filters} accessibilityLabel="Filter library by type">
          <Chip label="Everything" selected={!kinds?.length} onPress={() => setQuery({ ...query, filters: otherFilters })} />
          {KINDS.map((kind) => (
            <Chip
              key={kind}
              label={KIND_META[kind].plural}
              selected={kinds?.includes(kind) ?? false}
              onPress={() => setQuery({ ...query, filters: toggleFilter(query.filters, 'kinds', kind) })}
            />
          ))}
        </View>
        <ListControls
          query={query}
          onQuery={setQuery}
          sorts={LIBRARY_SORTS}
          rows={['status', 'rating', 'year', 'genre', 'country']}
          facets={library.data?.meta?.facets ?? everything.data?.meta?.facets ?? EMPTY_FACETS}
          subject="library"
        />
        {library.isLoading ? <LoadingState label="Loading your library" /> : null}
        {library.isError ? <ErrorState message={library.error.message} onRetry={() => void library.refetch()} /> : null}
        {library.isSuccess && entries.length > 0 && (narrowed || !shownAll) ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {shownAll ? `${total} ${total === 1 ? 'title matches' : 'titles match'}` : `Showing the first ${entries.length} of ${total}`}
          </AppText>
        ) : null}
        {library.isSuccess && entries.length === 0 && narrowed ? (
          <EmptyState
            illustration={<EmptyShelfIllustration size={200} />}
            title="Nothing matches"
            body="No title in your library fits every filter you picked."
            action={<Button label="Clear filters" tone="light" fullWidth={false} onPress={() => setQuery({ ...query, filters: {} })} />}
          />
        ) : null}
        {library.isSuccess && entries.length === 0 && !narrowed ? (
          <EmptyState
            illustration={<EmptyShelfIllustration size={200} />}
            title={emptyTitle(kinds)}
            body="Add something you watched, listened to or want to get to, and it shows up here and on your profile."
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
