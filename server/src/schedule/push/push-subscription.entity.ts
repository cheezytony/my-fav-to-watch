import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../../database/base.entity.js';
import { UserEntity } from '../../users/user.entity.js';

/** A browser that agreed to take web push for someone. A browser that drops it is removed on the next send. */
@Entity('push_subscriptions')
@Index('push_subscriptions_endpoint_key', ['endpoint'], { unique: true, where: '"deleted_at" IS NULL' })
@Index('push_subscriptions_user_id_idx', ['userId'])
export class PushSubscriptionEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;

  /** The push service's address for this browser. */
  @Column({ type: 'varchar', length: 1000 })
  endpoint!: string;

  @Column({ type: 'varchar', length: 200 })
  p256dh!: string;

  @Column({ type: 'varchar', length: 100 })
  auth!: string;
}
