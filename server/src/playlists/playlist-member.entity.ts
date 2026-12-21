import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { TimestampedEntity } from '../database/base.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { PlaylistEntity } from './playlist.entity.js';

/** Who can see and add to a playlist. The owner is a member too. */
@Entity('playlist_members')
export class PlaylistMemberEntity extends TimestampedEntity {
  @PrimaryColumn({ type: 'uuid' })
  playlistId!: string;

  @Index('playlist_members_user_id_idx')
  @PrimaryColumn({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => PlaylistEntity, (playlist) => playlist.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'playlist_id' })
  playlist?: Relation<PlaylistEntity>;

  /** The owner always can; anyone else only once the owner lets them. */
  @Column({ type: 'boolean', default: false })
  canEdit!: boolean;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;
}
