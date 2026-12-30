import { randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type { Repository } from 'typeorm';
import { CacheService } from '../../cache/cache.service.js';
import { AppException, NotFoundException, UnauthorizedException } from '../../common/errors/app-exceptions.js';
import { AppLogger } from '../../common/logging/app-logger.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { UserEntity } from '../../users/user.entity.js';
import { toUserView } from '../../users/user.view.js';
import type { Session } from '../auth.service.js';
import { TokensService } from '../tokens.service.js';
import type { AddPasskeyDto, PasskeySignInDto } from './dto/passkey.dto.js';
import { PasskeyEntity } from './passkey.entity.js';
import { type PasskeySettings, type PasskeySite, passkeySiteFor, resolvePasskeySettings } from './passkey-settings.js';
import { type PasskeyView, toPasskeyView } from './passkey.view.js';

/** How long the person has to answer the passkey prompt. */
export const PASSKEY_CHALLENGE_TTL_SECONDS = 5 * 60;
export const MAX_PASSKEYS_PER_ACCOUNT = 20;

type Purpose = 'sign-in' | 'add';
/** The challenge, who asked, and the web address and RP ID the prompt was made for. */
type StoredChallenge = { challenge: string; purpose: Purpose; userId?: string } & PasskeySite;

export type PasskeyPrompt<T> = { challengeId: string; options: T };

/** auth:passkey-challenge:<random id>. Holds only the challenge and who asked. */
const challengeKey = (challengeId: string): string => `auth:passkey-challenge:${challengeId}`;

/** The WebAuthn user handle: the account id as bytes, so a passkey can name its account. */
const userHandleOf = (userId: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(userId);

class PasskeyException extends AppException {
  constructor(code: string, message: string, status = HttpStatus.BAD_REQUEST) {
    super(code, message, status);
  }
}

const EXPIRED = (): PasskeyException =>
  new PasskeyException('PASSKEY_EXPIRED', 'That passkey prompt has expired. Try again.');
const NOT_VERIFIED = (): PasskeyException =>
  new PasskeyException('PASSKEY_NOT_VERIFIED', 'That passkey couldn’t be checked. Try again.');

/**
 * Passkeys (WebAuthn): adding them to an account, and signing in with one instead of a password.
 * Each prompt gets a random challenge kept in the cache for five minutes and usable once.
 */
@Injectable()
export class PasskeysService {
  private readonly settings: PasskeySettings | null;

  constructor(
    config: AppConfigService,
    @InjectRepository(PasskeyEntity) private readonly passkeys: Repository<PasskeyEntity>,
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    private readonly cache: CacheService,
    private readonly tokens: TokensService,
    private readonly logger: AppLogger,
  ) {
    this.settings = resolvePasskeySettings({
      NODE_ENV: config.get('NODE_ENV'),
      CORS_ORIGINS: config.get('CORS_ORIGINS'),
      WEBAUTHN_RP_NAME: config.get('WEBAUTHN_RP_NAME'),
      WEBAUTHN_ORIGINS: config.get('WEBAUTHN_ORIGINS'),
    });
  }

  async list(userId: string): Promise<PasskeyView[]> {
    const rows = await this.passkeys.find({ where: { userId }, order: { createdAt: 'ASC' } });

    return rows.map(toPasskeyView);
  }

  /** Options for adding a passkey to the signed-in account, made for the web address that asked. */
  async addOptions(
    userId: string,
    origin: string | undefined,
  ): Promise<PasskeyPrompt<PublicKeyCredentialCreationOptionsJSON>> {
    const settings = this.requireSettings();
    const site = this.requireSite(settings, origin);
    const user = await this.requireUser(userId);
    const existing = await this.passkeys.find({ where: { userId }, select: { credentialId: true, transports: true } });

    if (existing.length >= MAX_PASSKEYS_PER_ACCOUNT) {
      throw new PasskeyException(
        'PASSKEY_LIMIT',
        `You can keep up to ${MAX_PASSKEYS_PER_ACCOUNT} passkeys. Remove one first.`,
        HttpStatus.CONFLICT,
      );
    }

    const options = await generateRegistrationOptions({
      rpName: settings.rpName,
      rpID: site.rpId,
      userID: userHandleOf(user.id),
      userName: user.email ?? `@${user.handle}`,
      userDisplayName: user.name,
      attestationType: 'none',
      timeout: PASSKEY_CHALLENGE_TTL_SECONDS * 1000,
      // A device that already holds one of their passkeys says so instead of making a second.
      excludeCredentials: existing.map((row) => ({ id: row.credentialId, transports: row.transports })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });

    return {
      challengeId: await this.saveChallenge({ challenge: options.challenge, purpose: 'add', userId, ...site }),
      options,
    };
  }

  async add(userId: string, { challengeId, response, name }: AddPasskeyDto): Promise<PasskeyView> {
    this.requireSettings();
    const stored = await this.takeChallenge(challengeId, 'add');

    if (stored.userId !== userId) {
      throw EXPIRED();
    }

    let verified;

    try {
      verified = await verifyRegistrationResponse({
        response: response as unknown as RegistrationResponseJSON,
        expectedChallenge: stored.challenge,
        expectedOrigin: stored.origin,
        expectedRPID: stored.rpId,
        requireUserVerification: false,
      });
    } catch (error) {
      this.logger.warn({ msg: 'Passkey registration refused', err: (error as Error).message }, PasskeysService.name);

      throw NOT_VERIFIED();
    }

    if (!verified.verified) {
      throw NOT_VERIFIED();
    }

    const info = verified.registrationInfo;

    if (await this.passkeys.exists({ where: { credentialId: info.credential.id }, withDeleted: true })) {
      throw new PasskeyException('PASSKEY_EXISTS', 'That passkey is already on an account.', HttpStatus.CONFLICT);
    }

    const saved = await this.passkeys.save(
      this.passkeys.create({
        userId,
        credentialId: info.credential.id,
        publicKey: Buffer.from(info.credential.publicKey),
        counter: info.credential.counter,
        transports: info.credential.transports ?? [],
        deviceType: info.credentialDeviceType,
        backedUp: info.credentialBackedUp,
        name: name ?? 'Passkey',
        lastUsedAt: null,
      }),
    );

    return toPasskeyView(saved);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { affected } = await this.passkeys.softDelete({ id, userId });

    if (!affected) {
      throw new NotFoundException('That passkey');
    }
  }

  /** Options for signing in. No account is named: the device offers the passkeys it holds for this site. */
  async signInOptions(origin: string | undefined): Promise<PasskeyPrompt<PublicKeyCredentialRequestOptionsJSON>> {
    const site = this.requireSite(this.requireSettings(), origin);
    const options = await generateAuthenticationOptions({
      rpID: site.rpId,
      userVerification: 'preferred',
      timeout: PASSKEY_CHALLENGE_TTL_SECONDS * 1000,
    });

    return {
      challengeId: await this.saveChallenge({ challenge: options.challenge, purpose: 'sign-in', ...site }),
      options,
    };
  }

  async signIn({ challengeId, response }: PasskeySignInDto): Promise<Session> {
    this.requireSettings();
    const stored = await this.takeChallenge(challengeId, 'sign-in');
    const answer = response as unknown as AuthenticationResponseJSON;
    const passkey =
      typeof answer.id === 'string' && answer.id.length <= 1366
        ? await this.passkeys.findOne({ where: { credentialId: answer.id }, relations: { user: true } })
        : null;

    // A soft-deleted account's passkey row stays, but the user relation comes back empty.
    if (!passkey?.user || passkey.user.deletedAt) {
      throw new UnauthorizedException(
        'That passkey isn’t linked to an account here. It may have been removed.',
        'PASSKEY_UNKNOWN',
      );
    }

    const handle = answer.response?.userHandle;

    if (handle && handle !== Buffer.from(userHandleOf(passkey.userId)).toString('base64url')) {
      throw new UnauthorizedException('That passkey couldn’t be checked. Try again.', 'PASSKEY_NOT_VERIFIED');
    }

    let verified;

    try {
      verified = await verifyAuthenticationResponse({
        response: answer,
        expectedChallenge: stored.challenge,
        expectedOrigin: stored.origin,
        expectedRPID: stored.rpId,
        requireUserVerification: false,
        credential: {
          id: passkey.credentialId,
          publicKey: new Uint8Array(passkey.publicKey),
          counter: passkey.counter,
          transports: passkey.transports as never,
        },
      });
    } catch (error) {
      this.logger.warn(
        { msg: 'Passkey sign-in refused', passkeyId: passkey.id, err: (error as Error).message },
        PasskeysService.name,
      );

      throw new UnauthorizedException('That passkey couldn’t be checked. Try again.', 'PASSKEY_NOT_VERIFIED');
    }

    if (!verified.verified) {
      throw new UnauthorizedException('That passkey couldn’t be checked. Try again.', 'PASSKEY_NOT_VERIFIED');
    }

    await this.passkeys.update(
      { id: passkey.id },
      {
        counter: verified.authenticationInfo.newCounter,
        backedUp: verified.authenticationInfo.credentialBackedUp,
        deviceType: verified.authenticationInfo.credentialDeviceType,
        lastUsedAt: new Date(),
      },
    );

    const passkeyCount = await this.passkeys.count({ where: { userId: passkey.userId } });

    return { ...(await this.tokens.issue(passkey.userId)), user: toUserView(passkey.user, { passkeyCount }) };
  }

  private requireSettings(): PasskeySettings {
    if (!this.settings) {
      throw new PasskeyException(
        'PASSKEYS_UNAVAILABLE',
        'Passkeys aren’t set up on this server yet.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    return this.settings;
  }

  /** The allowed web address this request comes from, so each listed domain gets passkeys of its own. */
  private requireSite(settings: PasskeySettings, origin: string | undefined): PasskeySite {
    const site = passkeySiteFor(settings, origin);

    if (!site) {
      throw new PasskeyException(
        'PASSKEY_SITE_NOT_ALLOWED',
        'Passkeys aren’t set up for this web address. Open the app at its usual address and try again.',
      );
    }

    return site;
  }

  private async requireUser(userId: string): Promise<UserEntity> {
    const user = await this.users.findOne({ where: { id: userId } });

    if (!user) {
      throw new UnauthorizedException();
    }

    return user;
  }

  private async saveChallenge(stored: StoredChallenge): Promise<string> {
    const challengeId = randomBytes(18).toString('base64url');

    await this.cache.set(challengeKey(challengeId), stored, PASSKEY_CHALLENGE_TTL_SECONDS);

    return challengeId;
  }

  /** The stored challenge, removed so it can't be answered twice. */
  private async takeChallenge(challengeId: string, purpose: Purpose): Promise<StoredChallenge> {
    let stored: StoredChallenge | undefined;

    try {
      stored = await this.cache.take<StoredChallenge>(challengeKey(challengeId));
    } catch (error) {
      this.logger.warn(
        { msg: 'Passkey challenge store unreachable', err: (error as Error).message },
        PasskeysService.name,
      );

      throw new PasskeyException(
        'PASSKEYS_UNAVAILABLE',
        'Passkeys aren’t answering right now. Try again shortly.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    // A prompt saved before each web address got its own RP ID names none; it has expired by now anyway.
    if (!stored || stored.purpose !== purpose || !stored.origin || !stored.rpId) {
      throw EXPIRED();
    }

    return stored;
  }
}
