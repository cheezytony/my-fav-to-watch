import { type ReactElement, type ReactNode, useCallback, useMemo, useRef } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ScrollViewProps, StyleSheet, View } from 'react-native';
// Gesture Handler's ScrollView lets a drag that starts on a handle inside it win over scrolling.
import { ScrollView } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTAINERS, type GradientName, type MeshName, SIZES, SPACING } from '@/theme';
import { MeshBackground } from './mesh-background';
import { type ScreenScroll, ScreenScrollContext } from './screen-scroll';
import { FadeIn } from '@/components/motion/fade-in';

type ScreenProps = {
  children: ReactNode;
  mesh?: MeshName;
  base?: GradientName;
  scroll?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  /** Leaves room for the floating tab bar. */
  withTabBar?: boolean;
  refreshControl?: ScrollViewProps['refreshControl'];
};

export const Screen = ({ children, mesh = 'bloom', base = 'petal', scroll = true, header, footer, withTabBar = false, refreshControl }: ScreenProps): ReactElement => {
  const insets = useSafeAreaInsets();
  // The floating tab bar covers the bottom of the screen: a footer sits above it, and the scroll
  // content only needs room for it when there is no footer in between.
  const tabBarRoom = withTabBar ? SIZES.tabBarHeight : 0;
  const bottomPad = insets.bottom + (footer ? 0 : tabBarRoom) + SPACING.xxl;
  const scrollRef = useRef<ScrollViewInstance | null>(null);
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
    <View style={CONTAINERS.screen}>
      <MeshBackground mesh={mesh} base={base} />
      <FadeIn style={{ paddingTop: insets.top + SPACING.sm }}>{header}</FadeIn>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={[CONTAINERS.content, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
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
        <View style={[styles.fill, CONTAINERS.content, { paddingBottom: bottomPad }]}>{children}</View>
      )}
      {footer ? <FadeIn style={[CONTAINERS.content, { paddingBottom: insets.bottom + tabBarRoom + SPACING.lg }]}>{footer}</FadeIn> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
