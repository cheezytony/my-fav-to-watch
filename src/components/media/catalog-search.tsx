import { Search, SlidersHorizontal } from 'lucide-react-native';
import { useState, type ReactElement } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { activeFilterCount, type CatalogFilters } from '@/api/catalog-filters';
import { Presence } from '@/components/motion/presence';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { useColors } from '@/context/tone-context';
import { SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import type { CatalogSource, MediaCategory } from '@/types';
import { CatalogFilterPanel, describeFilters } from './catalog-filter-panel';
import { CATEGORIES, CATEGORY_META } from './kind-meta';

/** A kind, anime (films and shows that are anime) or everything. */
export type KindFilter = MediaCategory | 'all';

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

const SOURCE_LABEL: Record<CatalogSource, string> = {
  api: 'Results from TMDB, MusicBrainz and iTunes',
};

const KINDS: KindFilter[] = ['all', ...CATEGORIES];

/** Search box, kind chips and the year, genre and country filters shown above a poster grid. It filters a list, so it is not a form field. */
export const CatalogSearch = ({ query, onQuery, kind, onKind, filters, onFilters, source, attribution }: CatalogSearchProps): ReactElement => {
  const [showFilters, setShowFilters] = useState(false);
  const count = activeFilterCount(filters);
  const sourceLabel = source === 'api' && attribution ? attribution : source ? SOURCE_LABEL[source] : undefined;
  const colors = useColors();

  return (
    <View style={styles.wrap}>
      <View style={[styles.box, { backgroundColor: colors.bg.control, borderColor: colors.border.subtle }]}>
        <Search size={18} color={colors.text.muted} />
        <TextInput
          accessibilityLabel="Search titles, artists, actors or directors"
          value={query}
          onChangeText={onQuery}
          placeholder="Search titles, artists, actors"
          placeholderTextColor={colors.text.muted}
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { color: colors.text.primary }]}
        />
      </View>
      <View style={styles.chips}>
        {KINDS.map((option) => (
          <Chip key={option} label={option === 'all' ? 'All' : CATEGORY_META[option].plural} selected={kind === option} onPress={() => onKind(option)} />
        ))}
        <Chip
          label={count ? `Filters · ${count}` : 'Filters'}
          icon={<SlidersHorizontal size={16} color={showFilters ? colors.action.onNegative : colors.text.primary} />}
          selected={showFilters}
          onPress={() => setShowFilters((open) => !open)}
        />
      </View>
      <Presence show={showFilters} gap={SPACING.sm}>
        <CatalogFilterPanel kind={kind} filters={filters} onFilters={onFilters} />
      </Presence>
      <Presence show={!showFilters && Boolean(count)} gap={SPACING.sm}>
        <AppText variant="caption" color={colors.text.secondary}>
          {`Filtered to ${describeFilters(filters)}`}
        </AppText>
      </Presence>
      <Presence show={Boolean(sourceLabel && (query.trim() || count))} gap={SPACING.sm}>
        <View style={styles.live} accessibilityLiveRegion="polite">
          <View style={[styles.dot, { backgroundColor: colors.action.positive }]} />
          <AppText variant="caption" color={colors.text.secondary} style={styles.liveText}>
            {sourceLabel}
          </AppText>
        </View>
      </Presence>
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
    borderWidth: 1,
  },
  input: { flex: 1, ...TYPOGRAPHY.body, height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  live: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { flexShrink: 1 },
});
