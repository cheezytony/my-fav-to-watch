import { CreateDateColumn, DeleteDateColumn, UpdateDateColumn } from 'typeorm';

/** Every table records when a row was made and last changed. */
export abstract class TimestampedEntity {
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}

/** Rows people delete are only marked deleted, so they can be restored and audited. */
export abstract class SoftDeletableEntity extends TimestampedEntity {
  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
