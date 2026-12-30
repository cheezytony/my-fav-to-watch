import { ChevronDown } from 'lucide-react-native';
import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { BrowseList } from '@/components/media/browse-rows';
import { Presence } from '@/components/motion/presence';
import { SIZE_TIMING } from '@/components/motion/transitions';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { type ListView, PREVIEW_ROWS, resizeAction, toggleCollapsed, visibleRowCount } from '@/features/lists/collapse';
import { COLORS, MOTION, SPACING } from '@/theme';

type CollapsibleListProps<T> = {
  title: string;
  items: readonly T[];
  /** Draws one row. `first` is true for the top row, which has no hairline above it. */
  renderRow: (item: T, index: number, first: boolean) => ReactElement;
  /** Where the list starts. Defaults to the preview. */
  initialView?: ListView;
  /** How many rows the preview shows. */
  previewRows?: number;
  /** Beside the heading, such as Select all while picking. It stays when the list is folded. */
  right?: ReactNode;
  /** What the rows are, for the screen reader: "albums", "tracks". */
  noun?: string;
};

/** The heading's chevron turns smoothly between pointing down (open) and right (folded). */
const Chevron = ({ open }: { open: boolean }): ReactElement => {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(open ? 0 : -90);

  useEffect(() => {
    turn.set(reduceMotion ? (open ? 0 : -90) : withTiming(open ? 0 : -90, SIZE_TIMING));
  }, [open, reduceMotion, turn]);

  const turnStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  return (
    <Animated.View style={[styles.chevron, turnStyle]}>
      <ChevronDown size={20} color={COLORS.text.secondary} />
    </Animated.View>
  );
};

/**
 * A list under a heading that can fold away, show a preview of about five rows, or show every row.
 * Pressing the heading folds or unfolds it, back to the preview or the whole list, whichever was
 * open last; the button under it moves between the preview and the whole list. Folding, unfolding and
 * growing or shrinking between the preview and the whole list all glide, so the rest of the page slides along.
 */
export const CollapsibleList = <T,>({
  title,
  items,
  renderRow,
  initialView = 'preview',
  previewRows = PREVIEW_ROWS,
  right,
  noun = 'items',
}: CollapsibleListProps<T>): ReactElement | null => {
  const [view, setView] = useState<ListView>(initialView);
  const [lastOpen, setLastOpen] = useState<Exclude<ListView, 'collapsed'>>(initialView === 'expanded' ? 'expanded' : 'preview');

  if (!items.length) {
    return null;
  }

  const open = view !== 'collapsed';
  const shown = items.slice(0, visibleRowCount(view, items.length, previewRows));
  const resize = resizeAction(view, items.length, previewRows);
  const toggle = (): void => setView(toggleCollapsed(view, lastOpen));
  const resizeTo = (to: Exclude<ListView, 'collapsed'>): void => {
    setLastOpen(to);
    setView(to);
  };

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <PressableScale
          pressScale={MOTION.press.scale.card}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          accessibilityLabel={`${title}, ${items.length} ${noun}`}
          accessibilityHint={open ? 'Folds this list away' : 'Opens this list'}
          hitSlop={8}
          style={styles.toggle}
          onPress={toggle}
        >
          <Chevron open={open} />
          <AppText variant="subheading" numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
          <AppText variant="caption" color={COLORS.text.muted}>
            {items.length}
          </AppText>
        </PressableScale>
        {right}
      </View>
      <Presence show={open} gap={SPACING.sm}>
        <BrowseList>{shown.map((item, index) => renderRow(item, index, index === 0))}</BrowseList>
      </Presence>
      <Presence show={resize !== null} gap={SPACING.sm}>
        {resize ? (
          <Button
            label={resize.label}
            tone="light"
            size="md"
            accessibilityLabel={resize.to === 'expanded' ? `Show all ${items.length} ${noun}` : `Show only the first ${previewRows} ${noun}`}
            onPress={() => resizeTo(resize.to)}
          />
        ) : null}
      </Presence>
    </View>
  );
};

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, marginTop: SPACING.sm, minHeight: 36 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, flexShrink: 1, paddingVertical: SPACING.xs },
  chevron: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  title: { flexShrink: 1 },
});
