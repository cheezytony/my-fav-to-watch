import { router } from 'expo-router';
import { Bell, ListPlus, Plus, Trash2 } from 'lucide-react-native';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { EntryRow } from '@/components/media/entry-row';
import { KIND_META } from '@/components/media/kind-meta';
import { KindStats } from '@/components/media/kind-stats';
import { ListControls } from '@/components/media/list-controls';
import { SelectAllToggle, SelectionAction, SelectionBar, SelectToggle } from '@/components/media/selection-controls';
import { Stagger } from '@/components/motion/stagger';
import { TabListSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { DEFAULT_LIBRARY_QUERY, useLibrary, useRemoveEntries, useSetEntriesStatus } from '@/hooks/api/use-library';
import { openPlaylistPicker } from '@/features/catalog/open-picks';
import { EMPTY_FACETS, hasListFilters, LIBRARY_SORTS, type ListQuery, MAX_LIBRARY_SEARCH, toggleFilter } from '@/features/lists/list-query';
import { countTitles, MARK_STATUS, markedNotice, markLabels, removeEntriesConfirm } from '@/features/lists/selection';
import { useNotifications } from '@/hooks/api/use-people';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { useSelection } from '@/hooks/use-selection';
import { COLORS, SPACING } from '@/theme';
import type { LibraryEntry, MediaKind } from '@/types';

const KINDS = Object.keys(KIND_META) as MediaKind[];

/** Pulling down reloads the shelf, its counts and the unread badge on the bell. */
const REFRESH_KEYS = [QUERY_KEYS.library.all, QUERY_KEYS.notifications];

/** Library picks go by title, so a title found again by another search is the same pick. */
const entryKey = (entry: LibraryEntry): string => entry.item.id;

/** "No movies yet" for one kind picked, "Your shelf is empty" with nothing picked. */
const emptyTitle = (kinds: MediaKind[] | undefined): string =>
  kinds?.length === 1 && kinds[0] ? `No ${KIND_META[kinds[0]].plural.toLowerCase()} yet` : 'Your shelf is empty';

const LibraryTab = (): ReactElement => {
  const user = useCurrentUser();
  const { confirm, notify } = useSheets();
  const [query, setQuery] = useState<ListQuery>(DEFAULT_LIBRARY_QUERY);
  const [search, setSearch] = useState('');
  const settledSearch = useDebouncedValue(search.trim());
  const everything = useLibrary();
  const library = useLibrary(query, settledSearch);
  const { kinds, ...otherFilters } = query.filters;
  const searching = settledSearch.length > 0;
  const narrowed = hasListFilters(otherFilters) || searching;
  const notifications = useNotifications();
  const { remove: removeEntry, removingId } = useRemoveFromLibrary();
  const selection = useSelection<LibraryEntry>(entryKey);
  const removeMany = useRemoveEntries();
  const setStatus = useSetEntriesStatus();
  const picked = selection.picked;
  const marks = markLabels(picked.map((entry) => entry.item.kind));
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
  const busy = removeMany.isPending || setStatus.isPending;

  const onMark = (mark: 'done' | 'notYet'): void => {
    const chosen = [...picked];

    setStatus.mutate(
      { ids: chosen.map((entry) => entry.id), status: MARK_STATUS[mark] },
      {
        onSuccess: ({ missingIds }) => {
          const gone = new Set(missingIds);

          notify({ title: markedNotice(chosen.filter((entry) => !gone.has(entry.id)), mark), tone: 'success' });
        },
        onError: (error) => notify({ title: 'Couldn’t change that', body: error.message, tone: 'error' }),
      },
    );
  };

  const onRemovePicked = async (): Promise<void> => {
    const chosen = [...picked];
    const yes = await confirm(removeEntriesConfirm(chosen));

    if (!yes) {
      return;
    }

    try {
      const { ids } = await removeMany.mutateAsync(chosen.map((entry) => entry.id));
      const removed = new Set(ids);

      selection.drop(chosen.filter((entry) => removed.has(entry.id)).map(entryKey));
      notify({
        title: 'Removed from your library',
        body: countTitles(removed.size, chosen.find((entry) => removed.has(entry.id))?.item.title),
        tone: 'info',
      });
    } catch (error) {
      notify({ title: 'Couldn’t remove those', body: (error as Error).message, tone: 'error' });
    }
  };

  return (
    <Screen
      mesh="bloom"
      withTabBar
      refresh={REFRESH_KEYS}
      footer={
        selection.selecting ? (
          <SelectionBar items={picked.map((entry) => entry.item)} onRemove={(itemId) => selection.drop([itemId])} onClear={selection.clear}>
            <SelectionAction>
              <Button
                label={picked.length > 1 ? `Add ${picked.length} to playlist` : 'Add to playlist'}
                tone="positive"
                size="md"
                icon={<ListPlus size={18} color={COLORS.text.inverse} />}
                disabled={busy}
                onPress={() => openPlaylistPicker(picked.map((entry) => entry.item))}
              />
            </SelectionAction>
            <SelectionAction>
              <Button
                label="Remove"
                tone="light"
                size="md"
                icon={<Trash2 size={18} color={COLORS.text.primary} />}
                accessibilityLabel={`Remove ${countTitles(picked.length, picked[0]?.item.title)} from your library`}
                loading={removeMany.isPending}
                disabled={busy}
                onPress={() => void onRemovePicked()}
              />
            </SelectionAction>
            <SelectionAction>
              <Button
                label={marks.done}
                tone="light"
                size="md"
                loading={setStatus.isPending && setStatus.variables?.status === MARK_STATUS.done}
                disabled={busy}
                onPress={() => onMark('done')}
              />
            </SelectionAction>
            <SelectionAction>
              <Button
                label={marks.notYet}
                tone="light"
                size="md"
                loading={setStatus.isPending && setStatus.variables?.status === MARK_STATUS.notYet}
                disabled={busy}
                onPress={() => onMark('notYet')}
              />
            </SelectionAction>
          </SelectionBar>
        ) : undefined
      }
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
      <Stagger style={styles.stack}>
        <KindStats stats={stats} />
        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <SearchField
              value={search}
              onChange={(next) => setSearch(next.slice(0, MAX_LIBRARY_SEARCH))}
              placeholder="Search your library"
              accessibilityLabel="Search your library by title, artist, cast, album or note"
            />
          </View>
          {(everything.data?.data.length ?? 0) > 0 ? <SelectToggle selection={selection} /> : null}
        </View>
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
        {library.isLoading ? <TabListSkeleton label="Loading your library" /> : null}
        {library.isError && !library.data ? <ErrorState message={library.error.message} onRetry={() => void library.refetch()} /> : null}
        {library.isSuccess && entries.length > 0 && (narrowed || !shownAll || selection.selecting) ? (
          <View style={styles.countRow}>
            <AppText variant="caption" color={COLORS.text.secondary} style={styles.flex}>
              {shownAll ? `${total} ${total === 1 ? 'title matches' : 'titles match'}` : `Showing the first ${entries.length} of ${total}`}
            </AppText>
            <SelectAllToggle selection={selection} rows={entries} />
          </View>
        ) : null}
        {library.isSuccess && entries.length === 0 && narrowed ? (
          <EmptyState
            illustration={<EmptyShelfIllustration size={200} />}
            title="Nothing matches"
            body={searching ? `No title in your library matches “${settledSearch}” and every filter you picked.` : 'No title in your library fits every filter you picked.'}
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
            pick={
              selection.selecting
                ? { picked: selection.isPicked(entryKey(entry)), onToggle: () => selection.toggle(entry), blocked: selection.full }
                : undefined
            }
          />
        ))}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 32 },
  flex: { flex: 1 },
});

export default LibraryTab;
