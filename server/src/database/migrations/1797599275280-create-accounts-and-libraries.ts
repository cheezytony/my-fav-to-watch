import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Accounts, libraries, playlists, groups and notifications. gen_random_uuid() is built into Postgres 13+. */

export class CreateAccountsAndLibraries1797599275280 implements MigrationInterface {
  name = 'CreateAccountsAndLibraries1797599275280';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "users" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "handle" character varying(24) NOT NULL,
                "name" character varying(60) NOT NULL,
                "bio" character varying(160) NOT NULL DEFAULT '',
                "email" character varying(254),
                "password_hash" character varying(255),
                "favorite_genres" text array NOT NULL DEFAULT '{}',
                "avatar_palette" text array NOT NULL,
                "is_profile_public" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "users_email_key" ON "users" ("email")
            WHERE "deleted_at" IS NULL
                AND "email" IS NOT NULL
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "users_handle_key" ON "users" ("handle")
            WHERE "deleted_at" IS NULL
        `);
    await queryRunner.query(`
            CREATE TABLE "refresh_tokens" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "user_id" uuid NOT NULL,
                "token_hash" character(64) NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "revoked_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens" ("user_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens" ("token_hash")
        `);
    await queryRunner.query(`
            CREATE TABLE "groups" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "name" character varying(60) NOT NULL,
                "description" character varying(160) NOT NULL DEFAULT '',
                "visibility" character varying(8) NOT NULL,
                "owner_id" uuid NOT NULL,
                "invite_code" character varying(9) NOT NULL,
                "palette" text array NOT NULL,
                CONSTRAINT "PK_659d1483316afb28afd3a90646e" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "groups_owner_id_idx" ON "groups" ("owner_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "groups_invite_code_key" ON "groups" ("invite_code")
            WHERE "deleted_at" IS NULL
        `);
    await queryRunner.query(`
            CREATE TABLE "group_members" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "group_id" uuid NOT NULL,
                "user_id" uuid NOT NULL,
                CONSTRAINT "PK_f5939ee0ad233ad35e03f5c65c1" PRIMARY KEY ("group_id", "user_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "group_members_user_id_idx" ON "group_members" ("user_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "media_items" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "id" character varying(48) NOT NULL,
                "kind" character varying(8) NOT NULL,
                "title" character varying(200) NOT NULL,
                "creator" character varying(200) NOT NULL DEFAULT '',
                "cast" text array,
                "album" character varying(200),
                "year" integer NOT NULL,
                "genres" text array NOT NULL DEFAULT '{}',
                "country" character varying(2),
                "detail" character varying(40) NOT NULL DEFAULT '',
                "image_url" character varying(500),
                "source" character varying(16) NOT NULL,
                CONSTRAINT "PK_c23c721eba990b8d9c28c48592c" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "library_entries" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "user_id" uuid NOT NULL,
                "item_id" character varying(48) NOT NULL,
                "status" character varying(16) NOT NULL,
                "rating" smallint NOT NULL DEFAULT '0',
                "note" character varying(280) NOT NULL DEFAULT '',
                "is_public" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_dacc718e1f656c19f0b491147d4" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "library_entries_user_item_key" ON "library_entries" ("user_id", "item_id")
            WHERE "deleted_at" IS NULL
        `);
    await queryRunner.query(`
            CREATE TABLE "notifications" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "user_id" uuid NOT NULL,
                "title" character varying(120) NOT NULL,
                "body" character varying(280) NOT NULL,
                "link" character varying(200),
                "read_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "notifications_user_id_idx" ON "notifications" ("user_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "playlist_members" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "playlist_id" uuid NOT NULL,
                "user_id" uuid NOT NULL,
                CONSTRAINT "PK_cd62e966de194d0e13e97723594" PRIMARY KEY ("playlist_id", "user_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "playlist_members_user_id_idx" ON "playlist_members" ("user_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "playlists" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "title" character varying(60) NOT NULL,
                "description" character varying(160) NOT NULL DEFAULT '',
                "visibility" character varying(8) NOT NULL,
                "owner_id" uuid NOT NULL,
                "invite_code" character varying(9) NOT NULL,
                "palette" text array NOT NULL,
                "group_id" uuid,
                CONSTRAINT "PK_a4597f4189a75d20507f3f7ef0d" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "playlists_owner_id_idx" ON "playlists" ("owner_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "playlists_group_id_idx" ON "playlists" ("group_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "playlists_invite_code_key" ON "playlists" ("invite_code")
            WHERE "deleted_at" IS NULL
        `);
    await queryRunner.query(`
            CREATE TABLE "playlist_items" (
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "playlist_id" uuid NOT NULL,
                "item_id" character varying(48) NOT NULL,
                "position" integer NOT NULL,
                "added_by_id" uuid,
                CONSTRAINT "PK_41c232b719061720198087e6d8a" PRIMARY KEY ("playlist_id", "item_id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "refresh_tokens"
            ADD CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "groups"
            ADD CONSTRAINT "FK_5d7af25843377def343ab0beaa8" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "group_members"
            ADD CONSTRAINT "FK_2c840df5db52dc6b4a1b0b69c6e" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "group_members"
            ADD CONSTRAINT "FK_20a555b299f75843aa53ff8b0ee" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "library_entries"
            ADD CONSTRAINT "FK_d03ef727850f4b1d48f67c5a1f3" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "library_entries"
            ADD CONSTRAINT "FK_8027fa307c307fd0ea914f25309" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD CONSTRAINT "FK_9a8a82462cab47c73d25f49261f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_members"
            ADD CONSTRAINT "FK_0579f4a31fedead85489834070d" FOREIGN KEY ("playlist_id") REFERENCES "playlists"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_members"
            ADD CONSTRAINT "FK_da07af9ef69d96f38e4acecd163" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "playlists"
            ADD CONSTRAINT "FK_891195fd52d0fe011ac038fc103" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "playlists"
            ADD CONSTRAINT "FK_98358a24757adacbd2e50606806" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_items"
            ADD CONSTRAINT "FK_1443ec83e270ecd8721a31cd319" FOREIGN KEY ("playlist_id") REFERENCES "playlists"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_items"
            ADD CONSTRAINT "FK_914bfd090ac8b261f4d1fb707e2" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "users"
            ADD CONSTRAINT "users_handle_check" CHECK ("handle" ~ '^[a-z0-9_.]{3,24}$'),
            ADD CONSTRAINT "users_email_check" CHECK ("email" IS NULL OR "email" = lower("email"))
        `);
    await queryRunner.query(`
            ALTER TABLE "media_items"
            ADD CONSTRAINT "media_items_kind_check" CHECK ("kind" IN ('movie', 'show', 'album', 'track'))
        `);
    await queryRunner.query(`
            ALTER TABLE "library_entries"
            ADD CONSTRAINT "library_entries_status_check" CHECK ("status" IN ('finished', 'in-progress', 'on-repeat')),
            ADD CONSTRAINT "library_entries_rating_check" CHECK ("rating" BETWEEN 0 AND 5)
        `);
    await queryRunner.query(`
            ALTER TABLE "playlists"
            ADD CONSTRAINT "playlists_visibility_check" CHECK ("visibility" IN ('public', 'private'))
        `);
    await queryRunner.query(`
            ALTER TABLE "groups"
            ADD CONSTRAINT "groups_visibility_check" CHECK ("visibility" IN ('public', 'private'))
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "playlist_items" DROP CONSTRAINT "FK_914bfd090ac8b261f4d1fb707e2"
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_items" DROP CONSTRAINT "FK_1443ec83e270ecd8721a31cd319"
        `);
    await queryRunner.query(`
            ALTER TABLE "playlists" DROP CONSTRAINT "FK_98358a24757adacbd2e50606806"
        `);
    await queryRunner.query(`
            ALTER TABLE "playlists" DROP CONSTRAINT "FK_891195fd52d0fe011ac038fc103"
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_members" DROP CONSTRAINT "FK_da07af9ef69d96f38e4acecd163"
        `);
    await queryRunner.query(`
            ALTER TABLE "playlist_members" DROP CONSTRAINT "FK_0579f4a31fedead85489834070d"
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications" DROP CONSTRAINT "FK_9a8a82462cab47c73d25f49261f"
        `);
    await queryRunner.query(`
            ALTER TABLE "library_entries" DROP CONSTRAINT "FK_8027fa307c307fd0ea914f25309"
        `);
    await queryRunner.query(`
            ALTER TABLE "library_entries" DROP CONSTRAINT "FK_d03ef727850f4b1d48f67c5a1f3"
        `);
    await queryRunner.query(`
            ALTER TABLE "group_members" DROP CONSTRAINT "FK_20a555b299f75843aa53ff8b0ee"
        `);
    await queryRunner.query(`
            ALTER TABLE "group_members" DROP CONSTRAINT "FK_2c840df5db52dc6b4a1b0b69c6e"
        `);
    await queryRunner.query(`
            ALTER TABLE "groups" DROP CONSTRAINT "FK_5d7af25843377def343ab0beaa8"
        `);
    await queryRunner.query(`
            ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4"
        `);
    await queryRunner.query(`
            DROP TABLE "playlist_items"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."playlists_invite_code_key"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."playlists_group_id_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."playlists_owner_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "playlists"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."playlist_members_user_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "playlist_members"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."notifications_user_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "notifications"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."library_entries_user_item_key"
        `);
    await queryRunner.query(`
            DROP TABLE "library_entries"
        `);
    await queryRunner.query(`
            DROP TABLE "media_items"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."group_members_user_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "group_members"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."groups_invite_code_key"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."groups_owner_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "groups"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."refresh_tokens_token_hash_key"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."refresh_tokens_user_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "refresh_tokens"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."users_handle_key"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."users_email_key"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
  }
}
