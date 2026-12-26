import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../../database/base.entity.js';
import { UserEntity } from '../../users/user.entity.js';

/** A passkey someone added to their account. Only its public key is stored; the private key never leaves their device. */
@Entity('passkeys')
export class PasskeyEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('passkeys_user_id_idx')
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'passkeys_user_id_fkey' })
  user?: Relation<UserEntity>;

  /** The authenticator's credential id, base64url. Unique for good, so a removed one can't come back. */
  @Index('passkeys_credential_id_key', { unique: true })
  @Column({ type: 'varchar', length: 1366 })
  credentialId!: string;

  /** COSE public key. */
  @Column({ type: 'bytea' })
  publicKey!: Buffer;

  /** Signature counter; most synced passkeys always send 0. */
  @Column({
    type: 'bigint',
    default: 0,
    transformer: { to: (value: number) => value, from: (value: string) => Number(value) },
  })
  counter!: number;

  /** How the browser can reach it: internal, hybrid, usb and so on. */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  transports!: string[];

  /** singleDevice or multiDevice (synced, for example by iCloud Keychain or Google Password Manager). */
  @Column({ type: 'varchar', length: 16 })
  deviceType!: string;

  @Column({ type: 'boolean', default: false })
  backedUp!: boolean;

  /** A label the person can recognise, such as "Chrome on macOS". */
  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @Column({ type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;
}
