import { ArrowDownUp, SlidersHorizontal } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { COUNTRY_NAMES, MAX_FILTER_VALUES, type YearSpan } from '@/api/catalog-filters';
import { AutoSize } from '@/components/motion/auto-size';
import { Presence } from '@/components/motion/presence';
import { COLOR_FADE } from '@/components/motion/transitions';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { ChipRow } from '@/components/ui/chip-row';
import { PressableScale } from '@/components/ui/pressable-scale';
import {
  activeFilterCount,
  hasYear,
  type ListFacets,
  type ListFilters,
  type ListQuery,
  type ListSort,
  orderLabel,
  RATING_OPTIONS,
  ratingLabel,
  SORT_LABEL,
  toggleFilter,
  toggleYear,
  flipOrder,
  withSort,
  YEAR_OPTIONS,
} from '@/features/lists/list-query';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { EntryStatus, MediaKind } from '@/types';
import { KIND_META, STATUS_LABEL } from './kind-meta';

/** The filter rows a list can offer. */
export type FilterRow = 'kind' | 'status' | 'rating' | 'year' | 'genre' | 'country' | 'tag';

type ListControlsProps = {
  query: ListQuery;
  onQuery: (query: ListQuery) => void;
  sorts: ListSort[];
  rows: FilterRow[];
  facets: ListFacets;
  /** Names what is being sorted, for screen readers: "library" or "playlist". */
  subject: string;
  /** What the rating sort and filter are called: "Rating", or "Your rating" where it is the viewer's own. */
  ratingName?: string;
  /** The types the Type row offers. Every type when left out. */
  kinds?: MediaKind[];
  /** What the tag row is called, such as "Job" or "Release type". */
  tagName?: string;
};

const KINDS = Object.keys(KIND_META) as MediaKind[];

const STATUSES = Object.keys(STATUS_LABEL) as EntryStatus[];

/** Watched and listened labels together, since a library holds both. */
const statusChipLabel = (status: EntryStatus): string => {
  const { watch, listen } = STATUS_LABEL[status];

  return watch === listen ? watch : `${watch} / ${listen}`;
};

/** "Genre", or "Genre · 10 picked, the most at once" when that row can take no more. */
const rowLabel = (label: string, picked: number): string => (picked >= MAX_FILTER_VALUES ? `${label} · ${picked} picked, the most at once` : label);

/**
 * Sort chips with an order switch, and a Filters chip that opens rows of filter chips. Each row takes
 * several picks; a title has to match one pick in every row that has any.
 */
