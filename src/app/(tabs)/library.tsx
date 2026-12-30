import { router } from 'expo-router';
import { Bell, ListPlus, Plus, Rss, Trash2 } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { CardGrid } from '@/components/layout/card-grid';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { EntryPanel } from '@/components/media/entry-panel';
import { EntryRow } from '@/components/media/entry-row';
import { CATEGORIES, CATEGORY_META } from '@/components/media/kind-meta';
import { KindStats } from '@/components/media/kind-stats';
import { LibraryTable } from '@/components/media/library-table';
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
import { DEFAULT_LIBRARY_QUERY, useLibrary, useLibraryStats, useRemoveEntries, useSetEntriesStatus } from '@/hooks/api/use-library';
import { openPlaylistPicker } from '@/features/catalog/open-picks';
import { EMPTY_FACETS, hasListFilters, LIBRARY_SORTS, type ListQuery, MAX_LIBRARY_SEARCH, toggleFilter } from '@/features/lists/list-query';
import { countTitles, MARK_STATUS, markLabels, removeEntriesConfirm } from '@/features/lists/selection';
import { useNotifications } from '@/hooks/api/use-people';
import { useUnreadUpdates } from '@/hooks/api/use-updates';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { type ScreenSize, useScreenLayout } from '@/hooks/use-screen-layout';
import { useSelection } from '@/hooks/use-selection';
import { COLORS, SPACING } from '@/theme';
import type { LibraryEntry, MediaCategory } from '@/types';

/** Pulling down reloads the shelf, its counts and the unread badge on the bell. */
const REFRESH_KEYS = [QUERY_KEYS.library.all, QUERY_KEYS.notifications];

/** Library picks go by title, so a title found again by another search is the same pick. */
/** How wide the header's search box is where it sits in the header. */
const HEADER_SEARCH_WIDTH: Record<ScreenSize, number> = { phone: 0, tablet: 0, laptop: 300, large: 380 };

const entryKey = (entry: LibraryEntry): string => entry.item.id;

/** "No movies yet" for one kind picked, "Your shelf is empty" with nothing picked. */
const emptyTitle = (kinds: MediaCategory[] | undefined): string =>
  kinds?.length === 1 && kinds[0] ? `No ${CATEGORY_META[kinds[0]].plural.toLowerCase()} yet` : 'Your shelf is empty';

