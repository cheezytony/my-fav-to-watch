import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { QUERY_KEYS } from '@/api/query-keys';
import { useSchedulePrompts } from '@/hooks/api/use-schedule';

/**
 * Runs while the signed-in app is open: asks the server every few minutes for watches that just
 * ended, which sends their "did you watch it?" asks, and refreshes the bell so they show at once.
 */
export const ScheduleAsks = (): null => {
  const prompts = useSchedulePrompts(true);
  const queryClient = useQueryClient();
  const count = prompts.data?.data.length ?? 0;

  useEffect(() => {
    if (prompts.dataUpdatedAt > 0) {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
    }
  }, [count, prompts.dataUpdatedAt, queryClient]);

  return null;
};
