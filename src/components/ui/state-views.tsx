import type { ReactElement, ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { COLORS, SPACING } from '@/theme';
import { AppText } from './app-text';
import { Button } from './button';

export const LoadingState = ({ label = 'Loading' }: { label?: string }): ReactElement => (
  <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label}>
    <ActivityIndicator color={COLORS.action.active} size="large" />
    <AppText variant="label" color={COLORS.text.secondary}>
      {label}
    </AppText>
  </View>
);

export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }): ReactElement => (
  <View style={styles.center} accessibilityRole="alert">
    <AppText variant="subheading" align="center">
      That didn’t load
    </AppText>
    <AppText variant="body" color={COLORS.text.secondary} align="center">
      {message}
    </AppText>
    {onRetry ? <Button label="Try again" tone="negative" size="md" fullWidth={false} onPress={onRetry} /> : null}
  </View>
);

type EmptyStateProps = {
  illustration: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
};

export const EmptyState = ({ illustration, title, body, action }: EmptyStateProps): ReactElement => (
  <View style={styles.center}>
    {illustration}
    <AppText variant="heading" align="center">
      {title}
    </AppText>
    <AppText variant="body" color={COLORS.text.secondary} align="center" style={styles.body}>
      {body}
    </AppText>
    {action}
  </View>
);

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.huge,
    paddingHorizontal: SPACING.xl,
  },
  body: { maxWidth: 320 },
});
