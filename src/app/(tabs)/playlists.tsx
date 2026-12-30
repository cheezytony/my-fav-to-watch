import { router } from 'expo-router';
import { Plus, Ticket } from 'lucide-react-native';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { CardGrid } from '@/components/layout/card-grid';
import { PlaylistCard } from '@/components/media/playlist-card';
import { Stagger } from '@/components/motion/stagger';
import { TabListSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { playlistMatches } from '@/features/lists/selection';
import { usePlaylists } from '@/hooks/api/use-playlists';
import { useCurrentUser } from '@/context/auth-context';
import { type ScreenSize, useScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, SPACING } from '@/theme';

const REFRESH_KEYS = [QUERY_KEYS.playlists.all];

type Whose = 'all' | 'mine' | 'shared';

const WHOSE: { key: Whose; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'mine', label: 'Yours' },
  { key: 'shared', label: 'Shared with you' },
];

const isWhose = (whose: Whose, mine: boolean): boolean => whose === 'all' || (whose === 'mine') === mine;

/** How wide the search box is where it sits in the header, on tablets and up. */
const HEADER_SEARCH_WIDTH: Record<ScreenSize, number> = { phone: 0, tablet: 260, laptop: 320, large: 320 };

const PlaylistsTab = (): ReactElement => {
  const playlists = usePlaylists();
  const user = useCurrentUser();
  const layout = useScreenLayout();
  const { wide } = layout;
  const [search, setSearch] = useState('');
  const [whose, setWhose] = useState<Whose>('all');
  const rows = useMemo(() => playlists.data?.data ?? [], [playlists.data]);
  const counts = useMemo(() => {
    const mine = rows.filter((playlist) => playlist.owner.id === user.id).length;

    return { all: rows.length, mine, shared: rows.length - mine };
  }, [rows, user.id]);
  // The Yours and Shared chips only show when there is some of each; otherwise every playlist shows.
  const splitByOwner = counts.mine > 0 && counts.shared > 0;
  const activeWhose = splitByOwner ? whose : 'all';
  const shown = useMemo(
    () => rows.filter((playlist) => isWhose(activeWhose, playlist.owner.id === user.id) && playlistMatches(playlist, search)),
    [rows, search, activeWhose, user.id],
  );
  const searching = search.trim().length > 0;
  const showSearch = rows.length > 1 || searching;
  const searchField = (
    <SearchField
      value={search}
      onChange={setSearch}
      placeholder="Search playlists and their titles"
      accessibilityLabel="Search your playlists by name, owner or a title in them"
    />
  );

  const cards = shown.map((playlist) => (
    <PlaylistCard key={playlist.id} playlist={playlist} onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } })} />
  ));

  return (
    <Screen
      mesh="sunrise"
      base="petal"
      withTabBar
      refresh={REFRESH_KEYS}
      header={
        <ScreenHeader
          large
          title="Playlists"
          subtitle="Shared lists you make with friends."
          right={
            <>
              {wide && showSearch ? <View style={{ width: HEADER_SEARCH_WIDTH[layout.size] }}>{searchField}</View> : null}
              <Button label="Join with a code" tone="light" size="md" icon={<Ticket size={16} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/join')} />
              <Button label="New playlist" tone="active" size="md" icon={<Plus size={16} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/create-playlist')} />
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        {playlists.isLoading ? <TabListSkeleton label="Loading playlists" row="cover" count={4} /> : null}
        {playlists.isError && !playlists.data ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
        {playlists.isSuccess && rows.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={200} />}
            title="No playlists yet"
            body="Start one and invite friends, or join a friend’s with their code."
            action={<Button label="Start a playlist" tone="positive" onPress={() => router.push('/sheets/create-playlist')} />}
          />
        ) : null}
        {showSearch && !wide ? searchField : null}
        {splitByOwner ? (
          <View style={styles.whose} accessibilityLabel="Show playlists by who made them">
            {WHOSE.map((option) => (
              <Chip key={option.key} label={`${option.label} · ${counts[option.key]}`} selected={activeWhose === option.key} onPress={() => setWhose(option.key)} />
            ))}
          </View>
        ) : null}
        {playlists.isSuccess && rows.length > 0 && searching ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {shown.length === 0 ? `No playlist matches “${search.trim()}”.` : `${shown.length} of ${rows.length} ${rows.length === 1 ? 'playlist' : 'playlists'} match`}
          </AppText>
        ) : null}
        {wide ? <CardGrid>{cards}</CardGrid> : cards}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  whose: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});

export default PlaylistsTab;
