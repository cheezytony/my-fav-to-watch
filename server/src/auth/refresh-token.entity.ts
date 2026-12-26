import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { TimestampedEntity } from '../database/base.entity.js';
import { UserEntity } from '../users/user.entity.js';

/**
 * One refresh token in a device's sign-in. Only a hash of the token is stored; using it swaps it for
 * a new one in the same session, so every token of one sign-in shares a sessionId.
 */
@Entity('refresh_tokens')
export class RefreshTokenEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('refresh_tokens_user_id_idx')
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;

  /** sha256 of the token, hex. */
  @Index('refresh_tokens_token_hash_key', { unique: true })
  @Column({ type: 'char', length: 64 })
  tokenHash!: string;

  /** Every token issued since one sign-in on one device. Signing out ends all of them. */
  @Index('refresh_tokens_session_id_idx')
  @Column({ type: 'uuid' })
  sessionId!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  /**
   * When the sign-in ends however often the device refreshes: a set time after signing in to a profile
   * with an email and password or a passkey. Null for a profile that lives on one device only.
   */
  @Column({ type: 'timestamptz', nullable: true })
  sessionEndsAt!: Date | null;

  /** Set when the token was swapped for a new one, as opposed to revoked by signing out. */
  @Column({ type: 'timestamptz', nullable: true })
  rotatedAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;
}
