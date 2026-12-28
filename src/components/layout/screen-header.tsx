import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { COLORS, SPACING } from '@/theme';
import { useContentFrame } from './content-frame';

type ScreenHeaderProps = {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  large?: boolean;
};

export const goBackOr = (fallback: string): void => {
  if (router.canGoBack()) {
    router.back();

    return;
  }

  router.replace(fallback);
};

/**
 * On a phone, with a title, the title (and the back button, if any) come first and the actions sit on their own row
 * underneath, spread to both ends. On bigger screens the actions sit at the right of the title instead.
 * Without a title, the back button and actions share a single row.
 */
export const ScreenHeader = ({ title, subtitle, back = false, right, large = false }: ScreenHeaderProps): ReactElement => {
  const frame = useContentFrame();
  const wide = frame.layout.wide;
  const backButton = back ? <IconButton label="Go back" icon={<ChevronLeft size={22} color={COLORS.text.primary} />} onPress={() => goBackOr('/library')} /> : null;

  if (!title) {
    return (
      <View style={[frame.style, styles.wrap]}>
        <View style={styles.bar}>
          {backButton ?? <View />}
          <View style={styles.right}>{right}</View>
        </View>
      </View>
    );
  }

  return (
    <View style={[frame.style, styles.wrap, wide && styles.wideWrap]}>
      <View style={[styles.titleRow, wide && styles.wideTitle]}>
        {backButton}
        <View style={styles.titles}>
          <AppText variant={large ? 'title' : 'heading'} accessibilityRole="header">
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="body" color={COLORS.text.secondary}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
      {right ? <View style={wide ? styles.right : styles.actions}>{right}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md, paddingBottom: SPACING.md },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  right: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  titles: { flex: 1, gap: SPACING.xxs },
  wideWrap: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', paddingTop: SPACING.lg },
  wideTitle: { flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: SPACING.sm },
});
