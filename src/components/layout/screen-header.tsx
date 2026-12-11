import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { COLORS, CONTAINERS, SPACING } from '@/theme';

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

export const ScreenHeader = ({ title, subtitle, back = false, right, large = false }: ScreenHeaderProps): ReactElement => (
  <View style={[CONTAINERS.content, styles.wrap]}>
    <View style={styles.bar}>
      {back ? <IconButton label="Go back" icon={<ChevronLeft size={22} color={COLORS.text.primary} />} onPress={() => goBackOr('/library')} /> : <View />}
      <View style={styles.right}>{right}</View>
    </View>
    {title ? (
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
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md, paddingBottom: SPACING.md },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  right: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  titles: { gap: SPACING.xs },
});
