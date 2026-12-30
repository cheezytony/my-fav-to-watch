import { X } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { type ScreenSize, useScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, SPACING } from '@/theme';

/** How wide the panel is on each screen size, from the design boards. Phones open a sheet instead. */
export const SIDE_PANEL_WIDTH: Record<ScreenSize, number> = { phone: 0, tablet: 372, laptop: 392, large: 440 };

type SidePanelProps = {
  /** The small capitals at the top, such as "In your library". */
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons pinned under the scrolling body, such as Save. */
  footer?: ReactNode;
};

/**
 * A panel down the right edge of a screen, beside the list it belongs to, as the laptop and large
 * boards show for an open library entry. It holds a scrolling body and, optionally, a row of buttons.
 */
export const SidePanel = ({ title, onClose, children, footer }: SidePanelProps): ReactElement => {
  const { size } = useScreenLayout();
  const insets = useSafeAreaInsets();

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(140)}
      accessibilityLabel={title}
      style={[styles.panel, { width: SIDE_PANEL_WIDTH[size], paddingTop: insets.top }]}
    >
      <View style={styles.top}>
        <AppText variant="overline" color={COLORS.text.muted} accessibilityRole="header">
          {title}
        </AppText>
        <IconButton label="Close" icon={<X size={18} color={COLORS.text.primary} />} onPress={onClose} />
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>{footer}</View> : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  panel: {
    height: '100%',
    backgroundColor: COLORS.bg.glass,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border.glass,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.xxl, paddingTop: 18 },
  body: { flex: 1 },
  content: { gap: 22, paddingHorizontal: SPACING.xxl, paddingTop: SPACING.lg, paddingBottom: SPACING.xxl },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xxl,
    paddingTop: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
  },
});
