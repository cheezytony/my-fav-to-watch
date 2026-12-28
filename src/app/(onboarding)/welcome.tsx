import { router } from 'expo-router';
import { type ComponentRef, type ReactElement, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListenIllustration, ShareIllustration, WatchIllustration } from '@/components/illustrations/illustrations';
import { MeshBackground } from '@/components/layout/mesh-background';
import { FadeIn } from '@/components/motion/fade-in';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { pageForOffset } from '@/features/onboarding/carousel';
import { CONTAINERS, LIGHT_COLORS, type GradientName, type MeshName, SIZES, SPACING } from '@/theme';

type Slide = {
  key: string;
  eyebrow: string;
  title: string;
  body: string;
  mesh: MeshName;
  base: GradientName;
  art: (size: number) => ReactElement;
};

const SLIDES: Slide[] = [
  {
    key: 'watch',
    eyebrow: 'Watch',
    title: 'Every film and show you loved, in one place',
    body: 'Log what you watched, rate it, and keep a note for future you.',
    mesh: 'sunrise',
    base: 'sunrise',
    art: (size) => <WatchIllustration size={size} />,
  },
  {
    key: 'listen',
    eyebrow: 'Listen',
    title: 'And the albums you kept on repeat',
    body: 'Albums and tracks sit right next to your movies, all on your public profile.',
    mesh: 'ember',
    base: 'ember',
    art: (size) => <ListenIllustration size={size} />,
  },
  {
    key: 'share',
    eyebrow: 'Share',
    title: 'Make playlists with friends',
    body: 'Keep them public or private. Friends join with an invite code or by scanning your QR code.',
    mesh: 'marigold',
    base: 'marigold',
    art: (size) => <ShareIllustration size={size} />,
  },
];

const SlideBackground = ({ slide, index, position, width }: { slide: Slide; index: number; position: SharedValue<number>; width: number }): ReactElement => {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(position.value / Math.max(width, 1), [index - 1, index, index + 1], [0, 1, 0], 'clamp'),
  }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <MeshBackground mesh={slide.mesh} base={slide.base} flowers />
    </Animated.View>
  );
};

const WelcomeScreen = (): ReactElement => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const position = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const artSize = Math.min(width - SPACING.huge, height * 0.42, 360);
  const isLast = index === SLIDES.length - 1;

  // The card follows the page as soon as the swipe passes halfway: the web never sends onMomentumScrollEnd.
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const page = pageForOffset(offsetX, width, SLIDES.length);

    position.value = offsetX;
    setIndex((current) => (current === page ? current : page));
  };

  const goTo = (next: number): void => {
    scroller.current?.scrollTo({ x: next * width, animated: true });
    setIndex(next);
  };

  return (
    <View style={CONTAINERS.screen}>
      {SLIDES.map((slide, slideIndex) => (
        <SlideBackground key={slide.key} slide={slide} index={slideIndex} position={position} width={width} />
      ))}
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.fill}
      >
        {SLIDES.map((slide) => (
          <View key={slide.key} style={[styles.slide, { width, paddingTop: insets.top + SPACING.xxxl }]}>
            {slide.art(artSize)}
          </View>
        ))}
      </ScrollView>
      <FadeIn delay={120} style={[CONTAINERS.content, { paddingBottom: insets.bottom + SPACING.lg }]}>
        <GlassSurface strong style={styles.card}>
          <AppText variant="overline" color={LIGHT_COLORS.text.accent}>
            {SLIDES[index].eyebrow.toUpperCase()}
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            {SLIDES[index].title}
          </AppText>
          <AppText variant="body" color={LIGHT_COLORS.text.secondary}>
            {SLIDES[index].body}
          </AppText>
          <View style={styles.dots} accessibilityLabel={`Page ${index + 1} of ${SLIDES.length}`}>
            {SLIDES.map((slide, dotIndex) => (
              <View key={slide.key} style={[styles.dot, dotIndex === index && styles.dotActive]} />
            ))}
          </View>
          <Button label={isLast ? 'Create my profile' : 'Next'} tone="positive" onPress={() => (isLast ? router.push('/about-you') : goTo(index + 1))} />
          {isLast ? (
            <Button label="I already have an account" tone="negative" onPress={() => router.push('/sign-in')} />
          ) : (
            <Button label="Skip intro" tone="negative" onPress={() => goTo(SLIDES.length - 1)} />
          )}
        </GlassSurface>
      </FadeIn>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  slide: { alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: SIZES.radius.xl, padding: SPACING.xl, gap: SPACING.md },
  dots: { flexDirection: 'row', gap: SPACING.xs, marginVertical: SPACING.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(29,20,36,0.18)' },
  dotActive: { width: 24, backgroundColor: LIGHT_COLORS.action.active },
});

export default WelcomeScreen;
