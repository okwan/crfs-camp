import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:ponyride';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:floss';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:robot';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:armwave';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:runningman';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:twist';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:disco';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:starjump';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:airguitar';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:chicken';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:stompclap';
  ALTER TYPE "public"."enum_daily_unlocks_items" ADD VALUE 'move:sprinkler';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "daily_unlocks_items" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_daily_unlocks_items";
  CREATE TYPE "public"."enum_daily_unlocks_items" AS ENUM('accessory:mic', 'accessory:tophat', 'accessory:crown', 'accessory:headphones', 'accessory:bow', 'accessory:glasses', 'accessory:cap', 'accessory:flower', 'accessory:mask', 'outfitStyle:jacket', 'outfitStyle:hoodie', 'outfitStyle:dress', 'outfitStyle:tux', 'outfitStyle:sequin', 'pattern:stars', 'pattern:stripes', 'pattern:dots', 'eyes:sparkle', 'eyes:happy', 'eyes:starry', 'eyes:wink', 'eyes:sleepy', 'mouth:grin', 'mouth:sing', 'mouth:tongue', 'mouth:smirk', 'stage:sunset', 'stage:ocean', 'stage:candy', 'stage:galaxy', 'stage:forest', 'stage:gold', 'effect:notes', 'effect:hearts', 'effect:confetti', 'effect:bubbles', 'move:moonwalk', 'move:highnote', 'move:bow', 'move:jazzhands', 'move:cartwheel', 'move:freeze', 'move:dramatic', 'move:pointstep', 'move:bodywave', 'move:fingerheart');
  ALTER TABLE "daily_unlocks_items" ALTER COLUMN "value" SET DATA TYPE "public"."enum_daily_unlocks_items" USING "value"::"public"."enum_daily_unlocks_items";`)
}
