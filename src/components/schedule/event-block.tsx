import { Check, Pin } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { formatTime } from '@/features/schedule/calendar';
import { episodeCode, statusLabel } from '@/features/schedule/labels';
import { MOTION, SIZES, SPACING } from '@/theme';
import type { WatchEvent } from '@/types';
import { eventLook } from './event-colors';

type EventBlockProps = {
  event: WatchEvent;
  /** Height in pixels: short blocks show the title only. */
  height: number;
  onPress: (event: WatchEvent) => void;
};

/** One watch in a time column, sized to its length. */
export const EventBlock = ({ event, height, onPress }: EventBlockProps): ReactElement => {
  const look = eventLook(event);
  const code = episodeCode(event);
  const roomy = height >= 44;

  return (
    <PressableScale
      pressScale={MOTION.press.scale.card}
      accessibilityRole="button"
      accessibilityLabel={`${event.item.title}${code ? `, ${code}` : ''}, ${formatTime(new Date(event.startsAt))}, ${statusLabel(event)}`}
      onPress={() => onPress(event)}
      style={[
        styles.block,
        {
          height: Math.max(18, height - 2),
          backgroundColor: look.fill,
          borderColor: look.border,
          borderStyle: look.dashed ? 'dashed' : 'solid',
          opacity: look.faded ? 0.5 : 1,
        },
      ]}
    >
      <View style={styles.row}>
        <AppText variant="caption" color={look.text} numberOfLines={1} style={styles.title}>
          {event.item.title}
        </AppText>
        {event.status === 'watched' ? <Check size={12} color={look.text} /> : null}
        {event.pinned && event.planId ? <Pin size={11} color={look.text} /> : null}
      </View>
      {roomy ? (
        <AppText variant="caption" color={look.text} numberOfLines={1} style={styles.meta}>
          {[code, formatTime(new Date(event.startsAt))].filter(Boolean).join(' · ')}
        </AppText>
      ) : null}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  block: {
    borderRadius: SIZES.radius.sm - 4,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flex: 1, fontWeight: '700' },
  meta: { fontSize: 11, lineHeight: 14 },
});
