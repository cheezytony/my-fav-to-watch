import type { QueryKey } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactElement, type ReactNode, useRef } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MeshBackground } from '@/components/layout/mesh-background';
import { WebPullIndicator } from '@/components/layout/web-pull-indicator';
import { useStaggered } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useWebPullGesture } from '@/hooks/use-web-pull-gesture';
import { CONTAINERS, LIGHT_COLORS, type GradientName, type MeshName, SIZES, SPACING } from '@/theme';

type StepShellProps = {
  /** Leave both out for a screen outside the numbered steps, such as signing in. */
  step?: number;
  total?: number;
  title: string;
  body: string;
  mesh: MeshName;
  base: GradientName;
  children: ReactNode;
  footer: ReactNode;
  /** Query keys to reload when the person pulls the step down. Leave out for a step with nothing fetched. */
  refresh?: readonly QueryKey[];
};

const NOTHING_TO_REFRESH: readonly QueryKey[] = [];

/** Shared frame for the sign-up steps: bold mesh, progress pips, a glass card for the form. */
export const StepShell = ({ step, total, title, body, mesh, base, children, footer, refresh = NOTHING_TO_REFRESH }: StepShellProps): ReactElement => {
  const insets = useSafeAreaInsets();
  const pull = usePullToRefresh(refresh);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const webPull = useWebPullGesture({ scrollRef, enabled: pull.enabled && !pull.native, refreshing: pull.refreshing, onRefresh: pull.onRefresh });
  // Progress, titles, the form card and the footer fade up one after another.
  const parts = useStaggered([
    step && total ? (
      <View key="pips" style={styles.pips} accessibilityLabel={`Step ${step} of ${total}`}>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={[styles.pip, index < step && styles.pipDone]} />
        ))}
      </View>
    ) : null,
    <View key="titles" style={styles.titles}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="body" color={LIGHT_COLORS.text.secondary}>
        {body}
      </AppText>
    </View>,
    <GlassSurface key="card" strong style={styles.card}>
      {children}
    </GlassSurface>,
    <View key="footer" style={styles.footer}>
      {footer}
    </View>,
  ]);

  return (
    <View style={CONTAINERS.screen}>
      <MeshBackground mesh={mesh} base={base} flowers />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {pull.enabled && !pull.native ? <WebPullIndicator distance={webPull} refreshing={pull.refreshing} /> : null}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[CONTAINERS.content, styles.scroll, { paddingTop: insets.top + SPACING.xl, paddingBottom: insets.bottom + SPACING.xl }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            pull.enabled && pull.native ? (
              <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={LIGHT_COLORS.action.active} colors={[LIGHT_COLORS.action.active]} />
            ) : undefined
          }
        >
          {parts}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

export const backOr = (fallback: '/welcome' | '/about-you' | '/taste'): void => {
  if (router.canGoBack()) {
    router.back();

    return;
  }

  router.replace(fallback);
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { gap: SPACING.xl, flexGrow: 1 },
  pips: { flexDirection: 'row', gap: SPACING.xs },
  pip: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  pipDone: { backgroundColor: LIGHT_COLORS.action.negative },
  titles: { gap: SPACING.sm },
  card: { borderRadius: SIZES.radius.xl, padding: SPACING.xl, gap: SPACING.lg },
  footer: { gap: SPACING.md, marginTop: 'auto' },
});
