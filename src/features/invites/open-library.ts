import { router } from 'expo-router';
import { takePendingInvite } from './pending-invite';

/** Goes to the library, then opens an invite the person followed before they had a profile. */
export const openLibrary = async (): Promise<void> => {
  const code = await takePendingInvite();

  router.replace('/library');

  if (code) {
    router.push({ pathname: '/sheets/join', params: { code } });
  }
};
