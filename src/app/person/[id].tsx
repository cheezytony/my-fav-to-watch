import { useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PersonCredit } from '@/api/browse-api';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { BrowseList, TitleRow } from '@/components/media/browse-rows';
import { CreditAvatar } from '@/components/media/credit-avatar';
import { KIND_META } from '@/components/media/kind-meta';
import { PickAllButton, PickBar, SelectButton } from '@/components/media/page-picks';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { type CreditOrder, sortPersonCredits } from '@/features/browse/credits';
import { usePersonPage } from '@/hooks/api/use-browse';
import { type PagePicks, usePagePicks } from '@/hooks/use-page-picks';
import { COLORS, SPACING } from '@/theme';

type Half = 'acting' | 'crew';

/** Credits drawn at first; the rest come with Show all, so a long career doesn't load as one huge list. */
const FIRST_SHOWN = 40;

const CreditList = ({ credits, picks }: { credits: PersonCredit[]; picks: PagePicks }): ReactElement => {
  const [showAll, setShowAll] = useState(false);
  const shown = useMemo(() => (showAll ? credits : credits.slice(0, FIRST_SHOWN)), [credits, showAll]);
  const shownItems = useMemo(() => shown.map((credit) => credit.item), [shown]);

  return (
    <View style={styles.list}>
      {picks.selecting ? (
        <View style={styles.pickAll}>
          <PickAllButton picks={picks} items={shownItems} noun={`all ${shownItems.length} shown`} />
        </View>
      ) : null}
      <BrowseList>
        {shown.map((credit, index) => (
          <TitleRow
            key={credit.item.id}
            first={index === 0}
            item={credit.item}
            subtitle={credit.role || undefined}
            meta={`${KIND_META[credit.item.kind].label} · ${credit.item.year}`}
            pick={picks.selecting ? { picked: picks.isPicked(credit.item.id), onToggle: () => picks.toggle(credit.item), blocked: picks.full } : undefined}
          />
        ))}
      </BrowseList>
      {credits.length > shown.length ? (
        <Button label={`Show all ${credits.length}`} tone="light" size="md" onPress={() => setShowAll(true)} />
      ) : null}
    </View>
  );
};

/**
 * A person's page: their films and shows in front of the camera and behind it, most popular or
 * newest first. Each title opens its own page, where it can be added to the library or a playlist;
 * Select picks several to add in one go, and picks stay while switching halves or order.
 */
const PersonScreen = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const page = usePersonPage(typeof id === 'string' ? id : '');
  const [half, setHalf] = useState<Half | null>(null);
  const [order, setOrder] = useState<CreditOrder>('popular');
  const picks = usePagePicks();
  const data = page.data;
  // Start on whichever half they're known for, else whichever has credits.
  const chosen: Half = half ?? (data && (data.person.department === 'Acting' || data.crew.length === 0) && data.acting.length > 0 ? 'acting' : 'crew');
  const credits = useMemo(() => sortPersonCredits(data?.[chosen] ?? [], order), [data, chosen, order]);

  if (page.isLoading) {
    return <Screen header={<ScreenHeader back />}>{<LoadingState label="Loading filmography" />}</Screen>;
  }

  if (page.isError || !data) {
    return (
      <Screen header={<ScreenHeader back />}>
        <ErrorState message={page.error?.message ?? 'We couldn’t open this person.'} onRetry={() => void page.refetch()} />
      </Screen>
    );
  }

  const { person, acting, crew } = data;
  const facts = [person.department, person.born ? `Born ${person.born}` : '', person.birthplace ?? ''].filter(Boolean).join(' · ');

  return (
    <Screen
      mesh="bloom"
      header={<ScreenHeader back right={acting.length + crew.length > 0 ? <SelectButton picks={picks} /> : undefined} />}
      footer={<PickBar picks={picks} />}
    >
      <View style={styles.stack}>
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
            onChange={setHalf}
            options={[
              { value: 'acting', label: `Acting · ${acting.length}` },
              { value: 'crew', label: `Behind the camera · ${crew.length}` },
            ]}
          />
        ) : null}

        {credits.length > 1 ? (
          <Segmented<CreditOrder>
            accessibilityLabel="Order"
            value={order}
            onChange={setOrder}
            options={[
              { value: 'popular', label: 'Most popular' },
              { value: 'newest', label: 'Newest' },
            ]}
          />
        ) : null}

        {credits.length ? (
          <CreditList key={`${chosen}-${order}`} credits={credits} picks={picks} />
        ) : (
          <EmptyState illustration={<EmptyShelfIllustration size={160} />} title="No films or shows yet" body="TMDB has no credits listed for them." />
        )}

        <AppText variant="caption" color={COLORS.text.muted}>
          Film and show data from TMDB. Talk shows, appearances as themselves and X-rated titles are left out.
        </AppText>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  head: { flexDirection: 'row', gap: SPACING.lg, alignItems: 'center' },
  flex: { flex: 1, gap: SPACING.xs },
  list: { gap: SPACING.sm },
  pickAll: { alignItems: 'flex-end' },
});

export default PersonScreen;
