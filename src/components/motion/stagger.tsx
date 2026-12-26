import { Children, isValidElement, type ReactElement, type ReactNode, useRef } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { assignStaggerIndexes, wrapperLayout } from '@/features/motion/stagger';
import { FadeIn } from './fade-in';

type StaggerOptions = {
  /** Wait this long before the first child starts, in milliseconds. */
  delay?: number;
  /** Style for the wrapper around each child, for rows in a grid or a horizontal strip. */
  itemStyle?: StyleProp<ViewStyle>;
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
 */
export const useStaggered = (children: ReactNode, { delay = 0, itemStyle }: StaggerOptions = {}): ReactElement[] => {
  const known = useRef<Map<string, number>>(new Map());
  const items = Children.toArray(children).filter(isValidElement);
  const keys = items.map((item, position) => String(item.key ?? position));
  const indexes = assignStaggerIndexes(keys, known.current);

  known.current = indexes;

  return items.map((item, position) => {
    const key = keys[position] ?? String(position);

    return (
      <FadeIn key={key} index={indexes.get(key) ?? 0} delay={delay} style={[wrapperLayout(styleOf(item)), itemStyle]}>
        {item}
      </FadeIn>
    );
  });
};

type StaggerProps = StaggerOptions & {
  children: ReactNode;
  /** Style for the container, such as the gap between sections. */
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** Lays its children out like a View and fades them in one after another. */
export const Stagger = ({ children, style, accessibilityLabel, ...options }: StaggerProps): ReactElement => {
  const items = useStaggered(children, options);

  return (
    <View style={style} accessibilityLabel={accessibilityLabel}>
      {items}
    </View>
  );
};
