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
import { GroupEntity } from '../groups/group.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { PlaylistItemEntity } from './playlist-item.entity.js';
import { PlaylistMemberEntity } from './playlist-member.entity.js';

export const VISIBILITIES = ['public', 'private'] as const;

export type Visibility = (typeof VISIBILITIES)[number];

@Entity('playlists')
@Index('playlists_invite_code_key', ['inviteCode'], { unique: true, where: '"deleted_at" IS NULL' })
@Check('playlists_visibility_check', `"visibility" IN ('public', 'private')`)
export class PlaylistEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  title!: string;

  @Column({ type: 'varchar', length: 160, default: '' })
  description!: string;

  @Column({ type: 'varchar', length: 8 })
  visibility!: Visibility;

  @Index('playlists_owner_id_idx')
  @Column({ type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner?: Relation<UserEntity>;

  /** Two groups of four letters or digits, like FRDY-MVIE. */
  @Column({ type: 'varchar', length: 9 })
  inviteCode!: string;

  @Column({ type: 'text', array: true })
  palette!: string[];

  @Index('playlists_group_id_idx')
  @Column({ type: 'uuid', nullable: true })
  groupId!: string | null;

  @ManyToOne(() => GroupEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'group_id' })
  group?: Relation<GroupEntity> | null;

  @OneToMany(() => PlaylistMemberEntity, (member) => member.playlist)
  members?: Relation<PlaylistMemberEntity[]>;

  @OneToMany(() => PlaylistItemEntity, (item) => item.playlist)
  items?: Relation<PlaylistItemEntity[]>;
}
