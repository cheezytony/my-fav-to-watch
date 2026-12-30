import { router } from 'expo-router';
import { CalendarPlus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { rememberItems } from '@/api/item-memory';
import { Button } from '@/components/ui/button';
import { COLORS } from '@/theme';
import type { MediaItem } from '@/types';

/** Opens scheduling for a film or show. Music has no place on the watch calendar. */
export const ScheduleButton = ({ item }: { item: MediaItem }): ReactElement | null => {
  if (item.kind !== 'movie' && item.kind !== 'show') {
    return null;
  }

  return (
    <Button
      label={item.kind === 'show' ? 'Schedule episodes' : 'Schedule'}
      tone="light"
      size="md"
      icon={<CalendarPlus size={18} color={COLORS.text.primary} />}
      onPress={() => {
        rememberItems([item]);
        router.push({ pathname: '/sheets/schedule-watch', params: { itemId: item.id } });
      }}
    />
  );
};
