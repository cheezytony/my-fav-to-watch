import { AxiosError } from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import { existingSubscription, pushAvailability, type PushState, subscribe, unsubscribe } from '@/features/schedule/web-push';
import { useApiRequest } from './use-api-request';

export type WebPush = {
  /** null while the server's key and this browser's state are read. no-server: the API sends no web push. */
  state: PushState | 'no-server' | null;
  busy: boolean;
  error: string | null;
  turnOn: () => Promise<void>;
  turnOff: () => Promise<void>;
};

/** Web push for "did you watch it?" asks on this browser: whether it's on, and turning it on or off. */
export const useWebPush = (): WebPush => {
  const key = useApiRequest<{ publicKey: string | null }>({ key: QUERY_KEYS.pushKey, url: '/push/key' });
  const publicKey = key.data?.data.publicKey ?? null;
  const [state, setState] = useState<WebPush['state']>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!key.isSuccess) {
      return;
    }

    if (!publicKey) {
      setState('no-server');

      return;
    }

    const available = pushAvailability();

    if (available !== 'off') {
      setState(available);

      return;
    }

    let live = true;

    void existingSubscription()
      .then(async (subscription) => {
        if (subscription) {
          // Saved again each time, so a browser that signed in as someone else now asks this person.
          await api.post('/push/subscriptions', subscription);
        }

        if (live) {
          setState(subscription ? 'on' : 'off');
        }
      })
      .catch(() => {
        if (live) {
          setState('off');
        }
      });

    return () => {
      live = false;
    };
  }, [key.isSuccess, publicKey]);

  const turnOn = useCallback(async (): Promise<void> => {
    if (!publicKey) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const subscription = await subscribe(publicKey);

      if (!subscription) {
        setState(pushAvailability() === 'blocked' ? 'blocked' : 'off');

        return;
      }

      await api.post('/push/subscriptions', subscription);
      setState('on');
    } catch (failure) {
      setError(
        failure instanceof AxiosError
          ? toApiError(failure).message
          : failure instanceof Error
            ? failure.message
            : 'Reminders couldn’t be turned on. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }, [publicKey]);

  const turnOff = useCallback(async (): Promise<void> => {
    setBusy(true);
    setError(null);

    try {
      const endpoint = await unsubscribe();

      if (endpoint) {
        await api.post('/push/subscriptions/remove', { endpoint });
      }

      setState('off');
    } catch (failure) {
      setError(toApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, turnOn, turnOff };
};
