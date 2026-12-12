import { router } from 'expo-router';
import { type ReactElement, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { SheetContainer } from '@/components/layout/sheet-container';
import { Button } from '@/components/ui/button';
import { useSheets } from '@/context/sheet-context';
import { SPACING } from '@/theme';

/**
 * Blocking alert. It can't be swiped or tapped away: the person picks one of the two buttons.
 * Green moves forward, black backs out. For a destructive choice the destructive button is the black one.
 */
const ConfirmSheet = (): ReactElement => {
  const { pendingConfirm, resolveConfirm } = useSheets();
  const choice = useRef(false);
  const resolveRef = useRef(resolveConfirm);

  resolveRef.current = resolveConfirm;

  // Answer once the sheet has fully closed, so whatever the caller does next
  // (navigate away, open another sheet) doesn't collide with this sheet's exit.
  useEffect(() => () => resolveRef.current(choice.current), []);

  const answer = (result: boolean): void => {
    choice.current = result;
    router.back();
  };

  if (!pendingConfirm) {
    return (
      <SheetContainer title="Nothing to confirm">
        <Button label="Close" tone="negative" onPress={() => answer(false)} />
      </SheetContainer>
    );
  }

  const danger = pendingConfirm.tone === 'danger';
  const confirmButton = <Button label={pendingConfirm.confirmLabel} tone={danger ? 'negative' : 'positive'} onPress={() => answer(true)} />;
  const cancelButton = <Button label={pendingConfirm.cancelLabel ?? 'Cancel'} tone={danger ? 'positive' : 'negative'} onPress={() => answer(false)} />;

  return (
    <SheetContainer title={pendingConfirm.title} subtitle={pendingConfirm.message} dismissible={false}>
      <View style={styles.buttons}>
        {danger ? cancelButton : confirmButton}
        {danger ? confirmButton : cancelButton}
      </View>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  buttons: { gap: SPACING.sm },
});

export default ConfirmSheet;
