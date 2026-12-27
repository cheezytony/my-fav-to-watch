import { AppState, type AppStateStatus, Platform } from 'react-native';
import { setClosing, setLeaving } from './held-writes';

/**
 * Sends held changes as soon as the person leaves: the tab is hidden or closed on the web, or the
 * app goes to the background on a phone. Nothing waiting is lost; when the page itself is closing,
 * the request is sent with keepalive so it outlives the page. Coming back turns the hold on again.
 */
export const watchLeaving = (): (() => void) => {
  if (Platform.OS !== 'web') {
    const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      setLeaving(status !== 'active');
    });

    return () => subscription.remove();
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  const onVisibility = (): void => setLeaving(document.visibilityState === 'hidden');
  const onPageHide = (): void => setClosing(true);
  // Back from the browser's back-forward cache: the page lives again.
  const onPageShow = (): void => {
    setClosing(false);
    setLeaving(document.visibilityState === 'hidden');
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);

  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
  };
};
