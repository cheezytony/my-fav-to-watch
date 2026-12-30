import type { QueryKey } from '@tanstack/react-query';
import { type ReactElement, type ReactNode, useCallback, useMemo, useRef } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, StyleSheet, View } from 'react-native';
// Gesture Handler's ScrollView lets a drag that starts on a handle inside it win over scrolling. Its RefreshControl
// is the one that ScrollView coordinates with, so a pull never fights a drag.
import { RefreshControl, ScrollView } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useWebPullGesture } from '@/hooks/use-web-pull-gesture';
import { useScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, CONTAINERS, type GradientName, type MeshName, SIZES, SPACING } from '@/theme';
import { ContentFrameContext, contentFrameFor } from './content-frame';
import { MeshBackground } from './mesh-background';
import { type ScreenScroll, ScreenScrollContext } from './screen-scroll';
import { WebPullIndicator } from './web-pull-indicator';
import { FadeIn } from '@/components/motion/fade-in';
import { Presence } from '@/components/motion/presence';

type ScreenProps = {
  children: ReactNode;
  mesh?: MeshName;
  base?: GradientName;
  scroll?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  /** A tab screen: leaves room for the floating tab bar on a phone, and fills the area beside the side nav on bigger screens. */
  withTabBar?: boolean;
  /** Query keys to reload when the person pulls the screen down. Leave out for a screen with nothing fetched. */
  refresh?: readonly QueryKey[];
  /** A panel that sits at the right edge, beside the whole screen, such as an open library entry on a laptop. */
  aside?: ReactNode;
};

const NOTHING_TO_REFRESH: readonly QueryKey[] = [];

export const Screen = ({ children, mesh = 'bloom', base = 'petal', scroll = true, header, footer, withTabBar = false, refresh = NOTHING_TO_REFRESH, aside }: ScreenProps): ReactElement => {
  const insets = useSafeAreaInsets();
  const layout = useScreenLayout();
  const frame = useMemo(() => contentFrameFor(layout, withTabBar), [layout, withTabBar]);
  const pull = usePullToRefresh(refresh);
  // The floating tab bar covers the bottom of the screen: a footer sits above it, and the scroll
  // content only needs room for it when there is no footer in between.
  const tabBarRoom = withTabBar && !layout.wide ? SIZES.tabBarHeight : 0;
  const bottomPad = insets.bottom + (footer ? 0 : tabBarRoom) + SPACING.xxl;
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const webPull = useWebPullGesture({ scrollRef, enabled: scroll && pull.enabled && !pull.native, refreshing: pull.refreshing, onRefresh: pull.onRefresh });
  const offset = useSharedValue(0);
  const metrics = useRef({ offset: 0, content: 0, viewport: 0 });

  const scrollBy = useCallback((delta: number): void => {
    const { content, viewport } = metrics.current;
    const next = Math.min(Math.max(metrics.current.offset + delta, 0), Math.max(content - viewport, 0));

    if (next !== metrics.current.offset) {
      metrics.current.offset = next;
      scrollRef.current?.scrollTo({ y: next, animated: false });
    }
  }, []);

  const screenScroll = useMemo<ScreenScroll>(() => ({ offset, scrollBy }), [offset, scrollBy]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const { y } = event.nativeEvent.contentOffset;

    metrics.current.offset = y;
    offset.set(y);
  };

  return (
    <ContentFrameContext.Provider value={frame}>
      <View style={CONTAINERS.screen}>
        <MeshBackground mesh={mesh} base={base} />
        <View style={styles.row}>
          <View style={styles.fill}>
            <FadeIn style={{ paddingTop: insets.top + SPACING.sm }}>{header}</FadeIn>
            {scroll && pull.enabled && !pull.native ? <WebPullIndicator distance={webPull} refreshing={pull.refreshing} /> : null}
            {scroll ? (
              <ScrollView
                ref={scrollRef}
                style={styles.fill}
                contentContainerStyle={[frame.style, { paddingBottom: bottomPad }]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                refreshControl={
                  pull.enabled && pull.native ? (
                    <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={COLORS.action.active} colors={[COLORS.action.active]} />
                  ) : undefined
                }
                onScroll={onScroll}
                scrollEventThrottle={16}
                onContentSizeChange={(_width, height) => {
                  metrics.current.content = height;
                }}
                onLayout={(event: LayoutChangeEvent) => {
                  metrics.current.viewport = event.nativeEvent.layout.height;
                }}
              >
                <ScreenScrollContext.Provider value={screenScroll}>{children}</ScreenScrollContext.Provider>
              </ScrollView>
            ) : (
              <View style={[styles.fill, frame.style, { paddingBottom: bottomPad }]}>{children}</View>
            )}
            {/* A footer, such as the bar of picked titles, rises into place and folds away, and glides as it grows or shrinks. */}
            <Presence show={Boolean(footer)}>
              <FadeIn style={[frame.style, { paddingBottom: insets.bottom + tabBarRoom + SPACING.lg }]}>{footer}</FadeIn>
            </Presence>
          </View>
          {aside}
        </View>
      </View>
    </ContentFrameContext.Provider>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
});
