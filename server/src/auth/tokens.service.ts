import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, type EntityManager, type Repository } from 'typeorm';
import { UnauthorizedException } from '../common/errors/app-exceptions.js';
import { AppLogger } from '../common/logging/app-logger.js';
import { AppConfigService } from '../config/app-config.service.js';
import { UserEntity } from '../users/user.entity.js';
import { PasskeyEntity } from './passkeys/passkey.entity.js';
import { RefreshTokenEntity } from './refresh-token.entity.js';

export type TokenPair = { token: string; refreshToken: string };

type AccessClaims = { sub: string };

type SessionTerms = { sessionId: string; sessionEndsAt: Date | null };

const DAY_MS = 86_400_000;

/**
 * How long a token that was just swapped still gets a new pair. Two tabs that refresh at the same
 * moment, or a device that never got the answer to its refresh, would otherwise look like a copied
 * token and sign the person out everywhere.
 */
export const ROTATION_GRACE_MS = 30_000;

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const sessionEnded = (): UnauthorizedException =>
  new UnauthorizedException('Your session has ended. Please sign in again.', 'SESSION_ENDED');

/**
 * Short-lived signed access tokens, and refresh tokens stored only as hashes. A refresh token works
 * once: using it revokes it and issues a new pair in the same sign-in session. Using a swapped one
 * again after a short grace signs that person out everywhere, because it means the token was copied.
 *
 * A sign-in to a profile that can sign back in (email and password, or a passkey) ends
 * REFRESH_TOKEN_TTL_DAYS after it started, however often the device refreshes. A profile that lives on
 * one device has no way back in, so its sign-in only ends after that many days without opening the app.
 */
@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
    @InjectRepository(RefreshTokenEntity) private readonly refreshTokens: Repository<RefreshTokenEntity>,
    private readonly logger: AppLogger,
  ) {}

  /** Starts a new sign-in session. Every way of signing in comes through here. */
  async issue(userId: string, manager?: EntityManager): Promise<TokenPair> {
    const hasAccount = await this.hasAccount(userId, manager);

    return this.issueInSession(
      userId,
      { sessionId: randomUUID(), sessionEndsAt: hasAccount ? this.longestEnd() : null },
      manager,
    );
  }

  async rotate(refreshToken: string): Promise<TokenPair & { userId: string }> {
    const record = await this.refreshTokens.findOne({ where: { tokenHash: sha256(refreshToken) } });

    if (!record || record.expiresAt.getTime() <= Date.now()) {
      throw sessionEnded();
    }

    if (record.revokedAt) {
      return this.reuse(record);
    }

    // Only one of two racing refreshes wins the update; the other goes through the reuse check.
    const now = new Date();
    const { affected } = await this.refreshTokens.update(
      { id: record.id, revokedAt: IsNull() },
      { revokedAt: now, rotatedAt: now },
    );

    if (!affected) {
      return this.reuse((await this.refreshTokens.findOne({ where: { id: record.id } })) ?? record);
    }

    return this.next(record);
  }

  /** Ends the sign-in this token belongs to, with every token issued in it. */
  async revoke(refreshToken: string): Promise<void> {
    const record = await this.refreshTokens.findOne({ where: { tokenHash: sha256(refreshToken) } });

    if (record) {
      await this.end({ sessionId: record.sessionId });
    }
  }

  async revokeAll(userId: string): Promise<void> {
    await this.end({ userId });
  }

  /** The user id in a valid access token; throws on a missing, expired or forged one. */
  async verifyAccess(token: string): Promise<string> {
    try {
      const claims = await this.jwt.verifyAsync<AccessClaims>(token, { algorithms: ['HS256'] });

      if (typeof claims.sub !== 'string') {
        throw new Error('No subject');
      }

      return claims.sub;
    } catch {
      throw new UnauthorizedException();
    }
  }

  /**
   * A token that was already used, in a sign-in that has not ended (ended ones are expired). Swapped
   * moments ago, it gets another pair in that sign-in. Swapped longer ago, it was copied.
   */
  private async reuse(record: RefreshTokenEntity): Promise<TokenPair & { userId: string }> {
    if (!record.rotatedAt || record.expiresAt.getTime() <= Date.now()) {
      throw sessionEnded();
    }

    if (Date.now() - record.rotatedAt.getTime() <= ROTATION_GRACE_MS) {
      return this.next(record);
    }

    await this.revokeAll(record.userId);
    this.logger.warn(
      { msg: 'Refresh token reused, signed the account out everywhere', userId: record.userId },
      TokensService.name,
    );

    throw sessionEnded();
  }

  /** The next pair in a sign-in. A profile that got a way back in since starts its countdown now. */
  private async next(record: RefreshTokenEntity): Promise<TokenPair & { userId: string }> {
    const sessionEndsAt = record.sessionEndsAt ?? ((await this.hasAccount(record.userId)) ? this.longestEnd() : null);
    const pair = await this.issueInSession(record.userId, { sessionId: record.sessionId, sessionEndsAt });

    return { ...pair, userId: record.userId };
  }

  /**
   * Revokes the tokens and expires every one of them, swapped ones included, so the grace for a token
   * swapped moments ago cannot bring an ended sign-in back.
   */
  private async end(where: { sessionId: string } | { userId: string }): Promise<void> {
    const now = new Date();

    await this.refreshTokens.update({ ...where, revokedAt: IsNull() }, { revokedAt: now });
    await this.refreshTokens.update({ ...where, expiresAt: MoreThan(now) }, { expiresAt: now });
  }

  private async issueInSession(userId: string, terms: SessionTerms, manager?: EntityManager): Promise<TokenPair> {
    const refreshToken = randomBytes(32).toString('base64url');
    const repository = manager ? manager.getRepository(RefreshTokenEntity) : this.refreshTokens;
    const idleEnd = this.longestEnd();

    await repository.insert({
      userId,
      tokenHash: sha256(refreshToken),
      sessionId: terms.sessionId,
      sessionEndsAt: terms.sessionEndsAt,
      expiresAt: terms.sessionEndsAt && terms.sessionEndsAt < idleEnd ? terms.sessionEndsAt : idleEnd,
      revokedAt: null,
      rotatedAt: null,
    });

    return { token: await this.signAccess(userId), refreshToken };
  }

  private longestEnd(): Date {
    return new Date(Date.now() + this.config.get('REFRESH_TOKEN_TTL_DAYS') * DAY_MS);
  }

  /** Whether the person can sign back in: an email and password, or a passkey. */
  private async hasAccount(userId: string, manager?: EntityManager): Promise<boolean> {
    const source = manager ?? this.refreshTokens.manager;
    const user = await source
      .getRepository(UserEntity)
      .findOne({ where: { id: userId }, select: { id: true, email: true, passwordHash: true } });

    if (user?.email && user.passwordHash) {
      return true;
    }

    return source.getRepository(PasskeyEntity).exists({ where: { userId } });
  }

  private signAccess(userId: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId } satisfies AccessClaims, {
      algorithm: 'HS256',
      expiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS'),
    });
  }
}
