import { useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  activeFilterCount,
  type CatalogFilters,
  CATALOG_YEARS,
  COUNTRY_NAMES,
  DECADES,
  exactYears,
  genresFor,
  hasYearSpan,
  MAX_FILTER_VALUES,
  replaceExactYear,
  sameSpan,
  toggleCountry,
  toggleGenre,
  toggleYearSpan,
  type YearSpan,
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

/** The typed year as a number, once it is four digits within the catalog's years. */
const typedYear = (text: string): number | undefined => {
  const year = Number(text);

  return text.length === 4 && year >= CATALOG_YEARS.min && year <= CATALOG_YEARS.max ? year : undefined;
};

/** "Genre", or "Genre · 10 picked, the most at once" when that list can take no more. */
const rowLabel = (label: string, picked: number): string => (picked >= MAX_FILTER_VALUES ? `${label} · ${picked} picked, the most at once` : label);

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

/**
 * Year, genre and country filters for catalog search. Each row takes several chips at once, and a
 * typed year joins the decades picked. Tapping a selected chip switches it off.
 */
export const CatalogFilterPanel = ({ kind, filters, onFilters }: CatalogFilterPanelProps): ReactElement => {
  const [yearText, setYearText] = useState(() => String(exactYears(filters)[0] ?? ''));
  const typed = typedYear(yearText);
  const typedActive = typed !== undefined && exactYears(filters).includes(typed);

  const onYearText = (text: string): void => {
    const digits = text.replace(/\D/g, '').slice(0, 4);

    const next = typedYear(digits);

    setYearText(digits);

    // Half a year filters nothing, so the old one stops applying while it is retyped.
    if (next !== typed) {
      onFilters(replaceExactYear(filters, typed, next));
    }
  };

  const clear = (): void => {
    setYearText('');
    onFilters({});
  };

  return (
    <View style={styles.panel}>
      <ChipRow label={rowLabel('Year', filters.years?.length ?? 0)}>
        {[
          ...DECADES.map((range) => {
            const span: YearSpan = { from: range.from, to: range.to };

            return (
              <Chip key={range.label} label={range.label} selected={hasYearSpan(filters, span)} onPress={() => onFilters(toggleYearSpan(filters, span))} />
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
            style={[styles.yearInput, typedActive ? styles.yearInputActive : null]}
          />,
        ]}
      </ChipRow>
      <ChipRow label={rowLabel('Genre', filters.genres?.length ?? 0)}>
        {genresFor(kind).map((genre) => (
          <Chip
            key={genre}
            label={genre}
            selected={filters.genres?.includes(genre) ?? false}
            onPress={() => onFilters(toggleGenre(filters, genre))}
          />
        ))}
      </ChipRow>
      <ChipRow label={rowLabel('Country of origin', filters.countries?.length ?? 0)}>
        {COUNTRY_CODES.map((code) => (
          <Chip
            key={code}
            label={COUNTRY_NAMES[code] ?? code}
            selected={filters.countries?.includes(code) ?? false}
            onPress={() => onFilters(toggleCountry(filters, code))}
          />
        ))}
      </ChipRow>
      {activeFilterCount(filters) > 0 ? (
        <PressableScale accessibilityRole="button" onPress={clear} style={styles.clear}>
          <AppText variant="label" color={COLORS.action.active}>
            Clear filters
          </AppText>
        </PressableScale>
      ) : null}
    </View>
  );
};

/** How many names a group shows before it says "+2" for the rest. */
const SHOWN_PER_GROUP = 2;

const shortList = (names: string[]): string =>
  names.length > SHOWN_PER_GROUP ? `${names.slice(0, SHOWN_PER_GROUP).join(', ')} +${names.length - SHOWN_PER_GROUP}` : names.join(', ');

const spanLabel = (span: YearSpan): string =>
  DECADES.find((range) => sameSpan(range, span))?.label ??
  (span.from !== undefined && span.from === span.to ? String(span.from) : `${span.from ?? '…'} to ${span.to ?? '…'}`);

/** "2010s, 1990s · Drama, Crime +1 · Nigeria", for the line under the search box while the panel is closed. */
export const describeFilters = (filters: CatalogFilters): string =>
  [
    (filters.years ?? []).map(spanLabel),
    filters.genres ?? [],
    (filters.countries ?? []).map((code) => COUNTRY_NAMES[code] ?? code),
  ]
    .filter((names) => names.length > 0)
    .map(shortList)
    .join(' · ');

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
