import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { SeriesPlanEntity } from './series-plan.entity.js';

export const EVENT_STATUSES = ['planned', 'watched', 'missed'] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

/**
 * One sitting on someone's watch calendar: a film, or one episode of a show.
 *
 * Episodes a series plan filled in (planId set, pinned false) are the plan's to move: they shift
 * whenever watch times or other events change. Anything placed or moved by hand is pinned and stays.
 */
@Entity('watch_events')
@Index('watch_events_user_starts_idx', ['userId', 'startsAt'])
@Index('watch_events_plan_idx', ['planId'])
@Check('watch_events_status_check', `"status" IN ('planned', 'watched', 'missed')`)
@Check('watch_events_time_check', `"ends_at" > "starts_at"`)
export class WatchEventEntity extends SoftDeletableEntity {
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

  @Column({ type: 'uuid', nullable: true })
  planId!: string | null;

  @ManyToOne(() => SeriesPlanEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'plan_id' })
  plan?: Relation<SeriesPlanEntity> | null;

  /** Season and episode for a show; null for a film. */
  @Column({ type: 'smallint', nullable: true })
  season!: number | null;

  @Column({ type: 'smallint', nullable: true })
  episode!: number | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  episodeTitle!: string | null;

  @Column({ type: 'timestamptz' })
  startsAt!: Date;

  @Column({ type: 'timestamptz' })
  endsAt!: Date;

  @Column({ type: 'varchar', length: 8, default: 'planned' })
  status!: EventStatus;

  @Column({ type: 'boolean', default: true })
  pinned!: boolean;

  /** When they were asked whether they watched it. */
  @Column({ type: 'timestamptz', nullable: true })
  promptedAt!: Date | null;

  /** When they said watched or missed, or when no answer flagged it missed. */
  @Column({ type: 'timestamptz', nullable: true })
  answeredAt!: Date | null;
}
