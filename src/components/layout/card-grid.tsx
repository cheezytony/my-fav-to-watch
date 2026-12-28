import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Stagger } from '@/components/motion/stagger';
import { SPACING } from '@/theme';
import { useContentFrame } from './content-frame';

type CardGridProps = {
  children: ReactNode;
};

const GAP = SPACING.md;

/**
 * Library titles, playlists and groups side by side on tablets and bigger screens: two to four columns.
 * On a phone the screen lists the cards straight in its own stagger, so this is only used when the layout is wide.
 * The cards stagger in one after another, and rows added later stagger in as their own batch.
 */
export const CardGrid = ({ children }: CardGridProps): ReactElement => {
  const { layout, width } = useContentFrame();
  const columns = layout.columns;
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
