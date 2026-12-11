import type { ReactElement, ReactNode } from 'react';
import { ScrollView, type ScrollViewProps, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTAINERS, type GradientName, type MeshName, SIZES, SPACING } from '@/theme';
import { MeshBackground } from './mesh-background';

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
  const bottomPad = insets.bottom + (withTabBar ? SIZES.tabBarHeight + SPACING.xxl : SPACING.xxl);

  return (
    <View style={CONTAINERS.screen}>
      <MeshBackground mesh={mesh} base={base} />
      <View style={{ paddingTop: insets.top + SPACING.sm }}>{header}</View>
      {scroll ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[CONTAINERS.content, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, CONTAINERS.content, { paddingBottom: bottomPad }]}>{children}</View>
      )}
      {footer ? <View style={[CONTAINERS.content, { paddingBottom: insets.bottom + SPACING.lg }]}>{footer}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
