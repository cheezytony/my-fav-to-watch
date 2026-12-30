import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Friend invites: everyone can have one personal invite code, not tied to a playlist or group.
 * Whoever accepts it becomes their friend. A friendship is stored as two rows, one each way, so
 * "my friends" is a plain lookup by user_id.
 */
export class AddFriendInvites1798654200000 implements MigrationInterface {
  name = 'AddFriendInvites1798654200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD "invite_code" varchar(9)`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "users_invite_code_key" ON "users" ("invite_code") WHERE "invite_code" IS NOT NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "friendships" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "friend_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "friendships_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "friendships_not_self_check" CHECK ("user_id" <> "friend_id"),
        CONSTRAINT "friendships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "friendships_friend_id_fkey" FOREIGN KEY ("friend_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "friendships_pair_key" ON "friendships" ("user_id", "friend_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(`CREATE INDEX "friendships_friend_id_idx" ON "friendships" ("friend_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "friendships"`);
    await queryRunner.query(`DROP INDEX "public"."users_invite_code_key"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "invite_code"`);
  }
}
