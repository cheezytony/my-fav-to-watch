import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@/types';

/** What the device keeps between visits: the token pair and the profile to show at once. */
export type StoredSession = {
  token: string;
  refreshToken: string;
  user: User;
};

/** localStorage on the web, AsyncStorage on phones. Every tab of the web app shares it. */
export const SESSION_KEY = 'my-fav-to-watch:session';

export const parseStoredSession = (raw: string | null): StoredSession | null => {
  try {
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
};

export const readStoredSession = async (): Promise<StoredSession | null> => {
  try {
    return parseStoredSession(await AsyncStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
};

export const writeStoredSession = async (session: StoredSession | null): Promise<void> => {
  try {
    if (session) {
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      await AsyncStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Storage can be blocked (a sandboxed web preview). The session still lives for this visit.
  }
};

/** Swaps in a rotated pair, keeping the stored profile. Does nothing once the session is gone. */
export const writeStoredTokens = async (tokens: { token: string; refreshToken: string }): Promise<void> => {
  const stored = await readStoredSession();

  if (stored) {
    await writeStoredSession({ ...stored, ...tokens });
  }
};
