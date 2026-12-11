import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { SPACING } from '@/theme';

export const SectionTitle = ({ title, right }: { title: string; right?: ReactNode }): ReactElement => (
  <View style={styles.row}>
    <AppText variant="subheading" accessibilityRole="header">
      {title}
    </AppText>
    {right}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACING.sm },
});
