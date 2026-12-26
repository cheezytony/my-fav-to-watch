import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, type Repository } from 'typeorm';
import { ConflictException, UnauthorizedException } from '../common/errors/app-exceptions.js';
import { LibraryEntryEntity } from '../library/library-entry.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { pickPalette } from '../media/cover-style.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UserEntity } from '../users/user.entity.js';
import { toUserView, type UserView } from '../users/user.view.js';
import type { CreateAccountDto, LoginDto, RegisterDto } from './dto/auth.dto.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import { PasskeyEntity } from './passkeys/passkey.entity.js';
import { decoyHash, hashPassword, verifyPassword } from './passwords.js';
import { type TokenPair, TokensService } from './tokens.service.js';

export type Session = TokenPair & { user: UserView };

const HANDLE_TAKEN = () =>
  new ConflictException('HANDLE_TAKEN', 'That handle is taken.', { handle: 'That handle is taken.' });
const EMAIL_TAKEN = () =>
  new ConflictException('EMAIL_TAKEN', 'That email already has an account. Sign in instead.', {
    email: 'That email already has an account.',
  });

/** Postgres unique_violation, with the index that refused the row. */
const uniqueViolation = (error: unknown): string | null => {
  const driver = (error as { driverError?: { code?: string; constraint?: string } }).driverError;

  return driver?.code === '23505' ? (driver.constraint ?? '') : null;
};

@Injectable()
export class AuthService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    @InjectRepository(PasskeyEntity) private readonly passkeys: Repository<PasskeyEntity>,
    private readonly tokens: TokensService,
    private readonly attempts: LoginAttemptsService,
    private readonly notifications: NotificationsService,
  ) {}

  async isHandleAvailable(handle: string): Promise<boolean> {
    return !(await this.users.exists({ where: { handle: handle.toLowerCase() } }));
  }

  /** Makes the person's account at the end of onboarding, with their first picks in the library. */
  async register(input: RegisterDto): Promise<Session> {
    if (await this.users.exists({ where: { handle: input.handle } })) {
      throw HANDLE_TAKEN();
    }

    if (input.email && (await this.users.exists({ where: { email: input.email } }))) {
      throw EMAIL_TAKEN();
    }

    const passwordHash = input.email && input.password ? await hashPassword(input.password) : null;

    try {
      return await this.dataSource.transaction(async (manager) => {
        const user = await manager.getRepository(UserEntity).save(
          manager.getRepository(UserEntity).create({
            handle: input.handle,
            name: input.name,
            bio: '',
            email: passwordHash ? (input.email ?? null) : null,
            passwordHash,
            favoriteGenres: [...new Set(input.favoriteGenres ?? [])],
            avatarPalette: pickPalette(input.handle),
            isProfilePublic: true,
          }),
        );
        const starterIds = [...new Set(input.starterItemIds ?? [])];
        const known = starterIds.length
          ? new Set(
              (
                await manager
                  .getRepository(MediaItemEntity)
                  .find({ select: { id: true }, where: { id: In(starterIds) } })
              ).map((row) => row.id),
            )
          : new Set<string>();

        const starters = starterIds
          .filter((id) => known.has(id))
          .map((itemId, index) => ({
            userId: user.id,
            itemId,
            status: 'finished' as const,
            rating: 0,
            note: '',
            isPublic: true,
            // Keeps the order they were picked in, newest first.
            createdAt: new Date(Date.now() - index * 1000),
          }));

        if (starters.length) {
          await manager.getRepository(LibraryEntryEntity).insert(starters);
        }

        await this.notifications.notify(
          [
            {
              userId: user.id,
              title: 'Welcome to My Fav to Watch',
              body: 'Make a playlist and share its code, or join a friend’s with theirs.',
            },
          ],
          manager,
        );

        return { ...(await this.tokens.issue(user.id, manager)), user: toUserView(user) };
      });
    } catch (error) {
      const constraint = uniqueViolation(error);

      // Someone took the handle or email between the check and the insert.
      if (constraint === 'users_handle_key') {
        throw HANDLE_TAKEN();
      }

      if (constraint === 'users_email_key') {
        throw EMAIL_TAKEN();
      }

      throw error;
    }
  }

  async login({ email, password }: LoginDto): Promise<Session> {
    await this.attempts.assertAllowed(email);

    const user = await this.users.findOne({ where: { email } });
    // Check a hash either way, so an unknown email takes as long to refuse as a wrong password.
    const matches = await verifyPassword(password, user?.passwordHash ?? (await decoyHash()));

    if (!user?.passwordHash || !matches) {
      await this.attempts.recordFailure(email);

      throw new UnauthorizedException('That email and password don’t match an account.', 'INVALID_CREDENTIALS');
    }

    await this.attempts.clear(email);

    return { ...(await this.tokens.issue(user.id)), user: await this.viewOf(user) };
  }

  refresh(refreshToken: string): Promise<TokenPair> {
    return this.tokens.rotate(refreshToken).then(({ token, refreshToken: next }) => ({ token, refreshToken: next }));
  }

  logout(refreshToken: string): Promise<void> {
    return this.tokens.revoke(refreshToken);
  }

  private async viewOf(user: UserEntity): Promise<UserView> {
    return toUserView(user, { passkeyCount: await this.passkeys.count({ where: { userId: user.id } }) });
  }

  /** Adds email and password to an account made on one device, so it can be signed in to anywhere. */
  async createAccount(userId: string, { email, password }: CreateAccountDto): Promise<UserView> {
    const user = await this.users.findOne({ where: { id: userId } });

    if (!user) {
      throw new UnauthorizedException();
    }

    if (user.email && user.passwordHash) {
      throw new ConflictException('ACCOUNT_EXISTS', 'This profile already has an account.');
    }

    if (await this.users.exists({ where: { email } })) {
      throw EMAIL_TAKEN();
    }

    user.email = email;
    user.passwordHash = await hashPassword(password);

    try {
      return await this.viewOf(await this.users.save(user));
    } catch (error) {
      if (uniqueViolation(error) === 'users_email_key') {
        throw EMAIL_TAKEN();
      }

      throw error;
    }
  }
}
