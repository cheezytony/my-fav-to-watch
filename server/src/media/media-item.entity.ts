import { Check, Column, Entity, PrimaryColumn } from 'typeorm';
import { TimestampedEntity } from '../database/base.entity.js';

/**
 * A title someone found through catalog search, kept so libraries and playlists can point at it.
 * Rows are refreshed from the source each time a search returns them.
 */
@Entity('media_items')
@Check('media_items_kind_check', `"kind" IN ('movie', 'show', 'album', 'track')`)
@Check('media_items_anime_kind_check', `NOT "anime" OR "kind" IN ('movie', 'show')`)
export class MediaItemEntity extends TimestampedEntity {
  /** The catalog id, such as tmm_603 or ita_1440857781. */
  @PrimaryColumn({ type: 'varchar', length: 48 })
  id!: string;

  @Column({ type: 'varchar', length: 8 })
  kind!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'varchar', length: 200, default: '' })
  creator!: string;

  @Column({ type: 'text', array: true, nullable: true })
  cast!: string[] | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  album!: string | null;

  @Column({ type: 'integer' })
  year!: number;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  genres!: string[];

  @Column({ type: 'varchar', length: 2, nullable: true })
  country!: string | null;

  /** Anime films and shows: animated and Japanese. A category across kinds, not a kind of its own. */
  @Column({ type: 'boolean', default: false })
  anime!: boolean;

  @Column({ type: 'varchar', length: 40, default: '' })
  detail!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl!: string | null;

  @Column({ type: 'varchar', length: 16 })
  source!: string;
}
