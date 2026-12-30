import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Review requests: someone asks a friend what they thought of a title. The review itself is the
 * friend's library entry (rating and note), so this table only records who asked whom about what.
 */
export class AddReviewRequests1798646400000 implements MigrationInterface {
  name = 'AddReviewRequests1798646400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "review_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "requester_id" uuid NOT NULL,
        "recipient_id" uuid NOT NULL,
        "item_id" varchar(48) NOT NULL,
        "answered_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "review_requests_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "review_requests_not_self_check" CHECK ("requester_id" <> "recipient_id"),
        CONSTRAINT "review_requests_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "review_requests_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "review_requests_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "review_requests_pair_item_key" ON "review_requests" ("requester_id", "recipient_id", "item_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "review_requests_recipient_item_idx" ON "review_requests" ("recipient_id", "item_id")`,
    );
    await queryRunner.query(`CREATE INDEX "review_requests_item_id_idx" ON "review_requests" ("item_id")`);
    // Friends' reviews of one title are looked up by title.
    await queryRunner.query(`CREATE INDEX "library_entries_item_id_idx" ON "library_entries" ("item_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."library_entries_item_id_idx"`);
    await queryRunner.query(`DROP TABLE "review_requests"`);
  }
}
