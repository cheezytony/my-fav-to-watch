import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { UserEntity } from '../users/user.entity.js';

export const PLAN_STATUSES = ['active', 'paused', 'done'] as const;

export type PlanStatus = (typeof PLAN_STATUSES)[number];

/** A show someone is working through: its episodes fill their watch times, from a starting episode on. */
@Entity('series_plans')
@Index('series_plans_user_item_key', ['userId', 'itemId'], { unique: true, where: '"deleted_at" IS NULL' })
@Check('series_plans_status_check', `"status" IN ('active', 'paused', 'done')`)
@Check('series_plans_per_day_check', `"episodes_per_day" BETWEEN 1 AND 12`)
export class SeriesPlanEntity extends SoftDeletableEntity {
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

  /** Where they start: episodes before this one are never filled in. */
  @Column({ type: 'smallint', default: 1 })
  startSeason!: number;

  @Column({ type: 'smallint', default: 1 })
  startEpisode!: number;

  @Column({ type: 'smallint', default: 2 })
  episodesPerDay!: number;

  /** active fills watch times; paused keeps what is placed by hand and fills nothing; done has no episodes left. */
  @Column({ type: 'varchar', length: 8, default: 'active' })
  status!: PlanStatus;
}
