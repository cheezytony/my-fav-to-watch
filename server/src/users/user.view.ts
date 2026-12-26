import type { UserEntity } from './user.entity.js';

/** The signed-in person's own view of their account. Never includes the password hash. */
export type UserView = {
  id: string;
  handle: string;
  name: string;
  bio: string;
  email?: string;
  /** False for a profile with neither a password nor a passkey, which lives only on that device. */
  hasAccount: boolean;
  /** True once an email and password are on the account. */
  hasPassword: boolean;
  passkeyCount: number;
  favoriteGenres: string[];
  avatarPalette: [string, string];
  isProfilePublic: boolean;
  createdAt: string;
};

/** What anyone else may see of a person. */
export type PublicUserView = Pick<UserView, 'id' | 'handle' | 'name' | 'bio' | 'avatarPalette' | 'favoriteGenres'>;

const palette = (values: string[]): [string, string] => [values[0] ?? '#FF4D2E', values[1] ?? '#FFC21A'];

/** How many passkeys the account has; they're counted separately, so callers pass it in. */
export type UserViewExtras = { passkeyCount?: number };

export const toUserView = (user: UserEntity, { passkeyCount = 0 }: UserViewExtras = {}): UserView => ({
  id: user.id,
  handle: user.handle,
  name: user.name,
  bio: user.bio,
  ...(user.email ? { email: user.email } : {}),
  hasAccount: Boolean(user.email && user.passwordHash) || passkeyCount > 0,
  hasPassword: Boolean(user.email && user.passwordHash),
  passkeyCount,
  favoriteGenres: user.favoriteGenres,
  avatarPalette: palette(user.avatarPalette),
  isProfilePublic: user.isProfilePublic,
  createdAt: user.createdAt.toISOString(),
});

export const toPublicUserView = (user: UserEntity): PublicUserView => ({
  id: user.id,
  handle: user.handle,
  name: user.name,
  bio: user.bio,
  avatarPalette: palette(user.avatarPalette),
  favoriteGenres: user.favoriteGenres,
});
