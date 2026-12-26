import { createHash, createSign, generateKeyPairSync, type KeyObject, randomBytes } from 'node:crypto';
import { isoCBOR } from '@simplewebauthn/server/helpers';

const sha256 = (data: Buffer | string): Buffer => createHash('sha256').update(data).digest();
const b64url = (data: Buffer | Uint8Array): string => Buffer.from(data).toString('base64url');

type CreationOptions = { challenge: string; rp: { id?: string }; user: { id: string } };
type RequestOptions = { challenge: string; rpId?: string };

/**
 * A software passkey for tests: an ES256 key on a made-up device that answers registration and
 * sign-in prompts the way a browser would hand them to the API. It never needs a real authenticator.
 */
export class TestPasskey {
  readonly credentialId = randomBytes(16);

  private readonly privateKey: KeyObject;

  private readonly publicJwk: { x: string; y: string };

  private counter = 0;

  private userHandle = '';

  constructor(
    private readonly origin: string,
    private readonly synced = true,
  ) {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });

    this.privateKey = privateKey;
    this.publicJwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  }

  get id(): string {
    return b64url(this.credentialId);
  }

  /** What navigator.credentials.create() would give the app for these options. */
  register(options: CreationOptions): Record<string, unknown> {
    const rpId = options.rp.id as string;
    const cose = isoCBOR.encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(this.publicJwk.x, 'base64url')],
        [-3, Buffer.from(this.publicJwk.y, 'base64url')],
      ]),
    );
    const idLength = Buffer.alloc(2);

    idLength.writeUInt16BE(this.credentialId.length);
    this.userHandle = options.user.id;

    const authData = Buffer.concat([
      this.authHeader(rpId, 0x40),
      Buffer.alloc(16),
      idLength,
      this.credentialId,
      Buffer.from(cose),
    ]);
    const attestationObject = isoCBOR.encode(
      new Map<string, unknown>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', authData],
      ]) as never,
    );

    return {
      id: this.id,
      rawId: this.id,
      type: 'public-key',
      clientExtensionResults: {},
      response: {
        clientDataJSON: this.clientData('webauthn.create', options.challenge),
        attestationObject: b64url(attestationObject),
        transports: ['internal', 'hybrid'],
      },
    };
  }

  /** What navigator.credentials.get() would give the app for these options. */
  signIn(
    options: RequestOptions,
    { userHandle = this.userHandle, origin = this.origin }: { userHandle?: string; origin?: string } = {},
  ): Record<string, unknown> {
    this.counter += this.synced ? 0 : 1;

    const authData = this.authHeader(options.rpId as string, 0);
    const clientDataJSON = this.clientData('webauthn.get', options.challenge, origin);
    const signer = createSign('SHA256');

    signer.update(Buffer.concat([authData, sha256(Buffer.from(clientDataJSON, 'base64url'))]));

    return {
      id: this.id,
      rawId: this.id,
      type: 'public-key',
      clientExtensionResults: {},
      response: {
        clientDataJSON,
        authenticatorData: b64url(authData),
        signature: b64url(signer.sign(this.privateKey)),
        userHandle,
      },
    };
  }

  private authHeader(rpId: string, extraFlags: number): Buffer {
    // User present and verified, plus backup eligible and backed up for a synced passkey.
    const flags = 0x01 | 0x04 | (this.synced ? 0x08 | 0x10 : 0) | extraFlags;
    const counter = Buffer.alloc(4);

    counter.writeUInt32BE(this.counter);

    return Buffer.concat([sha256(rpId), Buffer.from([flags]), counter]);
  }

  private clientData(type: string, challenge: string, origin = this.origin): string {
    return b64url(Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false })));
  }
}
