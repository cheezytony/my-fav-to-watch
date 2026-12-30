import { Children, isValidElement, type ReactElement, type ReactNode, useCallback, useEffect, useReducer, useRef } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { dropLeaver, isCalmChange, mergeWithLeavers, type PresenceEntry, presenceChanges } from '@/features/motion/presence';
import { assignStaggerIndexes, wrapperLayout } from '@/features/motion/stagger';
import { FadeIn, type PresenceMode } from './fade-in';

type StaggerOptions = {
  /** Wait this long before the first child starts, in milliseconds. */
  delay?: number;
  /** Style for the wrapper around each child, for rows in a grid or a horizontal strip. */
  itemStyle?: StyleProp<ViewStyle>;
  /** The gap the container puts between its children, so a child that folds away takes its gap with it. */
  gap?: number;
};

const styleOf = (element: ReactElement): unknown => {
  const { style } = element.props as { style?: unknown };

  return typeof style === 'function' ? undefined : StyleSheet.flatten(style as StyleProp<ViewStyle>);
};

/**
 * Wraps each child in a FadeIn that starts one step after the one before it. Each child animates once, when it
 * first appears: sections fade in as the screen opens, and rows that arrive later (after loading, a new filter or
 * "show more") stagger in as their own batch. Children keep their keys, and each wrapper takes on its child's
 * flex and auto margins so layouts don't shift.
 *
 * After the first draw, a child or two that arrive unfold into place and ones that go fold away, so the
 * others slide instead of jumping. A big change, such as a new filter on a long list, swaps at once.
 */
export const useStaggered = (children: ReactNode, { delay = 0, itemStyle, gap = 0 }: StaggerOptions = {}): ReactElement[] => {
  const reduceMotion = useReducedMotion();
  const known = useRef<Map<string, number>>(new Map());
  const previous = useRef<PresenceEntry<ReactElement>[]>([]);
  const growing = useRef<Set<string>>(new Set());
  const firstDraw = useRef(true);
  const [, redraw] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    firstDraw.current = false;
  }, []);

  const finishLeaving = useCallback((key: string): void => {
    previous.current = dropLeaver(previous.current, key);
    redraw();
  }, []);

  const items = Children.toArray(children).filter(isValidElement);
  const keys = items.map((item, position) => String(item.key ?? position));
  const indexes = assignStaggerIndexes(keys, known.current);
  const before = previous.current.filter((entry) => !entry.leaving).map((entry) => entry.key);
  const change = presenceChanges(before, keys);
  const calm = !reduceMotion && !firstDraw.current && isCalmChange(change);

  if (calm && change.arrived > 0) {
    const was = new Set(before);

    keys.forEach((key) => {
      if (!was.has(key) && !previous.current.some((entry) => entry.key === key)) {
        growing.current.add(key);
      }
    });
  }

  const entries = mergeWithLeavers(
    previous.current,
    items.map((item, position) => ({ key: keys[position] ?? String(position), value: item })),
    { keepLeavers: calm || (!reduceMotion && change.arrived === 0 && change.left === 0) },
  );

  known.current = indexes;
  previous.current = entries;
  growing.current.forEach((key) => {
    if (!indexes.has(key)) {
      growing.current.delete(key);
    }
  });

  const grid = itemStyle !== undefined;

  return entries.map(({ key, value, leaving }) => {
    const layout = wrapperLayout(styleOf(value));
    // A child that fills its parent (a scroll area, a footer pushed down) keeps its size and only fades.
    const fills = Object.keys(layout).some((name) => name !== 'minHeight' && name !== 'maxHeight');
    const presence: PresenceMode = grid || fills ? 'fade' : 'size';

    return (
      <FadeIn
        key={key}
        index={indexes.get(key) ?? 0}
        delay={delay}
        presence={presence}
        grow={growing.current.has(key)}
        leaving={leaving}
        onLeft={() => finishLeaving(key)}
        gap={gap}
        style={[presence === 'size' ? undefined : layout, itemStyle]}
      >
        {value}
      </FadeIn>
    );
  });
};

type StaggerProps = Omit<StaggerOptions, 'gap'> & {
  children: ReactNode;
  /** Style for the container, such as the gap between sections. */
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** The gap a container style puts between its children, for the ones that fold away. */
const gapOf = (style: StyleProp<ViewStyle>): number => {
  const flat = StyleSheet.flatten(style) ?? {};
  const value = flat.rowGap ?? flat.gap;

  return typeof value === 'number' ? value : 0;
};

/** Lays its children out like a View and fades them in one after another. */
export const Stagger = ({ children, style, accessibilityLabel, ...options }: StaggerProps): ReactElement => {
  const items = useStaggered(children, { ...options, gap: gapOf(style) });

  return (
    <View style={style} accessibilityLabel={accessibilityLabel}>
      {items}
    </View>
  );
};
