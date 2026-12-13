import { useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  activeFilterCount,
  type CatalogFilters,
  CATALOG_YEARS,
  COUNTRY_NAMES,
  DECADES,
  genresFor,
  type YearRange,
} from '@/api/catalog-filters';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import type { MediaKind } from '@/types';

type CatalogFilterPanelProps = {
  kind: MediaKind | 'all';
  filters: CatalogFilters;
  onFilters: (filters: CatalogFilters) => void;
};

const COUNTRY_CODES = Object.keys(COUNTRY_NAMES);

const sameRange = (range: YearRange, filters: CatalogFilters): boolean => range.from === filters.yearFrom && range.to === filters.yearTo;

/** The filters without one of them, so a chip can be switched off. */
const without = (filters: CatalogFilters, ...keys: (keyof CatalogFilters)[]): CatalogFilters =>
  Object.fromEntries(Object.entries(filters).filter(([key]) => !keys.includes(key as keyof CatalogFilters))) as CatalogFilters;

const withYears = (filters: CatalogFilters, from: number | undefined, to: number | undefined): CatalogFilters => ({
  ...without(filters, 'yearFrom', 'yearTo'),
  ...(from !== undefined ? { yearFrom: from } : {}),
  ...(to !== undefined ? { yearTo: to } : {}),
});

const exactYear = (filters: CatalogFilters): string =>
  filters.yearFrom !== undefined && filters.yearFrom === filters.yearTo ? String(filters.yearFrom) : '';

/** One labelled row of chips that scrolls sideways, so a long list never pushes the results down. */
const ChipRow = ({ label, children }: { label: string; children: ReactElement[] }): ReactElement => (
  <View style={styles.group}>
    <AppText variant="label" color={COLORS.text.secondary}>
      {label}
    </AppText>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
      {children}
    </ScrollView>
  </View>
);

/** Year, genre and country filters for catalog search. Tapping a selected chip switches it off. */
export const CatalogFilterPanel = ({ kind, filters, onFilters }: CatalogFilterPanelProps): ReactElement => {
  const [yearText, setYearText] = useState(exactYear(filters));

  /** A decade chip or Clear replaces the typed year. */
  const setYears = (next: CatalogFilters): void => {
    setYearText('');
    onFilters(next);
  };

  const onYearText = (text: string): void => {
    const digits = text.replace(/\D/g, '').slice(0, 4);
    const year = Number(digits);

    setYearText(digits);

    if (digits.length === 4 && year >= CATALOG_YEARS.min && year <= CATALOG_YEARS.max) {
      onFilters(withYears(filters, year, year));
    } else if (exactYear(filters)) {
      // Half a year filters nothing, so the old one stops applying while it is retyped.
      onFilters(withYears(filters, undefined, undefined));
    }
  };

  return (
    <View style={styles.panel}>
      <ChipRow label="Year">
        {[
          ...DECADES.map((range) => {
            const selected = sameRange(range, filters);

            return (
              <Chip
                key={range.label}
                label={range.label}
                selected={selected}
                onPress={() => setYears(selected ? withYears(filters, undefined, undefined) : withYears(filters, range.from, range.to))}
              />
            );
          }),
          <TextInput
            key="exact-year"
            accessibilityLabel="Exact year"
            value={yearText}
            onChangeText={onYearText}
            placeholder="Year"
            placeholderTextColor={COLORS.text.muted}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={4}
            returnKeyType="done"
            style={[styles.yearInput, exactYear(filters) ? styles.yearInputActive : null]}
          />,
        ]}
      </ChipRow>
      <ChipRow label="Genre">
        {genresFor(kind).map((genre) => {
          const selected = filters.genre === genre;

          return (
            <Chip
              key={genre}
              label={genre}
              selected={selected}
              onPress={() => onFilters(selected ? without(filters, 'genre') : { ...filters, genre })}
            />
          );
        })}
      </ChipRow>
      <ChipRow label="Country of origin">
        {COUNTRY_CODES.map((code) => {
          const selected = filters.country === code;

          return (
            <Chip
              key={code}
              label={COUNTRY_NAMES[code]}
              selected={selected}
              onPress={() => onFilters(selected ? without(filters, 'country') : { ...filters, country: code })}
            />
          );
        })}
      </ChipRow>
      {activeFilterCount(filters) > 0 ? (
        <PressableScale accessibilityRole="button" onPress={() => setYears({})} style={styles.clear}>
          <AppText variant="label" color={COLORS.action.active}>
            Clear filters
          </AppText>
        </PressableScale>
      ) : null}
    </View>
  );
};

/** "2010s · Drama · Nigeria", for the line under the search box while the panel is closed. */
export const describeFilters = (filters: CatalogFilters): string => {
  const decade = DECADES.find((range) => sameRange(range, filters));
  const years =
    decade?.label ??
    (exactYear(filters) ||
      (filters.yearFrom !== undefined || filters.yearTo !== undefined ? `${filters.yearFrom ?? '…'} to ${filters.yearTo ?? '…'}` : ''));
  const country = filters.country ? (COUNTRY_NAMES[filters.country] ?? filters.country) : '';

  return [years, filters.genre ?? '', country].filter(Boolean).join(' · ');
};

const styles = StyleSheet.create({
  panel: {
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surface,
  },
  group: { gap: SPACING.xs },
  row: { gap: SPACING.xs, paddingRight: SPACING.md },
  yearInput: {
    ...TYPOGRAPHY.label,
    color: COLORS.text.primary,
    width: 76,
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
  },
  yearInputActive: { borderColor: COLORS.action.active, borderWidth: 2 },
  clear: { alignSelf: 'flex-start', paddingVertical: SPACING.xs },
});
