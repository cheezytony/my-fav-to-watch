import { useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { TitleRow } from '@/components/media/browse-rows';
import { CreditAvatar } from '@/components/media/credit-avatar';
import { KIND_META } from '@/components/media/kind-meta';
import { type FilterRow, ListControls } from '@/components/media/list-controls';
import { PickAllButton, PickBar, SelectButton } from '@/components/media/page-picks';
import { Stagger } from '@/components/motion/stagger';
import { CollapsibleList } from '@/components/shared/collapsible-list';
import { PersonPageSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/search-field';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import {
  isNarrowed,
  PERSON_KINDS,
  PERSON_SORTS,
  personRows,
  type PortfolioRow,
  portfolioFacets,
  queryPortfolio,
} from '@/features/browse/portfolio';
import { MAX_PICKS } from '@/features/catalog/picks';
import { defaultQuery, type ListQuery } from '@/features/lists/list-query';
import { usePersonPage } from '@/hooks/api/use-browse';
import { type PagePicks, usePagePicks } from '@/hooks/use-page-picks';
import { COLORS, SPACING } from '@/theme';

type Half = 'acting' | 'crew';

type CreditListProps = { title: string; credits: PortfolioRow[]; picks: PagePicks };

/**
 * One half of their credits in a list that starts as a preview of the first five, and can fold
 * away or show them all. Select all picks every credit that matches, shown or not.
 */
const CreditList = ({ title, credits, picks }: CreditListProps): ReactElement => {
  const items = useMemo(() => credits.map((credit) => credit.item), [credits]);

  return (
    <CollapsibleList
      title={title}
      items={credits}
      noun="films and shows"
      right={picks.selecting ? <PickAllButton picks={picks} items={items} noun={items.length > MAX_PICKS ? `the first ${MAX_PICKS}` : `all ${items.length}`} /> : undefined}
      renderRow={(credit, _index, first) => (
        <TitleRow
          key={credit.item.id}
          first={first}
          item={credit.item}
          subtitle={credit.role || undefined}
          meta={`${KIND_META[credit.item.kind].label} · ${credit.item.year}`}
          pick={picks.selecting ? { picked: picks.isPicked(credit.item.id), onToggle: () => picks.toggle(credit.item), blocked: picks.full } : undefined}
        />
      )}
    />
  );
};

const FILTER_ROWS: FilterRow[] = ['kind', 'year', 'genre', 'country'];

/**
 * A person's page: their films and shows in front of the camera and behind it. Each half can be
 * searched by title or role, sorted by popularity, year or name, and filtered by type, decade, genre,
 * country and, behind the camera, by job. Each title opens its own page, where it can be added to
 * the library or a playlist; Select picks several to add in one go, and picks stay while searching,
 * filtering or switching halves.
 */
const PersonScreen = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const personId = typeof id === 'string' ? id : '';
  const page = usePersonPage(personId);
  const refresh = [QUERY_KEYS.browse.person(personId)];
  const [half, setHalf] = useState<Half | null>(null);
  const [query, setQuery] = useState<ListQuery>(() => defaultQuery('popular'));
  const [search, setSearch] = useState('');
  const picks = usePagePicks();
  const data = page.data;
  // Start on whichever half they're known for, else whichever has credits.
  const chosen: Half = half ?? (data && (data.person.department === 'Acting' || data.crew.length === 0) && data.acting.length > 0 ? 'acting' : 'crew');
  const rows = useMemo(() => personRows(data?.[chosen] ?? [], chosen === 'crew'), [data, chosen]);
  const facets = useMemo(() => portfolioFacets(rows), [rows]);
  const credits = useMemo(() => queryPortfolio(rows, query, search), [rows, query, search]);
  const narrowed = isNarrowed(query, search);
  // Jobs belong to one half, so switching halves drops a job filter.
  const pickHalf = (next: Half): void => {
    const { tags: _jobs, ...filters } = query.filters;

    setHalf(next);
    setQuery({ ...query, filters });
  };
  const clear = (): void => {
    setSearch('');
    setQuery({ ...query, filters: {} });
  };

  if (page.isLoading) {
    return <Screen header={<ScreenHeader back />}><PersonPageSkeleton label="Loading filmography" /></Screen>;
  }

  // Only with nothing to show: a refresh that fails keeps the page and says so in a notice.
  if (!data) {
    return (
      <Screen header={<ScreenHeader back />} refresh={refresh}>
        <ErrorState message={page.error?.message ?? 'We couldn’t open this person.'} onRetry={() => void page.refetch()} />
      </Screen>
    );
  }

  const { person, acting, crew } = data;
  const facts = [person.department, person.born ? `Born ${person.born}` : '', person.birthplace ?? ''].filter(Boolean).join(' · ');

  return (
    <Screen
      mesh="bloom"
      refresh={refresh}
      header={<ScreenHeader back right={acting.length + crew.length > 0 ? <SelectButton picks={picks} /> : undefined} />}
      footer={<PickBar picks={picks} />}
    >
      <Stagger style={styles.stack}>
        <View style={styles.head}>
          <CreditAvatar id={person.id} name={person.name} size={88} imageUrl={person.imageUrl} />
          <View style={styles.flex}>
            <AppText variant="title" accessibilityRole="header">
              {person.name}
            </AppText>
            {facts ? (
              <AppText variant="caption" color={COLORS.text.secondary}>
                {facts}
              </AppText>
            ) : null}
          </View>
        </View>

        {acting.length && crew.length ? (
          <Segmented<Half>
            accessibilityLabel="Which credits to show"
            value={chosen}
            onChange={pickHalf}
            options={[
              { value: 'acting', label: `Acting · ${acting.length}` },
              { value: 'crew', label: `Behind the camera · ${crew.length}` },
            ]}
          />
        ) : null}

        {rows.length > 1 || narrowed ? (
          <>
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder={chosen === 'acting' ? 'Search titles or characters' : 'Search titles or jobs'}
              accessibilityLabel={`Search ${person.name}’s films and shows`}
            />
            <ListControls
              query={query}
              onQuery={setQuery}
              sorts={PERSON_SORTS}
              rows={chosen === 'crew' ? [...FILTER_ROWS, 'tag'] : FILTER_ROWS}
              facets={facets}
              kinds={PERSON_KINDS}
              tagName="Job"
              subject="films and shows"
            />
          </>
        ) : null}

        {narrowed && credits.length > 0 ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {`${credits.length} of ${rows.length} match`}
          </AppText>
        ) : null}

        {credits.length ? (
          <CreditList key={chosen} title={chosen === 'acting' ? 'Acting' : 'Behind the camera'} credits={credits} picks={picks} />
        ) : rows.length ? (
          <EmptyState
            illustration={<EmptyShelfIllustration size={160} />}
            title="Nothing matches"
            body="No film or show here fits your search and every filter you picked."
            action={<Button label="Clear search and filters" tone="light" fullWidth={false} onPress={clear} />}
          />
        ) : (
          <EmptyState illustration={<EmptyShelfIllustration size={160} />} title="No films or shows yet" body="TMDB has no credits listed for them." />
        )}

        <AppText variant="caption" color={COLORS.text.muted}>
          Film and show data from TMDB. Talk shows, appearances as themselves and X-rated titles are left out.
        </AppText>
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  head: { flexDirection: 'row', gap: SPACING.lg, alignItems: 'center' },
  flex: { flex: 1, gap: SPACING.xs },
});

export default PersonScreen;
