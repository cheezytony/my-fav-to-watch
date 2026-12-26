import { router } from 'expo-router';
import { type ReactElement, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { BouquetIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { Stagger } from '@/components/motion/stagger';
import { ListCardSkeleton } from '@/components/skeletons';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useMarkNotificationsRead, useNotifications } from '@/hooks/api/use-people';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { AppNotification } from '@/types';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

const timeAgo = (iso: string): string => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));

  if (minutes < 1) {
    return 'just now';
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.round(minutes / 60);

  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
};

const NotificationsSheet = (): ReactElement => {
  const notifications = useNotifications();
  const markRead = useMarkNotificationsRead();
  const marked = useRef(false);
  const rows = notifications.data?.data ?? [];
  const hasUnread = rows.some((row) => !row.read);

  useEffect(() => {
    if (hasUnread && !marked.current) {
      marked.current = true;
      markRead.mutate();
    }
  }, [hasUnread, markRead]);

  const open = (row: AppNotification): void => {
    if (row.link) {
      router.replace(row.link as Parameters<typeof router.replace>[0]);
    }
  };

  return (
    <SheetContainer snapPoints={SHEET_SNAPS.notifications} title="Notifications">
      {notifications.isLoading ? (
        <SkeletonGroup label="Loading notifications">
          <ListCardSkeleton count={4} leading="none" />
        </SkeletonGroup>
      ) : null}
      {notifications.isError ? <ErrorState message={notifications.error.message} onRetry={() => void notifications.refetch()} /> : null}
      {notifications.isSuccess && rows.length === 0 ? (
        <EmptyState illustration={<BouquetIllustration size={150} />} title="All quiet" body="When friends join your playlists you’ll hear about it here." />
      ) : null}
      <Transition.ScrollView style={styles.list}>
        <Stagger style={styles.listContent}>
          {rows.map((row) => (
            <PressableScale
              pressScale={MOTION.press.scale.card}
              key={row.id}
              accessibilityRole={row.link ? 'button' : 'text'}
              disabled={!row.link}
              onPress={() => open(row)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.dot, !row.read && styles.dotUnread]} />
              <View style={styles.body}>
                <AppText variant="bodyStrong">{row.title}</AppText>
                <AppText variant="body" color={COLORS.text.secondary}>
                  {row.body}
                </AppText>
                <AppText variant="caption" color={COLORS.text.muted}>
                  {timeAgo(row.createdAt)}
                </AppText>
              </View>
            </PressableScale>
          ))}
        </Stagger>
      </Transition.ScrollView>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  listContent: { gap: SPACING.sm },
  row: { flexDirection: 'row', gap: SPACING.md, padding: SPACING.md, borderRadius: SIZES.radius.md, backgroundColor: COLORS.bg.surfaceSoft },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: 'transparent' },
  dotUnread: { backgroundColor: COLORS.action.activeAlt },
  body: { flex: 1, gap: 2 },
  pressed: { opacity: 0.8 },
});

export default withSignedInUser(NotificationsSheet);
