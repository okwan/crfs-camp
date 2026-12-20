import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "camps" ADD COLUMN "daily_start" varchar DEFAULT '09:00';
  ALTER TABLE "camps" ADD COLUMN "daily_end" varchar DEFAULT '13:00';
  ALTER TABLE "site_settings" ADD COLUMN "calendar_google_calendar_ics" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "camps" DROP COLUMN "daily_start";
  ALTER TABLE "camps" DROP COLUMN "daily_end";
  ALTER TABLE "site_settings" DROP COLUMN "calendar_google_calendar_ics";`)
}
