import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Stagger } from '@/components/motion/stagger';
import { SPACING } from '@/theme';
import { useContentFrame } from './content-frame';

type CardGridProps = {
  children: ReactNode;
  /** The width to fill, when the grid sits in a column narrower than the screen's content. */
  width?: number;
  /** How many cards a row, when not the screen layout's own count. */
  columns?: number;
};

const GAP = SPACING.md;

/**
 * Library titles, playlists and groups side by side on tablets and bigger screens: two to four columns.
 * On a phone the screen lists the cards straight in its own stagger, so this is only used when the layout is wide.
 * The cards stagger in one after another, and rows added later stagger in as their own batch.
 */
export const CardGrid = ({ children, width: widthOverride, columns: columnsOverride }: CardGridProps): ReactElement => {
  const frame = useContentFrame();
  const width = widthOverride ?? frame.width;
  const columns = Math.max(1, columnsOverride ?? frame.layout.columns);
  const cellWidth = Math.floor((width - GAP * (columns - 1)) / columns);

  return (
    <Stagger style={styles.grid} itemStyle={{ width: cellWidth }}>
      {children}
    </Stagger>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
