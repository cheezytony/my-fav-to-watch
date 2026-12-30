import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, type Relation } from 'typeorm';
import { SoftDeletableEntity } from '../database/base.entity.js';
import { UserEntity } from '../users/user.entity.js';
import type { WeeklySlot } from './planning/fill-slots.js';

/** Someone's watch times and the time zone they are in. One row per person, made when they first save. */
@Entity('schedule_settings')
export class ScheduleSettingsEntity extends SoftDeletableEntity {
  @PrimaryColumn({ type: 'uuid' })
  userId!: string;

  @OneToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserEntity>;

  /** An IANA zone name, such as Africa/Lagos. Watch times are clock times in this zone. */
  @Column({ type: 'varchar', length: 64 })
  timeZone!: string;

  /** Weekly watch times: weekday 0 (Sunday) to 6, start and end in minutes after midnight. */
  @Column({ type: 'jsonb' })
  slots!: WeeklySlot[];

  /** How many episodes of one series a new series plan fills in a day. */
  @Column({ type: 'smallint', default: 2 })
  episodesPerDay!: number;
}
