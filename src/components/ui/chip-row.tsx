import type { ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { COLORS, SPACING } from '@/theme';
import { AppText } from './app-text';

type ChipRowProps = {
  label: string;
  children: ReactElement[];
};

/** One labelled row of chips that scrolls sideways, so a long list never pushes what is below it down. */
export const ChipRow = ({ label, children }: ChipRowProps): ReactElement => (
  <View style={styles.group}>
    <AppText variant="label" color={COLORS.text.secondary}>
      {label}
    </AppText>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
      {children}
    </ScrollView>
  </View>
);

const styles = StyleSheet.create({
  group: { gap: SPACING.xs },
  row: { gap: SPACING.xs, paddingRight: SPACING.md },
});
