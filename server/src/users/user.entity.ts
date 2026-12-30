import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';

/**
 * A person. Everyone gets one at the end of onboarding; email and password are added only if they
 * choose to make it a full account, which lets them sign in on another device.
 */
@Entity('users')
@Index('users_handle_key', ['handle'], { unique: true, where: '"deleted_at" IS NULL' })
@Index('users_invite_code_key', ['inviteCode'], { unique: true, where: '"invite_code" IS NOT NULL' })
@Index('users_email_key', ['email'], { unique: true, where: '"deleted_at" IS NULL AND "email" IS NOT NULL' })
@Check('users_handle_check', `"handle" ~ '^[a-z0-9_.]{3,24}$'`)
@Check('users_email_check', `"email" IS NULL OR "email" = lower("email")`)
export class UserEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Lower case, 3 to 24 letters, numbers, dots or underscores. */
  @Column({ type: 'varchar', length: 24 })
  handle!: string;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @Column({ type: 'varchar', length: 160, default: '' })
  bio!: string;

  /** Lower case. Null until the person makes a full account. */
  @Column({ type: 'varchar', length: 254, nullable: true })
  email!: string | null;

  /** scrypt hash with its parameters and salt. Never leaves the server. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  passwordHash!: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  favoriteGenres!: string[];

  @Column({ type: 'text', array: true })
  avatarPalette!: string[];

  @Column({ type: 'boolean', default: true })
  isProfilePublic!: boolean;

  /** Their personal invite code (ABCD-2345). Made the first time they open their invite; never shown to others. */
  @Column({ type: 'varchar', length: 9, nullable: true })
  inviteCode!: string | null;

  /** When they last opened their updates feed; newer updates count as unread. */
  @Column({ type: 'timestamptz', nullable: true })
  updatesSeenAt!: Date | null;
}
