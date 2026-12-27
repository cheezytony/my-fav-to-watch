import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { PULL_THRESHOLD } from '@/features/refresh/web-pull';
import { COLORS } from '@/theme';

/** The room the spinner keeps while a refresh loads. */
const SPINNER_ROOM = 48;

type WebPullIndicatorProps = {
  /** How far the page is pulled, in points. */
  distance: number;
  refreshing: boolean;
};

/**
 * The web's stand-in for RefreshControl: it sits above the scrolling content, opens as the page is pulled down,
 * fades the spinner in on the way to the threshold, and keeps it showing while the refresh loads.
 */
export const WebPullIndicator = ({ distance, refreshing }: WebPullIndicatorProps): ReactElement | null => {
  if (!refreshing && distance <= 0) {
    return null;
  }

  const height = refreshing ? Math.max(distance, SPINNER_ROOM) : distance;
  const opacity = refreshing ? 1 : Math.min(distance / PULL_THRESHOLD, 1);

  return (
    <View style={[styles.room, { height }]} accessibilityRole="progressbar" accessibilityLabel={refreshing ? 'Refreshing' : 'Pull to refresh'}>
      <ActivityIndicator color={COLORS.action.active} animating={refreshing || distance > 0} style={{ opacity }} />
    </View>
  );
};

const styles = StyleSheet.create({
  room: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
