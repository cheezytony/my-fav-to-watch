import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Poster } from '@/components/media/poster';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { eventSubtitle, timeRange } from '@/features/schedule/labels';
import { useAnswerWatch } from '@/hooks/api/use-schedule';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { WatchEvent } from '@/types';

/** "Did you watch it?" for a watch that ended: watched, move it, or missed. */
export const PromptCard = ({ event }: { event: WatchEvent }): ReactElement => {
  const answer = useAnswerWatch();
  const subtitle = eventSubtitle(event);
  const pending = answer.isPending ? answer.variables?.status : null;

  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.row}>
        <Poster item={event.item} width={52} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{`Did you watch ${event.item.title}?`}</AppText>
          {subtitle ? (
            <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
          <AppText variant="caption" color={COLORS.text.muted}>
            {`${new Date(event.startsAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${timeRange(event)}`}
          </AppText>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          label="Watched"
          tone="positive"
          size="md"
          loading={pending === 'watched'}
          disabled={answer.isPending}
          onPress={() => answer.mutate({ event, status: 'watched' })}
        />
        <Button
          label="Reschedule"
          tone="light"
          size="md"
          disabled={answer.isPending}
          onPress={() => router.push({ pathname: '/sheets/schedule-watch', params: { eventId: event.id } })}
        />
        <Button
          label="Missed"
          tone="ghost"
          size="md"
          loading={pending === 'missed'}
          disabled={answer.isPending}
          onPress={() => answer.mutate({ event, status: 'missed' })}
        />
      </View>
      {answer.isError ? (
        <AppText variant="caption" color={COLORS.text.accent} accessibilityLiveRegion="polite">
          {answer.error.message}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: SIZES.radius.lg,
    borderWidth: 1.5,
    borderColor: COLORS.action.highlight,
    backgroundColor: COLORS.bg.surface,
  },
  row: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});
