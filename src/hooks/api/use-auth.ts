import type { UseMutationResult } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import type { SessionPayload } from '@/context/auth-context';
import type { ApiError, User } from '@/types';
import { useApiMutation } from '../use-api-mutation';

export type RegisterInput = {
  name: string;
  handle: string;
  favoriteGenres: string[];
  starterItemIds: string[];
};

export type Credentials = { email: string; password: string };

/** Makes the profile at the end of onboarding. Without email and password it lives on this device. */
export const useRegister = (): UseMutationResult<SessionPayload, ApiError, RegisterInput> =>
  useApiMutation<RegisterInput, SessionPayload>({
    method: 'post',
    url: '/auth/register',
    invalidates: [],
  });

export const useLogin = (): UseMutationResult<SessionPayload, ApiError, Credentials> =>
  useApiMutation<Credentials, SessionPayload>({
    method: 'post',
    url: '/auth/login',
    invalidates: [],
  });

/** Adds email and password to a device-only profile, so it can be signed in to anywhere. */
export const useCreateAccount = (onSaved: (user: User) => void): UseMutationResult<User, ApiError, Credentials> =>
  useApiMutation<Credentials, User>({
    method: 'post',
    url: '/me/account',
    invalidates: [QUERY_KEYS.me],
    onSuccess: (user) => onSaved(user),
  });
