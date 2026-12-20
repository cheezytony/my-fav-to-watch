import { router, useNavigation } from 'expo-router';
import { CircleX, CircleCheck, Info, type LucideIcon } from 'lucide-react-native';
import { type ReactElement, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SheetContainer } from '@/components/layout/sheet-container';
import { AppText } from '@/components/ui/app-text';
import { useSheets } from '@/context/sheet-context';
import { COLORS, PALETTE, SPACING } from '@/theme';

const ICONS: Record<'success' | 'info' | 'error', { icon: LucideIcon; color: string }> = {
  success: { icon: CircleCheck, color: PALETTE.green },
  info: { icon: Info, color: PALETTE.orange },
  error: { icon: CircleX, color: PALETTE.danger },
};

const NOTICE_MS = 3200;

/** A short notification that slides up and leaves by itself; tapping the overlay or swiping it down closes it sooner. */
const NoticeSheet = (): ReactElement => {
  const { currentNotice } = useSheets();
  const navigation = useNavigation();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (navigation.isFocused() && router.canGoBack()) {
        router.back();
      }
    }, NOTICE_MS);

    return () => clearTimeout(timer);
  }, [navigation]);

  const tone = ICONS[currentNotice?.tone ?? 'info'];
  const Icon = tone.icon;

  return (
    <SheetContainer>
      <View style={styles.row} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <Icon size={28} color={tone.color} />
        <View style={styles.body}>
          <AppText variant="subheading">{currentNotice?.title ?? 'Done'}</AppText>
          {currentNotice?.body ? (
            <AppText variant="body" color={COLORS.text.secondary}>
              {currentNotice.body}
            </AppText>
          ) : null}
        </View>
      </View>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  body: { flex: 1, gap: SPACING.xxs },
});

export default NoticeSheet;
