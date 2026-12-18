import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import type { Visibility } from '../playlists/playlist.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { GroupMemberEntity } from './group-member.entity.js';

@Entity('groups')
@Index('groups_invite_code_key', ['inviteCode'], { unique: true, where: '"deleted_at" IS NULL' })
@Check('groups_visibility_check', `"visibility" IN ('public', 'private')`)
export class GroupEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @Column({ type: 'varchar', length: 160, default: '' })
  description!: string;

  @Column({ type: 'varchar', length: 8 })
  visibility!: Visibility;

  @Index('groups_owner_id_idx')
  @Column({ type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner?: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 9 })
  inviteCode!: string;

  @Column({ type: 'text', array: true })
  palette!: string[];

  @OneToMany(() => GroupMemberEntity, (member) => member.group)
  members?: Relation<GroupMemberEntity[]>;
}
