import { useFormikContext } from 'formik';
import { type ReactElement, useEffect, useMemo } from 'react';
import { recallItems, rememberItems } from '@/api/item-memory';
import { FormField, PosterPickerInput } from '@/components/form';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { Presence } from '@/components/motion/presence';
import { PosterGridSkeleton } from '@/components/skeletons';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { PickedStrip } from './picked-strip';
import { useColors } from '@/context/tone-context';
import type { CatalogResults } from '@/features/catalog/search-pages';
import { type CatalogSearchState, usePickerItems } from '@/hooks/use-catalog-search';
import { SPACING } from '@/theme';

type CatalogPickerFieldProps = {
  /** The form field that holds the picked ids. */
  name: string;
  label: string;
  search: Pick<CatalogSearchState, 'catalog' | 'isIdle'>;
  width: number;
  columns: number;
  single?: boolean;
  /** Ids to leave out of the results, such as titles a playlist already has. */
  exclude?: ReadonlySet<string>;
  /** Ids to show but not let anyone pick, with `lockedLabel` on them. */
  locked?: ReadonlySet<string>;
  lockedLabel?: string;
  emptyTitle?: string;
  emptyBody?: string;
  /**
   * The most that can be picked. With it, picks gather in a row above the results instead of at
   * the front of the grid, so a long pick doesn't push the results out of sight.
   */
  max?: number;
};

/** The button under the grid that loads the next page, or says the last try failed and offers another. */
const MoreResults = ({ catalog }: { catalog: CatalogResults }): ReactElement | null => {
  const colors = useColors();
  if (catalog.loadMoreFailed) {
    return (
      <View style={styles.more} accessibilityRole="alert">
        <AppText variant="body" color={colors.text.secondary} align="center">
          {catalog.error?.message ?? 'More results didn’t load.'}
        </AppText>
        <Button label="Try again" tone="negative" size="md" onPress={catalog.loadMore} />
      </View>
    );
  }

  if (!catalog.hasMore) {
    return null;
  }

  return (
    <View style={styles.more}>
      <Button label="Show more results" tone="light" size="md" loading={catalog.isLoadingMore} onPress={catalog.loadMore} />
    </View>
  );
};

/**
 * The poster grid under a catalog search, with its waiting, empty and error states. Picked titles
 * stay at the front of the grid while the search changes, so nothing picked goes out of sight.
 */
export const CatalogPickerField = ({
  name,
  label,
  search: { catalog, isIdle },
  width,
  columns,
  single = false,
  exclude,
  locked,
  lockedLabel,
  emptyTitle = 'Nothing matches',
  emptyBody = 'Try other words, or loosen a filter.',
  max,
}: CatalogPickerFieldProps): ReactElement => {
  const { values, setFieldValue } = useFormikContext<Record<string, unknown>>();
  const raw = values[name];
  const pickedIds = useMemo(() => (Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []), [raw]);
  const results = useMemo(() => {
    const found = isIdle ? [] : (catalog.data?.data ?? []);

    return exclude ? found.filter((item) => !exclude.has(item.id)) : found;
  }, [catalog.data, exclude, isIdle]);
  const gathered = max !== undefined && !single;
  const withPicks = usePickerItems(results, pickedIds);
  const items = gathered ? results : withPicks;
  const pickedItems = useMemo(() => (gathered ? recallItems(pickedIds) : []), [gathered, pickedIds]);
  const searched = !isIdle && catalog.isSuccess;

  // Each new page of results pushes older titles out of memory; keep the picked ones in it.
  useEffect(() => {
    if (gathered) {
      rememberItems(recallItems(pickedIds));
    }
  }, [gathered, pickedIds, results]);

  const setPicked = (ids: string[]): void => void setFieldValue(name, ids);

  return (
    <>
      {gathered && max !== undefined ? (
        <PickedStrip
          items={pickedItems}
          count={pickedIds.length}
          max={max}
          onRemove={(id) => setPicked(pickedIds.filter((picked) => picked !== id))}
          onClear={() => setPicked([])}
        />
      ) : null}
      {/* Loading, error and empty states fold in and out, so the form around them doesn't jump as a search goes. */}
      <Presence show={!isIdle && catalog.isLoading} gap={FIELD_GAP}>
        <SkeletonGroup label="Searching">
          <PosterGridSkeleton width={width} columns={columns} count={columns * 2} />
        </SkeletonGroup>
      </Presence>
      <Presence show={!isIdle && catalog.isError} gap={FIELD_GAP}>
        <ErrorState message={catalog.error?.message ?? 'Search failed.'} onRetry={catalog.refetch} />
      </Presence>
      <Presence show={isIdle && items.length === 0 && pickedIds.length === 0} gap={FIELD_GAP}>
        <EmptyState
          illustration={<EmptyShelfIllustration size={140} />}
          title="Search for a title"
          body="Type at least two letters of a film, show, album or track."
        />
      </Presence>
      <Presence show={searched && results.length === 0} gap={FIELD_GAP}>
        <EmptyState illustration={<EmptyShelfIllustration size={140} />} title={emptyTitle} body={emptyBody} />
      </Presence>
      {items.length > 0 ? <FormField name={name} label={label} input={<PosterPickerInput single={single} items={items} width={width} columns={columns} lockedIds={locked} lockedLabel={lockedLabel} max={max} />} /> : null}
      {searched ? <MoreResults catalog={catalog} /> : null}
    </>
  );
};

/** The gap the forms that hold this field put between their parts. */
const FIELD_GAP = SPACING.lg;

const styles = StyleSheet.create({
  more: { alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
});
