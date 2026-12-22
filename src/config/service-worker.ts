import { Platform } from 'react-native';

export const SERVICE_WORKER_URL = '/sw.js';

type ServiceWorkerHost = {
  isDev: boolean;
  isWeb: boolean;
  hasServiceWorker: boolean;
  isSecure: boolean;
};

/**
 * The service worker only runs in production web builds, served over HTTPS (or localhost). In development it would
 * keep serving old bundles while Metro rebuilds them.
 */
export const canRegisterServiceWorker = ({ isDev, isWeb, hasServiceWorker, isSecure }: ServiceWorkerHost): boolean =>
  !isDev && isWeb && hasServiceWorker && isSecure;

const currentHost = (): ServiceWorkerHost => ({
  isDev: __DEV__,
  isWeb: Platform.OS === 'web',
  hasServiceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  isSecure: typeof window !== 'undefined' && window.isSecureContext,
});

/**
 * Registers the web app's service worker (built by scripts/pwa/), which lets the app be installed and open offline.
 * A new deploy takes over on its own: pages load from the network first, so the next launch has the new bundle.
 */
export const registerServiceWorker = (host: ServiceWorkerHost = currentHost()): void => {
  if (!canRegisterServiceWorker(host)) {
    return;
  }

  navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: '/' }).catch(() => {
    // An app that can't be installed still works, so a failed registration only costs the offline copy.
  });
};
