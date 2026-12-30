import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Anime as a category across films and shows. Titles saved before this are marked from what the
 * table already holds (an animated title from Japan), and a search corrects the flag whenever it
 * returns the title again.
 */
export class AddAnimeCategory1798740000000 implements MigrationInterface {
  name = 'AddAnimeCategory1798740000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "media_items" ADD "anime" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`
      UPDATE "media_items"
      SET "anime" = true
      WHERE "kind" IN ('movie', 'show') AND 'Animation' = ANY("genres") AND "country" = 'JP'
    `);
    await queryRunner.query(
      `ALTER TABLE "media_items" ADD CONSTRAINT "media_items_anime_kind_check" CHECK (NOT "anime" OR "kind" IN ('movie', 'show'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "media_items" DROP CONSTRAINT "media_items_anime_kind_check"`);
    await queryRunner.query(`ALTER TABLE "media_items" DROP COLUMN "anime"`);
  }
}
