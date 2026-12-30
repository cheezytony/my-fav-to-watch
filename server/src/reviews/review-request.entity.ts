import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { UserEntity } from '../users/user.entity.js';

/**
 * One person asking a friend what they thought of a title. The answer is the friend's own library
 * entry for that title (its rating and note), so nothing is stored here but who asked whom, and
 * when the answer first reached the asker. Cancelling or dismissing marks the row deleted.
 */
@Entity('review_requests')
@Index('review_requests_pair_item_key', ['requesterId', 'recipientId', 'itemId'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('review_requests_recipient_item_idx', ['recipientId', 'itemId'])
@Index('review_requests_item_id_idx', ['itemId'])
@Check('review_requests_not_self_check', `"requester_id" <> "recipient_id"`)
export class ReviewRequestEntity extends SoftDeletableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  requesterId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requester_id', foreignKeyConstraintName: 'review_requests_requester_id_fkey' })
  requester?: Relation<UserEntity>;

  @Column({ type: 'uuid' })
  recipientId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipient_id', foreignKeyConstraintName: 'review_requests_recipient_id_fkey' })
  recipient?: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 48 })
  itemId!: string;

  @ManyToOne(() => MediaItemEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'item_id', foreignKeyConstraintName: 'review_requests_item_id_fkey' })
  item?: Relation<MediaItemEntity>;

  /** When the asker was first told the review is in, so a later edit doesn't tell them again. */
  @Column({ type: 'timestamptz', nullable: true })
  answeredAt!: Date | null;
}
