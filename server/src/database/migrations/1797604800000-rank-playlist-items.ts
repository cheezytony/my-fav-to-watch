import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Playlist titles are ranked #1, #2 and so on. Renumbers what is there from 1 with no gaps, then holds
 * each playlist to one title per rank. The check is deferred so a reorder can swap ranks in one transaction.
 */
export class RankPlaylistItems1797604800000 implements MigrationInterface {
  name = 'RankPlaylistItems1797604800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            UPDATE "playlist_items" AS "target"
            SET "position" = "ranked"."rank"
            FROM (
                SELECT "playlist_id", "item_id",
                    row_number() OVER (PARTITION BY "playlist_id" ORDER BY "position", "created_at", "item_id") AS "rank"
                FROM "playlist_items"
            ) AS "ranked"
            WHERE "target"."playlist_id" = "ranked"."playlist_id"
                AND "target"."item_id" = "ranked"."item_id"
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_items"
            ADD CONSTRAINT "playlist_items_position_check" CHECK ("position" >= 1),
            ADD CONSTRAINT "playlist_items_playlist_id_position_key" UNIQUE ("playlist_id", "position") DEFERRABLE INITIALLY DEFERRED
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "playlist_items"
            DROP CONSTRAINT "playlist_items_playlist_id_position_key",
            DROP CONSTRAINT "playlist_items_position_check"
        `);
  }
}
