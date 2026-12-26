import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Groups refresh tokens into sign-in sessions, so a sign-in can end at a fixed time and signing out
 * ends every token issued since. Sign-ins made before this become their own sessions and end at most
 * 30 days from now; for profiles that can sign back in (email and password, or a passkey) that is final.
 */
export class CapSignInSessions1798300800000 implements MigrationInterface {
  name = 'CapSignInSessions1798300800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD "session_id" uuid`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD "session_ends_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD "rotated_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`UPDATE "refresh_tokens" SET "session_id" = "id"`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ALTER COLUMN "session_id" SET NOT NULL`);
    await queryRunner.query(`CREATE INDEX "refresh_tokens_session_id_idx" ON "refresh_tokens" ("session_id")`);
    await queryRunner.query(
      `UPDATE "refresh_tokens" SET "expires_at" = LEAST("expires_at", now() + interval '30 days')`,
    );
    await queryRunner.query(
      `UPDATE "refresh_tokens" AS t SET "session_ends_at" = t."expires_at"
       FROM "users" AS u WHERE u."id" = t."user_id"
       AND ((u."email" IS NOT NULL AND u."password_hash" IS NOT NULL)
         OR EXISTS (SELECT 1 FROM "passkeys" AS p WHERE p."user_id" = u."id" AND p."deleted_at" IS NULL))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "refresh_tokens_session_id_idx"`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "rotated_at"`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "session_ends_at"`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "session_id"`);
  }
}
