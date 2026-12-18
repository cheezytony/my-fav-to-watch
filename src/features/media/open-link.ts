import { Linking, Platform } from 'react-native';

/**
 * Opens a music app or streaming service. On a phone, links such as open.spotify.com or
 * netflix.com open the installed app; without the app they open in the browser. On the web they
 * open in a new tab so the app stays where it was.
 */
export const openLink = async (url: string): Promise<void> => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');

    return;
  }

  await Linking.openURL(url);
};
