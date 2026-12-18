import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type EntityManager, type Repository } from 'typeorm';
import { UnauthorizedException } from '../common/errors/app-exceptions.js';
import { AppLogger } from '../common/logging/app-logger.js';
import { AppConfigService } from '../config/app-config.service.js';
import { RefreshTokenEntity } from './refresh-token.entity.js';

export type TokenPair = { token: string; refreshToken: string };

type AccessClaims = { sub: string };

const DAY_MS = 86_400_000;

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

/**
 * Short-lived signed access tokens, and long-lived refresh tokens stored only as hashes. A refresh
 * token works once: using it revokes it and issues a new pair. Using a revoked one again signs
 * that person out everywhere, because it means the token was copied.
 */
@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
    @InjectRepository(RefreshTokenEntity) private readonly refreshTokens: Repository<RefreshTokenEntity>,
    private readonly logger: AppLogger,
  ) {}

  async issue(userId: string, manager?: EntityManager): Promise<TokenPair> {
    const refreshToken = randomBytes(32).toString('base64url');
    const repository = manager ? manager.getRepository(RefreshTokenEntity) : this.refreshTokens;

    await repository.insert({
      userId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + this.config.get('REFRESH_TOKEN_TTL_DAYS') * DAY_MS),
      revokedAt: null,
    });

    return { token: await this.signAccess(userId), refreshToken };
  }

  async rotate(refreshToken: string): Promise<TokenPair & { userId: string }> {
    const record = await this.refreshTokens.findOne({ where: { tokenHash: sha256(refreshToken) } });

    if (!record || record.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Your session has ended. Please sign in again.', 'SESSION_ENDED');
    }

    if (record.revokedAt) {
      await this.revokeAll(record.userId);
      this.logger.warn(
        { msg: 'Refresh token reused, signed the account out everywhere', userId: record.userId },
        TokensService.name,
      );

      throw new UnauthorizedException('Your session has ended. Please sign in again.', 'SESSION_ENDED');
    }

    // Only one of two racing refreshes wins the update; the other is treated as a reuse.
    const { affected } = await this.refreshTokens.update(
      { id: record.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    if (!affected) {
      throw new UnauthorizedException('Your session has ended. Please sign in again.', 'SESSION_ENDED');
    }

    return { ...(await this.issue(record.userId)), userId: record.userId };
  }

  async revoke(refreshToken: string): Promise<void> {
    await this.refreshTokens.update(
      { tokenHash: sha256(refreshToken), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  async revokeAll(userId: string): Promise<void> {
    await this.refreshTokens.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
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

  private signAccess(userId: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId } satisfies AccessClaims, {
      algorithm: 'HS256',
      expiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS'),
    });
  }
}
