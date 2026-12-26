import { router } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Credit } from '@/api/browse-api';
import { useStaggered } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { creditRoute, titleRoute } from '@/features/browse/browse-routes';
import { creditCaption } from '@/features/browse/credits';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { CreditAvatar } from './credit-avatar';
import { Poster } from './poster';

/**
 * A list in a glass card, with a hairline between rows.
 * Rows fade in one after another as they arrive, including ones a "show all" adds.
 */
export const BrowseList = ({ children }: { children: ReactNode }): ReactElement => {
  const rows = useStaggered(children);

  return <GlassSurface style={styles.list}>{rows}</GlassSurface>;
};

type TitleRowProps = {
  item: MediaItem;
  /** The line under the title: a role, an artist, a length. */
  subtitle?: string;
  /** The small line under that: kind and year. */
  meta?: string;
  /** Shown in front of the poster, such as a track number. */
  leading?: string;
  /** Leaves out the poster, for tracklists that share one cover. */
  hidePoster?: boolean;
  first?: boolean;
  /**
   * While the page is picking titles, tapping the row picks it or lets it go instead of opening it.
   * `blocked` means the most one add takes are picked, so an unpicked row can't be picked.
   */
  pick?: { picked: boolean; onToggle: () => void; blocked?: boolean };
};

/** The round tick at the end of a row while the page is picking titles. */
const PickMark = ({ picked, blocked }: { picked: boolean; blocked: boolean }): ReactElement => (
  <View style={[styles.mark, picked && styles.markPicked, blocked && !picked && styles.markBlocked]}>
    {picked ? <Check size={14} color={PALETTE.white} strokeWidth={3} /> : null}
  </View>
);

/** A title in a list. Tapping it opens the title's page, or picks it while the page is picking. */
export const TitleRow = ({ item, subtitle, meta, leading, hidePoster = false, first = false, pick }: TitleRowProps): ReactElement => (
  <PressableScale
    pressScale={MOTION.press.scale.card}
    accessibilityRole={pick ? 'checkbox' : 'button'}
    accessibilityState={pick ? { checked: pick.picked, disabled: Boolean(pick.blocked) && !pick.picked } : undefined}
    accessibilityLabel={[leading ? `Number ${leading}` : '', item.title, subtitle ?? '', meta ?? ''].filter(Boolean).join('. ')}
    accessibilityHint={pick ? (pick.blocked && !pick.picked ? 'You’ve picked the most one add takes.' : undefined) : 'Opens this title'}
    disabled={Boolean(pick?.blocked) && !pick?.picked}
    style={[styles.row, !first && styles.divider]}
    onPress={pick ? pick.onToggle : () => router.push(titleRoute(item))}
  >
    {leading ? (
      <AppText variant="label" color={COLORS.text.muted} style={styles.leading}>
        {leading}
      </AppText>
    ) : null}
    {hidePoster ? null : <Poster item={item} width={44} />}
    <View style={styles.flex}>
      <AppText variant="bodyStrong" numberOfLines={1}>
        {item.title}
      </AppText>
      {subtitle ? (
        <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
          {subtitle}
        </AppText>
      ) : null}
      {meta ? (
        <AppText variant="caption" color={COLORS.text.muted} numberOfLines={1}>
          {meta}
        </AppText>
      ) : null}
    </View>
    {pick ? <PickMark picked={pick.picked} blocked={Boolean(pick.blocked)} /> : <ChevronRight size={18} color={COLORS.text.muted} />}
  </PressableScale>
);

/** A person or artist on a title. Tapping opens what else they made. */
export const CreditRow = ({ credit, first = false }: { credit: Credit; first?: boolean }): ReactElement => (
  <PressableScale
    pressScale={MOTION.press.scale.card}
    accessibilityRole="button"
    accessibilityLabel={`${credit.name}, ${creditCaption(credit)}`}
    accessibilityHint={credit.role === 'artist' ? 'Opens their albums and singles' : 'Opens their films and shows'}
    style={[styles.row, !first && styles.divider]}
    onPress={() => router.push(creditRoute(credit))}
  >
    <CreditAvatar id={credit.id} name={credit.name} size={40} />
    <View style={styles.flex}>
      <AppText variant="bodyStrong" numberOfLines={1}>
        {credit.name}
      </AppText>
      <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
        {creditCaption(credit)}
      </AppText>
    </View>
    <ChevronRight size={18} color={COLORS.text.muted} />
  </PressableScale>
);

const styles = StyleSheet.create({
  list: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm, minHeight: 56 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  leading: { minWidth: 22, textAlign: 'right' },
  flex: { flex: 1, gap: 1 },
  mark: {
    width: 24,
    height: 24,
    borderRadius: SIZES.radius.pill,
    borderWidth: 2,
    borderColor: COLORS.text.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markPicked: { backgroundColor: COLORS.action.positive, borderColor: COLORS.action.positive },
  markBlocked: { opacity: 0.35 },
});