const LibraryTab = (): ReactElement => {
  const user = useCurrentUser();
  const layout = useScreenLayout();
  const { wide } = layout;
  // On laptops and up the search and Add a title button sit in the header, as on the design boards.
  const searchInHeader = layout.size === 'laptop' || layout.size === 'large';
  const { confirm } = useSheets();
  const [query, setQuery] = useState<ListQuery>(DEFAULT_LIBRARY_QUERY);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const settledSearch = useDebouncedValue(search.trim());
  const everything = useLibrary();
  const library = useLibrary(query, settledSearch);
  const { kinds, ...otherFilters } = query.filters;
  const searching = settledSearch.length > 0;
  const narrowed = hasListFilters(otherFilters) || searching;
  const notifications = useNotifications();
  const unreadUpdates = useUnreadUpdates();
  const { remove: removeEntry, removingId } = useRemoveFromLibrary();
  const selection = useSelection<LibraryEntry>(entryKey);
  const removeMany = useRemoveEntries();
  const setStatus = useSetEntriesStatus();
  const picked = selection.picked;
  const marks = markLabels(picked.map((entry) => entry.item.kind));
  const unread = notifications.data?.data.filter((item) => !item.read).length ?? 0;

  // Counted by the server across the whole library, not from the first page of it.
  const stats = useLibraryStats();

  const entries = library.data?.data ?? [];
  const total = library.data?.meta?.total ?? entries.length;
  const shownAll = total <= entries.length;
  const busy = removeMany.isPending || setStatus.isPending;

  const onMark = (mark: 'done' | 'notYet'): void => {
    const chosen = [...picked];

    setStatus.mutate({ ids: chosen.map((entry) => entry.id), status: MARK_STATUS[mark] });
  };

  const onRemovePicked = async (): Promise<void> => {
    const chosen = [...picked];
    const yes = await confirm(removeEntriesConfirm(chosen));

    if (!yes) {
      return;
    }

    // They leave the list at once; the Undo pop-up brings them back.
    removeMany.mutate(chosen.map((entry) => entry.id));
    selection.drop(chosen.map(entryKey));
  };

  const onAdd = (): void => router.push('/sheets/add-entry');
  // Laptops and up open an entry in a panel beside the table; smaller screens open the entry sheet.
  const onOpen = (entry: LibraryEntry): void => {
    if (searchInHeader) {
      setOpenId(entry.id);

      return;
    }

    router.push({ pathname: '/sheets/entry/[id]', params: { id: entry.id } });
  };
  const panelOpen = searchInHeader && openId !== null;
  // Removing the title that is open in the panel closes the panel with it.
  const onRemoveRow = async (entry: LibraryEntry): Promise<void> => {
    if ((await removeEntry(entry)) && entry.id === openId) {
      setOpenId(null);
    }
  };
  const hasEntries = (everything.data?.data.length ?? 0) > 0;
  const selectToggle = hasEntries ? <SelectToggle selection={selection} /> : null;
  const addButton = <Button label="Add a title" tone="active" size="md" icon={<Plus size={18} color={COLORS.text.onColor} />} onPress={onAdd} />;
  const searchField = (
    <SearchField
      value={search}
      onChange={(next) => setSearch(next.slice(0, MAX_LIBRARY_SEARCH))}
      placeholder="Search your library"
      accessibilityLabel="Search your library by title, artist, cast, album or note"
    />
  );

  const cards = entries.map((entry) => (
    <EntryRow
      key={entry.id}
      entry={entry}
      onPress={() => onOpen(entry)}
      onRemove={() => void removeEntry(entry)}
      removing={removingId === entry.id}
      pick={
        selection.selecting
          ? { picked: selection.isPicked(entryKey(entry)), onToggle: () => selection.toggle(entry), blocked: selection.full }
          : undefined
      }
    />
  ));

  return (
    <Screen
      mesh="bloom"
      withTabBar
      refresh={REFRESH_KEYS}
      aside={panelOpen && openId ? <EntryPanel id={openId} onClose={() => setOpenId(null)} /> : undefined}
      footer={
        selection.selecting ? (
          <SelectionBar items={picked.map((entry) => entry.item)} onRemove={(itemId) => selection.drop([itemId])} onClear={selection.clear}>
            <SelectionAction>
              <Button
                label={picked.length > 1 ? `Add ${picked.length} to playlist` : 'Add to playlist'}
                tone="positive"
                size="md"
                icon={<ListPlus size={18} color={COLORS.text.onColor} />}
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
              <View style={styles.headerPair}>
                <IconButton label="Notifications" badge={unread} icon={<Bell size={20} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/notifications')} />
                <IconButton
                  label="Updates from what you subscribe to"
                  badge={unreadUpdates.data?.data.count ?? 0}
                  icon={<Rss size={19} color={COLORS.text.primary} />}
                  onPress={() => router.push('/updates')}
                />
              </View>
              {searchInHeader ? (
                <>
                  <View style={{ width: HEADER_SEARCH_WIDTH[layout.size] }}>{searchField}</View>
                  {addButton}
                </>
              ) : null}
              {layout.wide ? null : (
                <IconButton label="Add to library" tone="dark" icon={<Plus size={22} color={COLORS.text.inverse} />} onPress={onAdd} />
              )}
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        <KindStats stats={stats.data?.data} />
        {searchInHeader ? null : (
          <View style={styles.searchRow}>
            <View style={styles.flex}>{searchField}</View>
            {layout.wide ? addButton : selectToggle}
          </View>
        )}
        <View style={styles.kindRow}>
          <View style={[styles.filters, styles.flex]} accessibilityLabel="Filter library by type">
            <Chip label="Everything" selected={!kinds?.length} onPress={() => setQuery({ ...query, filters: otherFilters })} />
            {CATEGORIES.map((kind) => (
              <Chip
                key={kind}
                label={CATEGORY_META[kind].plural}
                selected={kinds?.includes(kind) ?? false}
                onPress={() => setQuery({ ...query, filters: toggleFilter(query.filters, 'kinds', kind) })}
              />
            ))}
          </View>
          {layout.wide ? selectToggle : null}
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
            action={<Button label="Add a title" tone="positive" onPress={onAdd} />}
          />
        ) : null}
        {searchInHeader && entries.length > 0 ? (
          <LibraryTable
            entries={entries}
            onOpen={onOpen}
            onRemove={(entry) => void onRemoveRow(entry)}
            removingId={removingId}
            activeId={panelOpen ? openId : null}
            wideColumns={layout.size === 'large' && !panelOpen}
            pick={
              selection.selecting
                ? { isPicked: (entry) => selection.isPicked(entryKey(entry)), onToggle: (entry) => selection.toggle(entry), full: selection.full }
                : undefined
            }
          />
        ) : null}
        {searchInHeader ? null : wide ? <CardGrid>{cards}</CardGrid> : cards}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  headerPair: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 32 },
  flex: { flex: 1 },
});

export default LibraryTab;
