import { Platform } from 'react-native';

/**
 * Where web push stands on this device:
 * - unsupported: not a web browser that can take push (or a development build with no service worker)
 * - install-first: an iPhone or iPad browser tab; Safari takes push only once the app is on the Home Screen
 * - blocked: the person said no in the browser, so only the browser's site settings can turn it back on
 * - off: allowed to ask
 * - on: this browser is subscribed
 */
export type PushState = 'unsupported' | 'install-first' | 'blocked' | 'off' | 'on';

type PushHost = {
  isWeb: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  isAppleMobile: boolean;
  isStandalone: boolean;
  permission: 'default' | 'granted' | 'denied' | null;
};

const currentHost = (): PushHost => {
  const isWeb = Platform.OS === 'web' && typeof window !== 'undefined' && typeof navigator !== 'undefined';
  const agent = isWeb ? navigator.userAgent : '';

  return {
    isWeb,
    hasServiceWorker: isWeb && 'serviceWorker' in navigator,
    hasPushManager: isWeb && 'PushManager' in window,
    hasNotification: isWeb && 'Notification' in window,
    // iPadOS reports a Mac, so a Mac with a touch screen counts too.
    isAppleMobile: /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && isWeb && navigator.maxTouchPoints > 1),
    isStandalone:
      isWeb &&
      (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true),
    permission: isWeb && 'Notification' in window ? Notification.permission : null,
  };
};

/** What the device allows before asking anything of the browser's push service. */
export const pushAvailability = (host: PushHost = currentHost()): Exclude<PushState, 'on'> => {
  if (!host.isWeb) {
    return 'unsupported';
  }

  if (host.isAppleMobile && !host.isStandalone) {
    return 'install-first';
  }

  if (!host.hasServiceWorker || !host.hasPushManager || !host.hasNotification) {
    return 'unsupported';
  }

  return host.permission === 'denied' ? 'blocked' : 'off';
};

/** A VAPID key as push services want it: URL-safe base64 to bytes. */
export const keyBytes = (base64: string): Uint8Array<ArrayBuffer> => {
  const padded = `${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));

  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }

  return bytes;
};

/** The service worker, if one is running. In development there is none, so push stays off. */
const registration = async (): Promise<ServiceWorkerRegistration | null> =>
  (await navigator.serviceWorker.getRegistration('/')) ?? null;

export type PushSubscriptionJson = { endpoint: string; keys: { p256dh: string; auth: string } };

/** This browser's subscription, if it has one. */
export const existingSubscription = async (): Promise<PushSubscriptionJson | null> => {
  if (pushAvailability() !== 'off') {
    return null;
  }

  const subscription = await (await registration())?.pushManager.getSubscription();

  return subscription ? (subscription.toJSON() as PushSubscriptionJson) : null;
};

/** Asks the browser for permission and subscribes. Must run from a tap. Null when the person says no. */
export const subscribe = async (publicKey: string): Promise<PushSubscriptionJson | null> => {
  const ready = await registration();

  if (!ready) {
    throw new Error('Reminders need the installed app or a fresh load of the site. Try again after reloading.');
  }

  const permission = await Notification.requestPermission();

  if (permission !== 'granted') {
    return null;
  }

  const subscription =
    (await ready.pushManager.getSubscription()) ??
    (await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));

  return subscription.toJSON() as PushSubscriptionJson;
};

/** Drops this browser's subscription. Gives back the address it had, to tell the server. */
export const unsubscribe = async (): Promise<string | null> => {
  const subscription = await (await registration())?.pushManager.getSubscription();

  if (!subscription) {
    return null;
  }

  await subscription.unsubscribe();

  return subscription.endpoint;
};

