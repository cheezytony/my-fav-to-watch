import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'my-fav-to-watch:pending-invite';

/** Keeps an invite code opened before sign-up, so it can be offered once the profile exists. */
export const savePendingInvite = async (code: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEY, code);
  } catch {
    // Storage can be blocked; the person can still type the code later.
  }
};

/** Reads and forgets the saved invite code. */
export const takePendingInvite = async (): Promise<string | null> => {
  try {
    const code = await AsyncStorage.getItem(KEY);

    if (code) {
      await AsyncStorage.removeItem(KEY);
    }

    return code;
  } catch {
    return null;
  }
};
