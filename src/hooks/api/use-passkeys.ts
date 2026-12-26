import {
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  sendSignal,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import type { SessionPayload } from '@/context/auth-context';
import { currentPasskeyName } from '@/features/auth/passkeys';
import type { ApiEnvelope, ApiError, Passkey, User } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

type Prompt<T> = { challengeId: string; options: T };
type CeremonyAnswer = { challengeId: string; response: unknown };

/** A passkey prompt: ask the API for options, let the browser talk to the device, send its answer back. */
export type PasskeyCeremony<T> = { run: () => Promise<T>; isPending: boolean };

export const usePasskeys = (enabled = true): UseQueryResult<ApiResult<Passkey[]>, ApiError> =>
  useApiRequest<Passkey[]>({ key: QUERY_KEYS.passkeys, url: '/me/passkeys', enabled });

/** The account as the server has it now, so passkeyCount and hasAccount follow an add or remove. */
const fetchMe = async (): Promise<User | null> => {
  try {
    return (await api.get<ApiEnvelope<User>>('/me')).data.data;
  } catch (error) {
    throw toApiError(error);
  }
};

/** Runs one ceremony with a pending flag that also covers the time the browser's prompt is open. */
const useCeremony = <T>(steps: () => Promise<T>, busy: boolean): PasskeyCeremony<T> => {
  const [prompting, setPrompting] = useState(false);
  const run = useCallback(async (): Promise<T> => {
    setPrompting(true);

    try {
      return await steps();
    } finally {
      setPrompting(false);
    }
  }, [steps]);

  return { run, isPending: prompting || busy };
};

/** Signs in with whichever passkey the person picks; no email needed. */
export const usePasskeySignIn = (): PasskeyCeremony<SessionPayload> => {
  const options = useApiMutation<void, Prompt<PublicKeyCredentialRequestOptionsJSON>>({
    method: 'post',
    url: '/auth/passkeys/options',
    body: () => ({}),
    invalidates: [],
  });
  const verify = useApiMutation<CeremonyAnswer, SessionPayload>({
    method: 'post',
    url: '/auth/passkeys/sign-in',
    invalidates: [],
  });
  const { mutateAsync: getOptions } = options;
  const { mutateAsync: sendAnswer } = verify;

  const steps = useCallback(async (): Promise<SessionPayload> => {
    const prompt = await getOptions();
    const response = await startAuthentication({ optionsJSON: prompt.options });

    try {
      return await sendAnswer({ challengeId: prompt.challengeId, response });
    } catch (error) {
      if ((error as ApiError).code === 'PASSKEY_UNKNOWN') {
        // Lets the browser or password manager hide a passkey this site no longer knows, where supported.
        void sendSignal({ signalName: 'unknownCredential', rpID: prompt.options.rpId ?? '', credentialID: response.id }).catch(() => undefined);
      }

      throw error;
    }
  }, [getOptions, sendAnswer]);

  return useCeremony(steps, options.isPending || verify.isPending);
};

/** Adds a passkey on this device to the signed-in account, then refreshes the account. */
export const useAddPasskey = (onUser: (user: User) => void): PasskeyCeremony<Passkey> => {
  const options = useApiMutation<void, Prompt<PublicKeyCredentialCreationOptionsJSON>>({
    method: 'post',
    url: '/me/passkeys/options',
    body: () => ({}),
    invalidates: [],
  });
  const save = useApiMutation<CeremonyAnswer & { name: string }, Passkey>({
    method: 'post',
    url: '/me/passkeys',
    invalidates: [QUERY_KEYS.passkeys, QUERY_KEYS.me],
  });
  const { mutateAsync: getOptions } = options;
  const { mutateAsync: sendAnswer } = save;

  const steps = useCallback(async (): Promise<Passkey> => {
    const prompt = await getOptions();
    const response = await startRegistration({ optionsJSON: prompt.options });
    const passkey = await sendAnswer({ challengeId: prompt.challengeId, response, name: currentPasskeyName() });
    const user = await fetchMe().catch(() => null);

    if (user) {
      onUser(user);
    }

    return passkey;
  }, [getOptions, sendAnswer, onUser]);

  return useCeremony(steps, options.isPending || save.isPending);
};

export const useRemovePasskey = (onUser: (user: User) => void): UseMutationResult<{ id: string }, ApiError, string> =>
  useApiMutation<string, { id: string }>({
    method: 'delete',
    url: (id) => `/me/passkeys/${id}`,
    invalidates: [QUERY_KEYS.passkeys, QUERY_KEYS.me],
    onSuccess: () => {
      void fetchMe()
        .then((user) => user && onUser(user))
        .catch(() => undefined);
    },
  });
