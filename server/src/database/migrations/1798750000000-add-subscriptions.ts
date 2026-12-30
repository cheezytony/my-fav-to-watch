import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Subscriptions to playlists, groups and other people's libraries, and the changes their
 * subscribers see in an updates feed. Who may see a change is checked when the feed is read.
 */
export class AddSubscriptions1798750000000 implements MigrationInterface {
  name = 'AddSubscriptions1798750000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "subscriptions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "target_type" varchar(8) NOT NULL,
        "target_id" uuid NOT NULL,
        "last_pushed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "subscriptions_target_type_check" CHECK ("target_type" IN ('playlist', 'group', 'library')),
        CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "subscriptions_user_target_key" ON "subscriptions" ("user_id", "target_type", "target_id")`,
    );
    await queryRunner.query(`CREATE INDEX "subscriptions_target_idx" ON "subscriptions" ("target_type", "target_id")`);
    await queryRunner.query(`
      CREATE TABLE "update_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "target_type" varchar(8) NOT NULL,
        "target_id" uuid NOT NULL,
        "group_id" uuid,
        "actor_id" uuid NOT NULL,
        "kind" varchar(16) NOT NULL,
        "item_id" varchar(48),
        "subject_id" uuid,
        "value" smallint,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "update_events_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "update_events_target_type_check" CHECK ("target_type" IN ('playlist', 'group', 'library')),
        CONSTRAINT "update_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "update_events_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "update_events_target_idx" ON "update_events" ("target_type", "target_id", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "update_events_group_id_idx" ON "update_events" ("group_id", "created_at" DESC) WHERE "group_id" IS NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "users" ADD "updates_seen_at" timestamptz`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "updates_seen_at"`);
    await queryRunner.query(`DROP TABLE "update_events"`);
    await queryRunner.query(`DROP TABLE "subscriptions"`);
  }
}