export const ListControls = ({
  query,
  onQuery,
  sorts,
  rows,
  facets,
  subject,
  ratingName = 'Rating',
  kinds = KINDS,
  tagName = 'Group',
}: ListControlsProps): ReactElement => {
  const [open, setOpen] = useState(false);
  const { filters } = query;
  const count = activeFilterCount(filters);
  const setFilters = (next: ListFilters): void => onQuery({ ...query, filters: next });
  const offers = (row: FilterRow): boolean => rows.includes(row);

  const yearChip = (range: YearSpan & { label: string }): ReactElement => {
    const span: YearSpan = { from: range.from, to: range.to };

    return <Chip key={range.label} label={range.label} selected={hasYear(filters, span)} onPress={() => setFilters(toggleYear(filters, span))} />;
  };

  return (
    <View style={styles.stack}>
      <ChipRow label="Sort by">
        {[
          ...sorts.map((sort) => (
            <Chip
              key={sort}
              label={sort === 'rating' ? ratingName : SORT_LABEL[sort]}
              selected={query.sort === sort}
              onPress={() => onQuery(withSort(query, sort))}
            />
          )),
          <Chip
            key="order"
            label={orderLabel(query)}
            icon={<ArrowDownUp size={14} color={COLORS.text.primary} />}
            onPress={() => onQuery(flipOrder(query))}
          />,
        ]}
      </ChipRow>
      <AutoSize axis="width" fill style={styles.toggleSlot}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={count ? `Filter ${subject}, ${count} picked` : `Filter ${subject}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((was) => !was)}
          style={[styles.toggle, COLOR_FADE, (open || count > 0) && styles.toggleActive]}
        >
          <SlidersHorizontal size={16} color={COLORS.text.primary} />
          <AppText variant="label">{count ? `Filters · ${count}` : 'Filters'}</AppText>
        </PressableScale>
      </AutoSize>
      <Presence show={open} gap={SPACING.sm}>
        <View style={styles.panel}>
          {offers('kind') ? (
            <ChipRow label="Type">
              {kinds.map((kind) => (
                <Chip
                  key={kind}
                  label={KIND_META[kind].plural}
                  selected={filters.kinds?.includes(kind) ?? false}
                  onPress={() => setFilters(toggleFilter(filters, 'kinds', kind))}
                />
              ))}
            </ChipRow>
          ) : null}
          {offers('status') ? (
            <ChipRow label="Status">
              {STATUSES.map((status) => (
                <Chip
                  key={status}
                  label={statusChipLabel(status)}
                  selected={filters.statuses?.includes(status) ?? false}
                  onPress={() => setFilters(toggleFilter(filters, 'statuses', status))}
                />
              ))}
            </ChipRow>
          ) : null}
          {offers('rating') ? (
            <ChipRow label={ratingName}>
              {RATING_OPTIONS.map((rating) => (
                <Chip
                  key={rating}
                  label={ratingLabel(rating)}
                  selected={filters.ratings?.includes(rating) ?? false}
                  onPress={() => setFilters(toggleFilter(filters, 'ratings', rating))}
                />
              ))}
            </ChipRow>
          ) : null}
          {offers('year') ? <ChipRow label={rowLabel('Year', filters.years?.length ?? 0)}>{YEAR_OPTIONS.map(yearChip)}</ChipRow> : null}
          {offers('genre') && facets.genres.length > 0 ? (
            <ChipRow label={rowLabel('Genre', filters.genres?.length ?? 0)}>
              {facets.genres.map((genre) => (
                <Chip
                  key={genre}
                  label={genre}
                  selected={filters.genres?.includes(genre) ?? false}
                  onPress={() => setFilters(toggleFilter(filters, 'genres', genre))}
                />
              ))}
            </ChipRow>
          ) : null}
          {offers('country') && facets.countries.length > 0 ? (
            <ChipRow label={rowLabel('Country of origin', filters.countries?.length ?? 0)}>
              {facets.countries.map((code) => (
                <Chip
                  key={code}
                  label={COUNTRY_NAMES[code] ?? code}
                  selected={filters.countries?.includes(code) ?? false}
                  onPress={() => setFilters(toggleFilter(filters, 'countries', code))}
                />
              ))}
            </ChipRow>
          ) : null}
          {offers('tag') && (facets.tags?.length ?? 0) > 1 ? (
            <ChipRow label={rowLabel(tagName, filters.tags?.length ?? 0)}>
              {(facets.tags ?? []).map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  selected={filters.tags?.includes(tag) ?? false}
                  onPress={() => setFilters(toggleFilter(filters, 'tags', tag))}
                />
              ))}
            </ChipRow>
          ) : null}
          <Presence show={count > 0} gap={SPACING.md}>
            <PressableScale accessibilityRole="button" onPress={() => setFilters({})} style={styles.clear}>
              <AppText variant="label" color={COLORS.action.active}>
                Clear filters
              </AppText>
            </PressableScale>
          </Presence>
        </View>
      </Presence>
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.sm },
  toggleSlot: { alignSelf: 'flex-start' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.bg.control,
  },
  toggleActive: { borderColor: COLORS.action.active, borderWidth: 2 },
  panel: {
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surface,
  },
  clear: { alignSelf: 'flex-start', paddingVertical: SPACING.xs },
});
