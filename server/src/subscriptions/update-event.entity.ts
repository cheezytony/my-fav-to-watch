import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { UserEntity } from '../users/user.entity.js';
import type { TargetType, UpdateKind } from './subscription-target.js';

/**
 * One change someone made to a playlist, group or library, kept for its subscribers' feeds. Who
 * may see it is decided when the feed is read, so a playlist that turns private, a member who
 * leaves or a library title made private drops out of the feed.
 */
@Entity('update_events')
@Index('update_events_target_idx', ['targetType', 'targetId', 'createdAt'])
@Index('update_events_group_id_idx', ['groupId', 'createdAt'], { where: '"group_id" IS NOT NULL' })
@Check('update_events_target_type_check', `"target_type" IN ('playlist', 'group', 'library')`)
export class UpdateEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 8 })
  targetType!: TargetType;

  @Column({ type: 'uuid' })
  targetId!: string;

  /** For a playlist's change: the group the playlist was in then, so the group's subscribers hear of it too. */
  @Column({ type: 'uuid', nullable: true })
  groupId!: string | null;

  @Column({ type: 'uuid' })
  actorId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actor_id' })
  actor?: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 16 })
  kind!: UpdateKind;

  /** The title it is about, if any. */
  @Column({ type: 'varchar', length: 48, nullable: true })
  itemId!: string | null;

  /** For a playlist started in a group: that playlist. */
  @Column({ type: 'uuid', nullable: true })
  subjectId!: string | null;

  /** For a rating: the stars given. */
  @Column({ type: 'smallint', nullable: true })
  value!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
