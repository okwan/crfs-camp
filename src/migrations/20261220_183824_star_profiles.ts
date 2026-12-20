import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_daily_unlocks_items" AS ENUM('accessory:mic', 'accessory:tophat', 'accessory:crown', 'accessory:headphones', 'accessory:bow', 'accessory:glasses', 'accessory:cap', 'accessory:flower', 'accessory:mask', 'outfitStyle:jacket', 'outfitStyle:hoodie', 'outfitStyle:dress', 'outfitStyle:tux', 'outfitStyle:sequin', 'pattern:stars', 'pattern:stripes', 'pattern:dots', 'eyes:sparkle', 'eyes:happy', 'eyes:starry', 'eyes:wink', 'eyes:sleepy', 'mouth:grin', 'mouth:sing', 'mouth:tongue', 'mouth:smirk', 'stage:sunset', 'stage:ocean', 'stage:candy', 'stage:galaxy', 'stage:forest', 'stage:gold', 'effect:notes', 'effect:hearts', 'effect:confetti', 'effect:bubbles', 'move:moonwalk', 'move:highnote', 'move:bow', 'move:jazzhands', 'move:cartwheel', 'move:freeze', 'move:dramatic', 'move:pointstep', 'move:bodywave', 'move:fingerheart');
  CREATE TABLE "daily_unlocks_items" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_daily_unlocks_items",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "daily_unlocks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"unlocks_on" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "daily_unlocks_locales" (
  	"message" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "campers" ADD COLUMN "avatar" jsonb;
  ALTER TABLE "campers" ADD COLUMN "avatar_saved_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "daily_unlocks_id" integer;
  ALTER TABLE "daily_unlocks_items" ADD CONSTRAINT "daily_unlocks_items_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."daily_unlocks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "daily_unlocks_locales" ADD CONSTRAINT "daily_unlocks_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."daily_unlocks"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "daily_unlocks_items_order_idx" ON "daily_unlocks_items" USING btree ("order");
  CREATE INDEX "daily_unlocks_items_parent_idx" ON "daily_unlocks_items" USING btree ("parent_id");
  CREATE INDEX "daily_unlocks_unlocks_on_idx" ON "daily_unlocks" USING btree ("unlocks_on");
  CREATE INDEX "daily_unlocks_updated_at_idx" ON "daily_unlocks" USING btree ("updated_at");
  CREATE INDEX "daily_unlocks_created_at_idx" ON "daily_unlocks" USING btree ("created_at");
  CREATE UNIQUE INDEX "daily_unlocks_locales_locale_parent_id_unique" ON "daily_unlocks_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "daily_unlocks_locales_parent_id_idx" ON "daily_unlocks_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_daily_unlocks_fk" FOREIGN KEY ("daily_unlocks_id") REFERENCES "public"."daily_unlocks"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_daily_unlocks_id_idx" ON "payload_locked_documents_rels" USING btree ("daily_unlocks_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "daily_unlocks_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "daily_unlocks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "daily_unlocks_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "daily_unlocks_items" CASCADE;
  DROP TABLE "daily_unlocks" CASCADE;
  DROP TABLE "daily_unlocks_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_daily_unlocks_fk";
  
  DROP INDEX "payload_locked_documents_rels_daily_unlocks_id_idx";
  ALTER TABLE "campers" DROP COLUMN "avatar";
  ALTER TABLE "campers" DROP COLUMN "avatar_saved_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "daily_unlocks_id";
  DROP TYPE "public"."enum_daily_unlocks_items";`)
}
