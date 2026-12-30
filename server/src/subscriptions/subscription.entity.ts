import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { TimestampedEntity } from '../database/base.entity.js';
import { UserEntity } from '../users/user.entity.js';
import type { TargetType } from './subscription-target.js';

/**
 * Someone following a playlist, a group or another person's library. Unsubscribing deletes the row,
 * so subscribing again starts the feed from then.
 */
@Entity('subscriptions')
@Index('subscriptions_user_target_key', ['userId', 'targetType', 'targetId'], { unique: true })
@Index('subscriptions_target_idx', ['targetType', 'targetId'])
@Check('subscriptions_target_type_check', `"target_type" IN ('playlist', 'group', 'library')`)
export class SubscriptionEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 8 })
  targetType!: TargetType;

  /** The playlist's or group's id, or for a library the id of the person whose library it is. */
  @Column({ type: 'uuid' })
  targetId!: string;

  /** When this subscription last sent a web push, so a burst of changes sends one. */
  @Column({ type: 'timestamptz', nullable: true })
  lastPushedAt!: Date | null;
}
