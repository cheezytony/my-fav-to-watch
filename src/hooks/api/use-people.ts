import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, AppNotification, PublicProfile, PublicUser, User } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

export const useProfile = (handle: string): UseQueryResult<ApiResult<PublicProfile>, ApiError> =>
  useApiRequest<PublicProfile>({ key: QUERY_KEYS.profile.detail(handle), url: `/users/${handle}`, enabled: handle.length > 0 });

export const usePeople = (): UseQueryResult<ApiResult<PublicUser[]>, ApiError> =>
  useApiRequest<PublicUser[]>({ key: QUERY_KEYS.people, url: '/people' });

export const useNotifications = (): UseQueryResult<ApiResult<AppNotification[]>, ApiError> =>
  useApiRequest<AppNotification[]>({ key: QUERY_KEYS.notifications, url: '/notifications' });

export const useMarkNotificationsRead = (): UseMutationResult<{ read: boolean }, ApiError, void> =>
  useApiMutation<void, { read: boolean }>({
    method: 'post',
    url: '/notifications/read',
    body: () => ({}),
    invalidates: [QUERY_KEYS.notifications],
  });

export type ProfileUpdate = Partial<Pick<User, 'name' | 'bio' | 'isProfilePublic'>>;

export const useUpdateMe = (onSuccess?: (user: User) => void): UseMutationResult<User, ApiError, ProfileUpdate> =>
  useApiMutation<ProfileUpdate, User>({
    method: 'patch',
    url: '/me',
    invalidates: [QUERY_KEYS.me, QUERY_KEYS.profile.all],
    onSuccess: (user) => onSuccess?.(user),
  });
