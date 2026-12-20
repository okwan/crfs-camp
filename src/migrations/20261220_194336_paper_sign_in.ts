import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "attendance" ADD COLUMN "drop_off_time" varchar;
  ALTER TABLE "attendance" ADD COLUMN "drop_off_by" varchar;
  ALTER TABLE "attendance" ADD COLUMN "pick_up_time" varchar;
  ALTER TABLE "attendance" ADD COLUMN "pick_up_by" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "attendance" DROP COLUMN "drop_off_time";
  ALTER TABLE "attendance" DROP COLUMN "drop_off_by";
  ALTER TABLE "attendance" DROP COLUMN "pick_up_time";
  ALTER TABLE "attendance" DROP COLUMN "pick_up_by";`)
}
