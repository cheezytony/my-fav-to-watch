import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import { UserEntity } from '../users/user.entity.js';

/**
 * One side of a friendship made by a friend invite. Every friendship has two rows, one each way,
 * written together, so someone's friends are the rows with their user id.
 */
@Entity('friendships')
@Index('friendships_pair_key', ['userId', 'friendId'], { unique: true, where: '"deleted_at" IS NULL' })
@Index('friendships_friend_id_idx', ['friendId'])
@Check('friendships_not_self_check', `"user_id" <> "friend_id"`)
export class FriendshipEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'friendships_user_id_fkey' })
  user?: Relation<UserEntity>;

  @Column({ type: 'uuid' })
  friendId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'friend_id', foreignKeyConstraintName: 'friendships_friend_id_fkey' })
  friend?: Relation<UserEntity>;
}
