import { Search, SlidersHorizontal } from 'lucide-react-native';
import { useState, type ReactElement } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { activeFilterCount, type CatalogFilters } from '@/api/catalog-filters';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { COLORS, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import type { CatalogSource, MediaKind } from '@/types';
import { CatalogFilterPanel, describeFilters } from './catalog-filter-panel';
import { KIND_META } from './kind-meta';

export type KindFilter = MediaKind | 'all';

type CatalogSearchProps = {
  query: string;
  onQuery: (query: string) => void;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
  filters: CatalogFilters;
  onFilters: (filters: CatalogFilters) => void;
  /** Where the shown results came from, when known. */
  source?: CatalogSource;
  /** The catalog service's credit line, shown under its results. */
  attribution?: string;
};

const SOURCE_LABEL: Partial<Record<CatalogSource, string>> = {
  api: 'Results from TMDB and MusicBrainz',
  live: 'Results from the live catalog',
};

const KINDS: KindFilter[] = ['all', 'movie', 'show', 'album', 'track'];

/** Search box, kind chips and the year, genre and country filters shown above a poster grid. It filters a list, so it is not a form field. */
export const CatalogSearch = ({ query, onQuery, kind, onKind, filters, onFilters, source, attribution }: CatalogSearchProps): ReactElement => {
  const [showFilters, setShowFilters] = useState(false);
  const count = activeFilterCount(filters);
  const sourceLabel = source === 'api' && attribution ? attribution : source ? SOURCE_LABEL[source] : undefined;

  return (
    <View style={styles.wrap}>
      <View style={styles.box}>
        <Search size={18} color={COLORS.text.muted} />
        <TextInput
          accessibilityLabel="Search titles, artists, actors or directors"
          value={query}
          onChangeText={onQuery}
          placeholder="Search titles, artists, actors"
          placeholderTextColor={COLORS.text.muted}
          autoCorrect={false}
          returnKeyType="search"
          style={styles.input}
        />
      </View>
      <View style={styles.chips}>
        {KINDS.map((option) => (
          <Chip key={option} label={option === 'all' ? 'All' : KIND_META[option].plural} selected={kind === option} onPress={() => onKind(option)} />
        ))}
        <Chip
          label={count ? `Filters · ${count}` : 'Filters'}
          icon={<SlidersHorizontal size={16} color={showFilters ? COLORS.text.inverse : COLORS.text.primary} />}
          selected={showFilters}
          color={COLORS.text.primary}
          onPress={() => setShowFilters((open) => !open)}
        />
      </View>
      {showFilters ? <CatalogFilterPanel kind={kind} filters={filters} onFilters={onFilters} /> : null}
      {!showFilters && count ? (
        <AppText variant="caption" color={COLORS.text.secondary}>
          {`Filtered to ${describeFilters(filters)}`}
        </AppText>
      ) : null}
      {sourceLabel && (query.trim() || count) ? (
        <View style={styles.live} accessibilityLiveRegion="polite">
          <View style={styles.dot} />
          <AppText variant="caption" color={COLORS.text.secondary} style={styles.liveText}>
            {sourceLabel}
          </AppText>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: SPACING.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: SIZES.control.md,
    paddingHorizontal: SPACING.md,
    borderRadius: SIZES.radius.pill,
    backgroundColor: COLORS.bg.surface,
  },
  input: { flex: 1, ...TYPOGRAPHY.body, color: COLORS.text.primary, height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  live: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.action.positive },
  liveText: { flexShrink: 1 },
});
