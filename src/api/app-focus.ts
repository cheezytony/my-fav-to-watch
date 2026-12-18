import { focusManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus, Platform } from 'react-native';

/**
 * On phones, tells TanStack Query when the app returns to the foreground, so stale data is
 * fetched again. The web already does this through the page's visibility events.
 */
export const watchAppFocus = (): (() => void) => {
  if (Platform.OS === 'web') {
    return () => undefined;
  }

  const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
  });

  return () => subscription.remove();
};
