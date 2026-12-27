import type { ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useColors } from '@/context/tone-context';
import { SPACING } from '@/theme';
import { AppText } from './app-text';

type ChipRowProps = {
  label: string;
  children: ReactElement[];
};

/** One labelled row of chips that scrolls sideways, so a long list never pushes what is below it down. */
export const ChipRow = ({ label, children }: ChipRowProps): ReactElement => {
  const colors = useColors();

  return (
    <View style={styles.group}>
      <AppText variant="label" color={colors.text.secondary}>
        {label}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
        {children}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  group: { gap: SPACING.xs },
  row: { gap: SPACING.xs, paddingRight: SPACING.md },
});
