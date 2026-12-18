import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation, Unique } from 'typeorm';
import { TimestampedEntity } from '../database/base.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { PlaylistEntity } from './playlist.entity.js';

/** A title in a playlist. position is its rank, from 1, with no gaps. */
@Entity('playlist_items')
@Unique('playlist_items_playlist_id_position_key', ['playlistId', 'position'], { deferrable: 'INITIALLY DEFERRED' })
@Check('playlist_items_position_check', '"position" >= 1')
export class PlaylistItemEntity extends TimestampedEntity {
  @PrimaryColumn({ type: 'uuid' })
  playlistId!: string;

  @PrimaryColumn({ type: 'varchar', length: 48 })
  itemId!: string;

  @Column({ type: 'integer' })
  position!: number;

  @Column({ type: 'uuid', nullable: true })
  addedById!: string | null;

  @ManyToOne(() => PlaylistEntity, (playlist) => playlist.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'playlist_id' })
  playlist?: Relation<PlaylistEntity>;

  @ManyToOne(() => MediaItemEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'item_id' })
  item?: Relation<MediaItemEntity>;
}
