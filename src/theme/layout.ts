import { StyleSheet } from 'react-native';
import { SPACING, type SpacingKey } from './spacing';

/** Stack helpers, so screens compose rows and columns from the spacing scale. */
export const LAYOUT = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  column: { flexDirection: 'column' },
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  absoluteFill: StyleSheet.absoluteFill,
});

export const gap = (key: SpacingKey): { gap: number } => ({ gap: SPACING[key] });
