/**
 * The web address of the app. Share links and QR codes point here, so a phone's own camera
 * opens them in the browser, and the installed app can claim the same links later.
 */
export const APP_URL = (process.env.EXPO_PUBLIC_APP_URL || 'https://my-fav-to-watch.vercel.app').replace(/\/+$/, '');

/** The address without https://, for showing under a profile. */
export const APP_HOST = APP_URL.replace(/^https?:\/\//, '');
