import { BellPlus, BellRing } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { subscribeButtonLabel } from '@/features/updates/updates';
import { useSetSubscription, useSubscriptionStatus } from '@/hooks/api/use-updates';
import { COLORS } from '@/theme';
import type { SubscriptionTargetType } from '@/types';

type SubscribeButtonProps = {
  type: SubscriptionTargetType;
  id: string;
  /** The playlist's or group's name, or the library owner's name, for the Undo note. */
  name: string;
};

/** A bell in a page's header: subscribe to its updates, or stop. Filled in while subscribed. */
export const SubscribeButton = ({ type, id, name }: SubscribeButtonProps): ReactElement => {
  const status = useSubscriptionStatus(type, id);
  const setSubscription = useSetSubscription();
  const subscribed = status.data?.data.subscribed ?? false;

  return (
    <IconButton
      label={subscribeButtonLabel(type, subscribed)}
      tone={subscribed ? 'dark' : 'glass'}
      icon={subscribed ? <BellRing size={19} color={COLORS.text.inverse} /> : <BellPlus size={19} color={COLORS.text.primary} />}
      onPress={() => {
        if (status.isSuccess) {
          setSubscription.mutate({ type, id, name, subscribed: !subscribed });
        }
      }}
    />
  );
};
