import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lets someone take back a watched or heard mark without losing the entry: a library entry may now be
 * `unwatched`. Going down turns those entries back into `finished`, since the old check allows nothing else.
 */
export class AllowUnwatchedLibraryEntries1797691200000 implements MigrationInterface {
  name = 'AllowUnwatchedLibraryEntries1797691200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "library_entries"
            DROP CONSTRAINT "library_entries_status_check",
            ADD CONSTRAINT "library_entries_status_check" CHECK ("status" IN ('finished', 'in-progress', 'on-repeat', 'unwatched'))
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "library_entries" SET "status" = 'finished' WHERE "status" = 'unwatched'`);
    await queryRunner.query(`
            ALTER TABLE "library_entries"
            DROP CONSTRAINT "library_entries_status_check",
            ADD CONSTRAINT "library_entries_status_check" CHECK ("status" IN ('finished', 'in-progress', 'on-repeat'))
        `);
  }
}
