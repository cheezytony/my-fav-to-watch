import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { UserEntity } from '../users/user.entity.js';

export const ENTRY_STATUSES = ['finished', 'in-progress', 'on-repeat', 'unwatched'] as const;

export type EntryStatus = (typeof ENTRY_STATUSES)[number];

/** What a new entry starts as when the add doesn't say: not watched or heard yet, so marking it is a choice. */
export const DEFAULT_ENTRY_STATUS: EntryStatus = 'unwatched';

/** A title in someone's library, with how far they got, their rating and a note. */
@Entity('library_entries')
@Index('library_entries_user_item_key', ['userId', 'itemId'], { unique: true, where: '"deleted_at" IS NULL' })
@Index('library_entries_item_id_idx', ['itemId'])
@Check('library_entries_status_check', `"status" IN ('finished', 'in-progress', 'on-repeat', 'unwatched')`)
@Check('library_entries_rating_check', `"rating" BETWEEN 0 AND 5`)
export class LibraryEntryEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 48 })
  itemId!: string;

  @ManyToOne(() => MediaItemEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'item_id' })
  item?: Relation<MediaItemEntity>;

  /** How far they got. `unwatched` keeps the title, rating and note but takes back the watched or heard mark. */
  @Column({ type: 'varchar', length: 16 })
  status!: EntryStatus;

  /** 0 to 5; 0 means not rated. */
  @Column({ type: 'smallint', default: 0 })
  rating!: number;

  @Column({ type: 'varchar', length: 280, default: '' })
  note!: string;

  @Column({ type: 'boolean', default: true })
  isPublic!: boolean;
}
