import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { TimestampedEntity } from '../database/base.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { GroupEntity } from './group.entity.js';

@Entity('group_members')
export class GroupMemberEntity extends TimestampedEntity {
  @PrimaryColumn({ type: 'uuid' })
  groupId!: string;

  @Index('group_members_user_id_idx')
  @PrimaryColumn({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => GroupEntity, (group) => group.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'group_id' })
  group?: Relation<GroupEntity>;

  /** The owner always can; anyone else only once the owner lets them. */
  @Column({ type: 'boolean', default: false })
  canEdit!: boolean;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;
}
