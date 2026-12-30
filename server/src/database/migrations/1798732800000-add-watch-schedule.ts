import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The watch schedule: each person's watch times, the shows they are working through, the films and
 * episodes on their calendar, and the browsers that take web push for the "did you watch it?" asks.
 */
export class AddWatchSchedule1798732800000 implements MigrationInterface {
  name = 'AddWatchSchedule1798732800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "schedule_settings" (
        "user_id" uuid NOT NULL,
        "time_zone" varchar(64) NOT NULL,
        "slots" jsonb NOT NULL,
        "episodes_per_day" smallint NOT NULL DEFAULT 2,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "schedule_settings_pkey" PRIMARY KEY ("user_id"),
        CONSTRAINT "schedule_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "series_plans" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "item_id" varchar(48) NOT NULL,
        "start_season" smallint NOT NULL DEFAULT 1,
        "start_episode" smallint NOT NULL DEFAULT 1,
        "episodes_per_day" smallint NOT NULL DEFAULT 2,
        "status" varchar(8) NOT NULL DEFAULT 'active',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "series_plans_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "series_plans_status_check" CHECK ("status" IN ('active', 'paused', 'done')),
        CONSTRAINT "series_plans_per_day_check" CHECK ("episodes_per_day" BETWEEN 1 AND 12),
        CONSTRAINT "series_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "series_plans_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "series_plans_user_item_key" ON "series_plans" ("user_id", "item_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "watch_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "item_id" varchar(48) NOT NULL,
        "plan_id" uuid,
        "season" smallint,
        "episode" smallint,
        "episode_title" varchar(200),
        "starts_at" timestamptz NOT NULL,
        "ends_at" timestamptz NOT NULL,
        "status" varchar(8) NOT NULL DEFAULT 'planned',
        "pinned" boolean NOT NULL DEFAULT true,
        "prompted_at" timestamptz,
        "answered_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "watch_events_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "watch_events_status_check" CHECK ("status" IN ('planned', 'watched', 'missed')),
        CONSTRAINT "watch_events_time_check" CHECK ("ends_at" > "starts_at"),
        CONSTRAINT "watch_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "watch_events_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE RESTRICT,
        CONSTRAINT "watch_events_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "series_plans"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX "watch_events_user_starts_idx" ON "watch_events" ("user_id", "starts_at")`);
    await queryRunner.query(`CREATE INDEX "watch_events_plan_idx" ON "watch_events" ("plan_id")`);
    // The sweep looks for planned events that have ended, across everyone.
    await queryRunner.query(
      `CREATE INDEX "watch_events_due_idx" ON "watch_events" ("ends_at") WHERE "status" = 'planned' AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "push_subscriptions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "endpoint" varchar(1000) NOT NULL,
        "p256dh" varchar(200) NOT NULL,
        "auth" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions" ("endpoint") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(`CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions" ("user_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "push_subscriptions"`);
    await queryRunner.query(`DROP TABLE "watch_events"`);
    await queryRunner.query(`DROP TABLE "series_plans"`);
    await queryRunner.query(`DROP TABLE "schedule_settings"`);
  }
}
