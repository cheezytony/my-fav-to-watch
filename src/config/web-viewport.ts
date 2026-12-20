import { Platform } from 'react-native';

export const WEB_VIEWPORT_STYLE_ID = 'my-fav-to-watch-viewport';

/**
 * Pins the app to the browser window. An open sheet's frame reaches past the bottom of the screen, and without this
 * the page could scroll: focusing an input in a sheet let the browser slide the whole app up and show blank page
 * where the sheet and its overlay had been. `clip` (unlike `hidden`) also stops the browser scrolling it by script.
 */
export const WEB_VIEWPORT_CSS = `
html, body { overscroll-behavior: none; }
#root { position: fixed; inset: 0; overflow: hidden; overflow: clip; }
`;

export const lockWebViewport = (): void => {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById(WEB_VIEWPORT_STYLE_ID)) {
    return;
  }

  const style = document.createElement('style');

  style.id = WEB_VIEWPORT_STYLE_ID;
  style.textContent = WEB_VIEWPORT_CSS;
  document.head.appendChild(style);
};
