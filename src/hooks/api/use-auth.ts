import type { UseMutationResult } from '@tanstack/react-query';
import type { SessionPayload } from '@/context/auth-context';
import type { ApiError } from '@/types';
import { useApiMutation } from '../use-api-mutation';

export type RegisterInput = {
  name: string;
  handle: string;
  email: string;
  favoriteGenres: string[];
  starterItemIds: string[];
};

export const useRegister = (): UseMutationResult<SessionPayload, ApiError, RegisterInput> =>
  useApiMutation<RegisterInput, SessionPayload>({
    method: 'post',
    url: '/auth/register',
    invalidates: [],
  });
