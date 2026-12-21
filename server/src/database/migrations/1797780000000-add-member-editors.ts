import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lets the person who made a playlist or group choose who else may edit it. Members who joined before
 * this could already change things, so they keep that; owners always can. Anyone who joins later can
 * only look until the owner lets them edit.
 */
export class AddMemberEditors1797780000000 implements MigrationInterface {
  name = 'AddMemberEditors1797780000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "playlist_members" ADD "can_edit" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "group_members" ADD "can_edit" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`UPDATE "playlist_members" SET "can_edit" = true`);
    await queryRunner.query(`UPDATE "group_members" SET "can_edit" = true`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "group_members" DROP COLUMN "can_edit"`);
    await queryRunner.query(`ALTER TABLE "playlist_members" DROP COLUMN "can_edit"`);
  }
}
